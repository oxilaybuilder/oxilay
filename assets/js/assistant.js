/* global oxilayAssistantConfig */
( () => {
	const cfg = oxilayAssistantConfig;
	const { __, _n, sprintf } = wp.i18n;
	const id = ( name ) => document.getElementById( name );
	const editing = !! id( 'oxilay-editor' );
	const make = ( parent, tag, cls, text ) => {
		const node = document.createElement( tag );
		if ( cls ) {
			node.className = cls;
		}
		if ( text ) {
			node.textContent = text;
		}
		parent.append( node );
		return node;
	};
	function button( parent, caption, icon, action, cls = '' ) {
		const b = make( parent, 'button', cls );
		b.type = 'button';
		if ( icon ) {
			make( b, 'span', 'dashicons dashicons-' + icon ).setAttribute(
				'aria-hidden',
				'true'
			);
		}
		if ( cls.includes( 'icon-only' ) ) {
			b.title = caption;
			b.setAttribute( 'aria-label', caption );
		} else {
			make( b, 'span', '', caption );
		}
		b.addEventListener( 'click', action );
		return b;
	}
	function link( parent, caption, url, blank = false ) {
		const a = make( parent, 'a', '', caption );
		a.href = url;
		if ( blank ) {
			a.target = '_blank';
			a.rel = 'noopener noreferrer';
		}
		return a;
	}
	let editor, previousDesign, attached, task, stream, opener;
	const chat = [];
	let profile = cfg.provider;
	let requestVersion = 0;
	async function post( body, signal ) {
		const response = await fetch( cfg.url, {
			method: 'POST',
			credentials: 'same-origin',
			cache: 'no-store',
			redirect: 'error',
			headers: {
				'Content-Type': 'application/json',
				'X-WP-Nonce': cfg.nonce,
			},
			body: JSON.stringify( { ...body, session: cfg.session } ),
			signal,
		} );
		const data = await response.json().catch( () => null );
		if ( ! response.ok || ! data ) {
			const timeout = [ 408, 504, 524 ].includes( response.status );
			const failure = new Error(
				data?.message ||
					( timeout
						? __(
								'The server stopped waiting for a reply. Your prompt was not resent.',
								'oxilay'
						  )
						: __( 'Save your work and refresh Oxilay.', 'oxilay' ) )
			);
			failure.code = data?.code;
			failure.slow =
				timeout ||
				data?.code === 'provider_busy' ||
				data?.code === 'provider_timeout';
			throw failure;
		}
		return data;
	}
	const root = make( document.body, 'div' );
	root.id = 'oxa';
	const toggle = button(
		document.createDocumentFragment(),
		__( 'Assistant', 'oxilay' ),
		'format-chat',
		() => ( panel.hidden ? open( toggle ) : close() ),
		'oxa-launch'
	);
	toggle.id = 'oxa-toggle';
	toggle.title = __( 'Assistant', 'oxilay' );
	toggle.setAttribute( 'aria-label', toggle.title );
	function mount(
		parent = document.querySelector(
			editing
				? '.oxilay-toolbar .oxilay-actions'
				: '#oxilay-admin .ox-brand'
		)
	) {
		if ( profile.state !== 'ready' || ! profile.model ) {
			toggle.remove();
			if ( ! panel.hidden ) {
				close();
			}
			return;
		}
		if ( parent && parent !== toggle.parentNode ) {
			parent.insertBefore(
				toggle,
				parent.querySelector(
					editing ? '[data-preview-tab]' : '.ox-theme'
				)
			);
		}
	}
	toggle.setAttribute( 'aria-expanded', 'false' );
	toggle.setAttribute( 'aria-controls', 'oxa-panel' );
	const panel = make( root, 'section' );
	panel.id = 'oxa-panel';
	panel.hidden = true;
	panel.setAttribute( 'role', 'dialog' );
	panel.setAttribute( 'aria-label', __( 'Oxilay assistant', 'oxilay' ) );
	const bar = make( panel, 'header' );
	const brand = make( bar, 'div' );
	make( brand, 'strong', '', __( 'Assistant', 'oxilay' ) );
	const provider = link( brand, '', cfg.setup, editing );
	const reset = button(
		bar,
		__( 'Clear chat', 'oxilay' ),
		'trash',
		clear,
		'icon-only'
	);
	button(
		bar,
		__( 'Close assistant', 'oxilay' ),
		'no-alt',
		close,
		'icon-only'
	);
	const settings = make( panel, 'div', 'oxa-settings' );
	settings.hidden = true;
	const instructions = make( settings, 'div', 'oxa-setup' );
	function setupLink( parent, label ) {
		link( parent, label, cfg.setup, true );
	}
	setupLink( instructions, __( 'Manage WordPress connectors', 'oxilay' ) );
	const keepLabel = make( settings, 'label', 'oxa-keep' );
	const keep = make( keepLabel, 'input' );
	keep.type = 'checkbox';
	make(
		keepLabel,
		'span',
		'',
		__( 'Keep screen preview on between prompts', 'oxilay' )
	);
	keep.addEventListener( 'change', () => {
		if ( stream ) {
			detach();
		}
	} );
	function toggleSettings( event ) {
		event.preventDefault();
		if ( task ) {
			return;
		}
		settings.hidden = ! settings.hidden;

		if ( ! settings.hidden ) {
			detach();
		}
	}
	provider.addEventListener( 'click', toggleSettings );
	const thread = make( panel, 'div', 'oxa-thread' );
	thread.setAttribute( 'role', 'log' );
	const intro = make( thread, 'div', 'oxa-intro' );
	const introTitle = make( intro, 'strong' );
	const hint = make( intro, 'p' );
	const status = make( panel, 'div', 'oxa-status' );
	status.setAttribute( 'role', 'status' );
	const recovery = make( panel, 'div', 'oxa-recovery' );
	recovery.hidden = true;
	function showRecovery( error, labelText, action, retryModel, hasImage ) {
		recovery.replaceChildren();
		if ( error.code === 'incomplete_layout' ) {
			button(
				recovery,
				__( 'Start with one section', 'oxilay' ),
				null,
				() => {
					const prefix = __(
						'Generate only the first complete section of this design. Mark the rest for continuation.',
						'oxilay'
					);
					if ( ! input.value.startsWith( prefix ) ) {
						input.value = prefix + '\n' + input.value;
					}
					recovery.hidden = true;
					input.focus();
					update();
				}
			);
		}
		if (
			error.slow ||
			[
				'ai_image',
				'ai_response',
				'ai_unavailable',
				'provider_changed',
			].includes( error.code )
		) {
			setupLink(
				recovery,
				__( 'Manage WordPress connectors', 'oxilay' )
			);
		}
		const canRetry = [
			'ai_model',
			'ai_image',
			'ai_limit',
			'ai_request',
			'ai_response',
			'ai_server',
			'ai_network',
			'ai_permission',
			'ai_auth',
			'provider_busy',
			'provider_timeout',
		].includes( error.code );
		if ( canRetry && ! retryModel ) {
			const choices = Object.entries( profile.models ).filter(
				( [ key, entry ] ) =>
					key !== profile.selected && ( ! hasImage || entry.image )
			);
			if ( choices.length ) {
				const retryBox = make( recovery, 'div', 'oxa-retry' );
				const label = make(
					retryBox,
					'label',
					'',
					__( 'Try another model once', 'oxilay' )
				);
				const select = make( label, 'select' );
				make(
					select,
					'option',
					'',
					__( 'Select a model…', 'oxilay' )
				).value = '';
				for ( const [ key, entry ] of choices ) {
					make( select, 'option', '', entry.label ).value = key;
				}
				make(
					retryBox,
					'div',
					'',
					__(
						'Retry sends the same request and any attachments to the selected provider. Charges may apply.',
						'oxilay'
					)
				);
				const retry = button(
					retryBox,
					__( 'Retry once', 'oxilay' ),
					null,
					() => {
						if ( select.value && ! task ) {
							run(
								labelText,
								action,
								true,
								select.value,
								hasImage
							);
						}
					}
				);
				retry.disabled = true;
				select.addEventListener( 'change', () => {
					retry.disabled = ! select.value;
				} );
			}
		}
		if ( canRetry || error.code === 'provider_changed' ) {
			link(
				recovery,
				__( 'Choose a model in AI & MCP', 'oxilay' ),
				cfg.modelsUrl,
				true
			);
		}
		recovery.hidden = ! recovery.childElementCount;
	}
	const elapsed = make( panel, 'div', 'oxa-elapsed' );
	elapsed.hidden = true;
	elapsed.setAttribute( 'role', 'timer' );
	const composer = make( panel, 'div', 'oxa-composer' );
	const reference = make( composer, 'div', 'oxa-reference' );
	reference.hidden = true;
	const referenceText = make( reference, 'span' );
	function attachLayout( value ) {
		attached = value;
		reference.hidden = ! value;
		referenceText.textContent = value
			? sprintf(
					/* translators: %s is the title of the document being shared. */
					__(
						'Send layout and content of “%s” with this prompt',
						'oxilay'
					),
					value.source.title
			  )
			: '';
	}
	button(
		reference,
		__( 'Remove layout', 'oxilay' ),
		'no-alt',
		() => {
			if ( ! task ) {
				attachLayout();
			}
		},
		'icon-only'
	);
	const attachment = make( composer, 'div', 'oxa-attachment' );
	attachment.hidden = true;
	const preview = make( attachment, 'video' );
	preview.hidden = true;
	const shared = make(
		composer,
		'div',
		'oxa-sharing',
		__( 'Screen active · Send attaches the current frame.', 'oxilay' )
	);
	shared.hidden = true;
	const image = make( attachment, 'img' );
	image.alt = __( 'Review this screenshot before sending', 'oxilay' );
	button(
		attachment,
		__( 'Remove screenshot', 'oxilay' ),
		'no-alt',
		detach,
		'icon-only'
	);
	const input = make( composer, 'textarea' );
	input.rows = 3;
	input.maxLength = 4000;
	input.setAttribute( 'aria-label', __( 'Prompt', 'oxilay' ) );
	const controls = make( composer, 'div', 'oxa-controls' );
	const screen = button(
		controls,
		__( 'Attach screen', 'oxilay' ),
		'desktop',
		capture
	);
	if ( ! navigator.mediaDevices?.getDisplayMedia ) {
		screen.disabled = true;
		screen.title = __(
			'Screen capture needs a supported desktop browser and a secure connection.',
			'oxilay'
		);
	}
	const send = button(
		controls,
		__( 'Send', 'oxilay' ),
		'arrow-up-alt',
		submit,
		'oxa-primary'
	);
	const stop = button(
		controls,
		__( 'Stop', 'oxilay' ),
		'controls-pause',
		cancel
	);
	stop.hidden = true;
	const notice = make( panel, 'small' );
	const modelSelect = id( 'om-model' );
	const testModel = id( 'om-model-test' );
	const saveModel = id( 'om-model-save' );
	const modelResult = id( 'om-model-result' );
	let modelPending = false;
	function syncModelButtons() {
		if ( ! modelSelect ) {
			return;
		}
		const dirty = modelSelect.value !== profile.selected;
		saveModel.disabled = modelPending || ! dirty;
		testModel.disabled = modelPending;
		modelSelect.disabled = modelPending;
		id( 'om-ai-refresh' ).disabled = modelPending;
		id( 'om-ask' ).disabled = modelPending || dirty;
	}
	function listModels() {
		if ( ! modelSelect ) {
			return;
		}
		const previous =
			modelSelect.dataset.revision === profile.revision
				? modelSelect.value
				: profile.selected;
		id( 'om-model-fields' ).hidden = ! profile.revision;
		modelSelect.dataset.revision = profile.revision;
		modelSelect.replaceChildren();
		make(
			modelSelect,
			'option',
			'',
			__( 'WordPress default', 'oxilay' )
		).value = '';
		for ( const [ key, entry ] of Object.entries( profile.models ) ) {
			make(
				modelSelect,
				'option',
				'',
				entry.label +
					( entry.image ? ' · ' + __( 'Vision', 'oxilay' ) : '' )
			).value = key;
		}
		modelSelect.value = profile.models[ previous ] ? previous : '';
		if ( modelSelect.value !== previous ) {
			modelResult.textContent = '';
		}
		syncModelButtons();
	}
	modelSelect?.addEventListener( 'change', () => {
		modelResult.classList.remove( 'om-failed' );
		modelResult.textContent =
			modelSelect.value !== profile.selected
				? __( 'Save to use this model in Assistant.', 'oxilay' )
				: '';
		syncModelButtons();
	} );
	async function modelAction( action ) {
		if ( modelPending || task ) {
			return;
		}
		modelPending = true;
		++requestVersion;
		syncModelButtons();
		const test = action === 'test_model';
		modelResult.textContent = test
			? __( 'Waiting for a test reply…', 'oxilay' )
			: __( 'Saving…', 'oxilay' );
		modelResult.classList.remove( 'om-failed' );
		try {
			const result = await post( {
				action,
				model: modelSelect.value,
				revision: profile.revision,
			} );
			if ( test ) {
				modelResult.textContent =
					modelSelect.value === profile.selected
						? __(
								'Test passed. The model returned a reply.',
								'oxilay'
						  )
						: __(
								'Test passed. Save to use this model in Assistant.',
								'oxilay'
						  );
			} else {
				providerState( result.provider );
				modelResult.textContent = __(
					'Model saved for your account on this site.',
					'oxilay'
				);
			}
		} catch ( error ) {
			modelResult.classList.add( 'om-failed' );
			modelResult.textContent = error.message;
		} finally {
			modelPending = false;
			syncModelButtons();
		}
	}
	testModel?.addEventListener( 'click', () => modelAction( 'test_model' ) );
	saveModel?.addEventListener( 'click', () => modelAction( 'save_model' ) );
	function providerState( next ) {
		if ( next ) {
			if ( profile.revision !== next.revision ) {
				clear();
			}
			profile = next;
		}
		mount();
		listModels();
		provider.textContent = profile.model || '';
		notice.textContent = profile.revision
			? __(
					'AI requests send recent chat, layouts and attachments to the provider selected by WordPress.',
					'oxilay'
			  )
			: profile.message;
		const state = id( 'om-provider' );
		if ( state ) {
			state.dataset.state = profile.state;
			state.textContent = profile.message;
		}
		if ( id( 'om-ask' ) ) {
			id( 'om-ask' ).hidden = profile.state !== 'ready';
		}
		update();
	}
	async function refresh() {
		if ( task || modelPending ) {
			return;
		}
		try {
			const pending = ++requestVersion;
			const { provider: current } = await post( { action: 'settings' } );
			if ( ! task && pending === requestVersion ) {
				providerState( current );
			}
		} catch ( error ) {
			status.textContent = error.message;
			if ( id( 'om-provider' ) ) {
				id( 'om-provider' ).textContent = error.message;
			}
		}
	}
	window.addEventListener( 'focus', refresh );
	id( 'om-ai-refresh' )?.addEventListener( 'click', async ( event ) => {
		const control = event.currentTarget;
		control.disabled = true;
		try {
			await refresh();
		} finally {
			control.disabled = false;
		}
	} );
	id( 'om-ask' )?.addEventListener( 'click', ( event ) =>
		open( event.currentTarget )
	);
	function open( source ) {
		if ( ! profile.revision ) {
			return;
		}
		opener = source;
		toggle.setAttribute( 'aria-expanded', 'true' );
		panel.hidden = false;
		refresh();
		input.focus();
	}
	function close() {
		recovery.hidden = true;
		recovery.replaceChildren();
		settings.hidden = true;
		attachLayout();
		cancel();
		detach();
		panel.hidden = true;

		toggle.setAttribute( 'aria-expanded', 'false' );
		opener?.focus();
	}
	function clear() {
		recovery.hidden = true;
		cancel();
		detach();
		chat.length = 0;
		attachLayout();
		previousDesign = undefined;
		thread.replaceChildren( intro );
		intro.hidden = false;
		input.value = '';
		status.textContent = '';
		update();
	}
	function update() {
		send.disabled = ! profile.revision || ! input.value.trim() || !! task;
	}
	function busy( active ) {
		send.hidden = active;
		stop.hidden = ! active;
		input.disabled = active;
		screen.disabled = active || ! navigator.mediaDevices?.getDisplayMedia;
		reset.disabled = active;
		update();
	}
	function cancel() {
		if ( ! task ) {
			return;
		}
		elapsed.hidden = true;
		task.abort();
		task = null;
		status.textContent = '';
		busy( false );
		detach();
	}
	async function run(
		label,
		action,
		generation = false,
		retryModel,
		hasImage = false
	) {
		if ( task ) {
			return;
		}
		const controller = new AbortController();
		task = controller;
		recovery.replaceChildren();
		recovery.hidden = true;
		status.textContent = label;
		busy( true );
		let timer;
		if ( generation ) {
			const start = Date.now();
			timer = window.setInterval( () => {
				if ( task !== controller ) {
					return;
				}
				const seconds = Math.floor( ( Date.now() - start ) / 1000 );
				elapsed.textContent = sprintf(
					/* translators: 1: model ID, 2: elapsed seconds. */
					__( '%1$s · %2$d s elapsed', 'oxilay' ),
					profile.models[ retryModel ]?.label || profile.model,
					seconds
				);
				elapsed.hidden = false;
			}, 1000 );
		}
		try {
			await action( controller.signal, retryModel );
		} catch ( error ) {
			if ( ! controller.signal.aborted ) {
				status.textContent = error.message;
				if ( generation ) {
					showRecovery( error, label, action, retryModel, hasImage );
				}
			}
		} finally {
			window.clearInterval( timer );
			if ( task === controller ) {
				elapsed.hidden = true;
				task = null;
				busy( false );
				if ( status.textContent === label ) {
					status.textContent = '';
				}
				if ( ! panel.hidden && ! composer.hidden ) {
					input.focus();
				}
			}
		}
	}
	function stopCapture() {
		stream?.getTracks().forEach( ( track ) => track.stop() );
		stream = null;
	}
	function detach() {
		recovery.querySelector( '.oxa-retry' )?.remove();
		shared.hidden = true;
		preview.hidden = true;
		preview.srcObject = null;
		image.hidden = false;
		screen.lastElementChild.textContent = __( 'Attach screen', 'oxilay' );
		if ( ! attachment.hidden ) {
			status.textContent = '';
		}
		stopCapture();
		image.removeAttribute( 'src' );
		attachment.hidden = true;
	}
	function frame( video ) {
		const canvas = document.createElement( 'canvas' );
		const scale = Math.min(
			1,
			1600 / Math.max( video.videoWidth, video.videoHeight )
		);
		canvas.width = Math.round( video.videoWidth * scale );
		canvas.height = Math.round( video.videoHeight * scale );
		canvas
			.getContext( '2d' )
			.drawImage( video, 0, 0, canvas.width, canvas.height );
		const jpeg = canvas.toDataURL( 'image/jpeg', 0.8 );
		if (
			jpeg.length > 1800000 ||
			! jpeg.startsWith( 'data:image/jpeg;' )
		) {
			throw new Error(
				__( 'Try capturing a smaller window.', 'oxilay' )
			);
		}
		return jpeg;
	}
	function credentialsVisible() {
		return (
			id( 'om-key' )?.value ||
			id( 'om-check-key' )?.value ||
			id( 'om-provided' )?.value
		);
	}
	function capture() {
		if ( stream ) {
			detach();
			return;
		}
		if ( credentialsVisible() ) {
			status.textContent = __(
				'Close the setup and clear any visible credentials first.',
				'oxilay'
			);
			return;
		}
		settings.hidden = true;
		detach();
		run(
			__(
				'Select a tab, window or screen. Hide sensitive data first.',
				'oxilay'
			),
			async ( signal ) => {
				const media = await navigator.mediaDevices.getDisplayMedia( {
					video: true,
					audio: false,
					selfBrowserSurface: 'include',
					preferCurrentTab: true,
				} );
				let retained = false;
				try {
					if ( signal.aborted ) {
						return;
					}
					stream = media;
					const video = keep.checked
						? preview
						: document.createElement( 'video' );
					video.srcObject = media;
					video.muted = true;
					await video.play();
					if ( signal.aborted ) {
						return;
					}
					attachment.hidden = false;
					if ( keep.checked ) {
						retained = true;
						media
							.getVideoTracks()[ 0 ]
							.addEventListener( 'ended', () => {
								if ( stream === media ) {
									detach();
								}
							} );
						preview.hidden = false;
						image.hidden = true;
						screen.lastElementChild.textContent = __(
							'Stop sharing',
							'oxilay'
						);
						shared.hidden = false;
					} else {
						image.src = frame( video );
						status.textContent = __(
							'Capture stopped. Review the image before sending.',
							'oxilay'
						);
					}
				} finally {
					if ( ! retained ) {
						media.getTracks().forEach( ( track ) => track.stop() );
						if ( stream === media ) {
							stream = null;
						}
					}
				}
			}
		);
	}
	introTitle.textContent = __( 'What would you like to build?', 'oxilay' );
	hint.textContent = __(
		'Describe a layout, find an existing page or ask how to use Oxilay. Review each change before saving.',
		'oxilay'
	);
	input.placeholder = __(
		'Ask about your site or describe a design…',
		'oxilay'
	);
	for ( const [ label, example, icon ] of [
		[
			__( 'Design a page', 'oxilay' ),
			__( 'Create a landing page for', 'oxilay' ) + ' ',
			'media-document',
		],
		[
			__( 'Build a header', 'oxilay' ),
			__( 'Design a header template with', 'oxilay' ) + ' ',
			'align-wide',
		],
		[ __( 'Find drafts', 'oxilay' ), 'Show drafts', 'search' ],
	] ) {
		button( intro, label, icon, () => {
			if ( input.value.trim() || task ) {
				input.focus();
				return;
			}
			input.value = example;
			input.focus();
			update();
			if (
				icon === 'search' &&
				! stream &&
				! image.hasAttribute( 'src' )
			) {
				submit();
			}
		} );
	}
	function showReply( turn, data, source ) {
		if ( data.document ) {
			previousDesign =
				data.source || source
					? undefined
					: {
							title: data.title,
							location: data.location,
							blocks: data.document.blocks,
					  };
			showTemplate( turn, data, source );
			return;
		}
		make( turn, 'p', 'oxa-reply', data.message );
		for ( const item of data.links || [] ) {
			link( turn, item.label, item.url, editing );
		}
		for ( const item of data.items || [] ) {
			const row = make( turn, 'div', 'oxa-result' );
			const summary = make( row, 'div' );
			link( summary, item.title, item.editor, true );
			make(
				summary,
				'small',
				'',
				[ cfg.locations[ item.location ], item.status ].join( ' · ' )
			);
			if ( item.reuse ) {
				button( row, __( 'Use layout', 'oxilay' ), null, () =>
					run(
						__( 'Loading layout…', 'oxilay' ),
						async ( signal ) => {
							const layout = await post(
								{ action: 'reuse', id: item.id },
								signal
							);
							if ( signal.aborted ) {
								return;
							}
							// Local copies are never included in the next model request.
							previousDesign = undefined;
							showTemplate( make( thread, 'div', 'oxa-turn' ), {
								...layout,
								title: data.title || layout.title,
							} );
						}
					)
				);
			}
		}
	}
	function continueLayout( data, source, trigger ) {
		const blocks = data.document.blocks;
		const completedSections = blocks.slice( -30 ).map( ( block ) => {
			const sample =
				block.children?.find( ( child ) => child.type === 'heading' ) ||
				block;
			return String(
				sample.props?.text || block.name || block.type
			).slice( 0, 100 );
		} );
		const prompt = JSON.stringify( {
			request:
				'Continue the original design. Return the next complete sections only.',
			originalBrief: data.brief,
			title: data.title,
			location: data.location,
			completedSections,
			sectionCount: blocks.length,
		} );
		run(
			__( 'Generating the next sections…', 'oxilay' ),
			async ( signal, retryModel ) => {
				const next = await post(
					{
						action: 'ask',
						retryModel,
						prompt,
						revision: profile.revision,
						previousBlocks: blocks,
					},
					signal
				);
				if ( signal.aborted ) {
					return;
				}
				next.brief = data.brief;
				next.title = data.title || next.title;
				next.location = data.location;
				next.skippedStyles = Array.from(
					new Set( [
						...( data.skippedStyles || [] ),
						...( next.skippedStyles || [] ),
					] )
				);
				trigger.remove();
				const result = make( thread, 'div', 'oxa-turn' );
				make(
					result,
					'p',
					'oxa-user',
					__( 'Continue layout', 'oxilay' )
				);
				showReply( result, next, source );
				if ( thread.childElementCount > 11 ) {
					intro.nextElementSibling.remove();
				}
				thread.scrollTop = result.offsetTop - thread.offsetTop;
			},
			true
		);
	}
	function showTemplate( parent, data, source ) {
		const blocks = data.document.blocks;
		const card = make( parent, 'div', 'oxa-card' );
		make( card, 'strong', '', data.message );
		if ( data.partial ) {
			make(
				card,
				'p',
				'',
				__(
					'This draft is incomplete. Continue requests more sections from the provider and keeps the ones below.',
					'oxilay'
				)
			);
			const more = button(
				card,
				__( 'Continue layout', 'oxilay' ),
				'arrow-right-alt2',
				() => continueLayout( data, source, more ),
				'oxa-primary'
			);
		}
		const details = make( card, 'details' );
		details.open = true;
		make(
			details,
			'summary',
			'',
			sprintf(
				/* translators: %d is the number of editable widgets. */
				_n( '%d element', '%d elements', data.elements, 'oxilay' ),
				data.elements
			)
		);
		function outline( nodes, container ) {
			const list = make( container, 'ul' );
			for ( const block of nodes ) {
				const props = block.props;
				const li = make( list, 'li', '', block.name || block.type );
				const text = props.text || props.title || props.content;
				if ( typeof text === 'string' ) {
					make( li, 'span', '', text.replace( /<[^>]*>/g, ' ' ) );
				}
				if ( props.url ) {
					make( li, 'span', '', String( props.url ) );
				}
				if ( block.children?.length ) {
					outline( block.children, li );
				}
			}
		}
		outline( blocks, details );
		if ( data.skippedStyles?.length ) {
			const skipped = make( card, 'details', 'oxa-skipped' );
			make(
				skipped,
				'summary',
				'',
				__( 'Some styles were skipped', 'oxilay' )
			);
			make(
				skipped,
				'p',
				'',
				__(
					'Review these settings in the editor. The rest of your layout is ready to use.',
					'oxilay'
				)
			);
			const list = make( skipped, 'ul' );
			for ( const item of data.skippedStyles ) {
				make( list, 'li', '', item );
			}
		}
		if ( data.notes?.length ) {
			make(
				card,
				'p',
				'',
				__(
					'Check placeholder links and media before publishing.',
					'oxilay'
				)
			);
		}
		if ( editing ) {
			const insert = ( inside ) => {
				if ( ! editor?.insert( blocks, inside ) ) {
					status.textContent = inside
						? __(
								'Select a container in the editor first.',
								'oxilay'
						  )
						: __(
								'Unable to insert. Check the document limits.',
								'oxilay'
						  );
					return;
				}
				close();
			};
			button(
				card,
				__( 'Insert at end', 'oxilay' ),
				'plus-alt2',
				() => insert( false ),
				'oxa-primary'
			);
			button(
				card,
				__( 'Insert in selected container', 'oxilay' ),
				null,
				() => insert( true )
			);
		}
		if ( data.source || source ) {
			button(
				card,
				__( 'Attach layout to next prompt', 'oxilay' ),
				'paperclip',
				() => {
					if ( task ) {
						return;
					}
					attachLayout( { source: data.source || source, blocks } );
					input.focus();
				}
			);
		}
		if ( source && ! editing && ! data.partial ) {
			const change = make( card, 'details', 'oxa-change' );
			make(
				change,
				'summary',
				'',
				sprintf(
					/* translators: %s is the layout to revise. */
					__( 'Update “%s” instead', 'oxilay' ),
					source.title
				)
			);
			make(
				change,
				'p',
				'',
				__(
					'This replaces the entire draft layout. Published content stays live until you publish the changes.',
					'oxilay'
				)
			);
			button( change, __( 'Replace draft layout', 'oxilay' ), null, () =>
				run( __( 'Saving draft…', 'oxilay' ), async ( signal ) => {
					const result = await post(
						{
							action: 'update',
							id: source.id,
							revision: source.revision,
							blocks,
						},
						signal
					);
					if ( signal.aborted ) {
						return;
					}
					const confirmation = make( card, 'div', 'oxa-saved' );
					change.replaceWith( confirmation );
					link(
						confirmation,
						__( 'Draft updated. Open in Oxilay', 'oxilay' ),
						result.editor,
						true
					);
				} )
			);
		}
		const form = make( card, editing ? 'details' : 'div', 'oxa-save' );
		if ( editing ) {
			make(
				form,
				'summary',
				'',
				__( 'Save as a separate draft', 'oxilay' )
			);
		}
		const destination = make( form, 'select' );
		destination.setAttribute( 'aria-label', __( 'Draft type', 'oxilay' ) );
		for ( const [ value, label ] of Object.entries( cfg.locations ).sort(
			( [ a ], [ b ] ) => Number( b === 'page' ) - Number( a === 'page' )
		) ) {
			make( destination, 'option', '', label ).value = value;
		}
		destination.value = data.location || 'page';
		const title = make( form, 'input' );
		title.placeholder = __( 'New draft title', 'oxilay' );
		title.setAttribute( 'aria-label', title.placeholder );
		title.maxLength = 120;
		title.value = data.title || '';
		button(
			form,
			data.partial
				? __( 'Save partial draft', 'oxilay' )
				: __( 'Create draft', 'oxilay' ),
			'plus-alt2',
			() => {
				if ( ! title.value.trim() ) {
					title.focus();
					return;
				}
				run( __( 'Creating draft…', 'oxilay' ), async ( signal ) => {
					const result = await post(
						{
							action: 'draft',
							title: title.value.trim(),
							location: destination.value,
							blocks,
						},
						signal
					);
					if ( signal.aborted ) {
						return;
					}
					form.remove();
					const saved = make( card, 'div', 'oxa-saved' );
					make(
						saved,
						'strong',
						'',
						sprintf(
							/* translators: %s is the saved document title. */
							__( 'Draft saved — %s', 'oxilay' ),
							result.title
						)
					);
					link(
						saved,
						__( 'Open in Oxilay', 'oxilay' ),
						result.editor,
						true
					);
					if ( result.preview ) {
						link(
							saved,
							__( 'Preview', 'oxilay' ),
							result.preview,
							true
						);
					}
					saved.scrollIntoView( { block: 'nearest' } );
				} );
			},
			'oxa-primary'
		);
		card.scrollIntoView( { block: 'nearest' } );
	}
	function submit() {
		const text = input.value.trim();
		if ( ! profile.revision || ! text || task ) {
			return;
		}
		if ( stream && credentialsVisible() ) {
			detach();
			status.textContent = __(
				'Screen capture ended to protect credentials.',
				'oxilay'
			);
			return;
		}
		let snapshot = image.getAttribute( 'src' ) || '';
		if ( stream ) {
			try {
				snapshot = frame( preview );
			} catch ( error ) {
				status.textContent = error.message;
				return;
			}
		}

		const context = {
			view:
				editor?.context() ||
				document.querySelector( '#oxilay-admin [aria-current=page]' )
					?.textContent ||
				'Oxilay administration',
			history: chat.slice( -4 ),
			request: text,
		};
		if ( attached ) {
			context.previousDesign = {
				title: attached.source.title,
				location: attached.source.location,
				blocks: attached.blocks,
			};
			if ( new Blob( [ JSON.stringify( context ) ] ).size > 60000 ) {
				status.textContent = __(
					'This layout is too large to send. Remove it and describe a smaller section.',
					'oxilay'
				);
				return;
			}
		} else if (
			previousDesign &&
			new Blob( [ JSON.stringify( { ...context, previousDesign } ) ] )
				.size <= 60000
		) {
			context.previousDesign = previousDesign;
		}
		const source = attached?.source;
		const prompt = JSON.stringify( context );
		const payload = {
			action: 'ask',
			prompt,
			image: snapshot,
		};
		run(
			__( 'Waiting for a reply…', 'oxilay' ),
			async ( signal, retryModel ) => {
				const data = await post(
					{ ...payload, retryModel, revision: profile.revision },
					signal
				);
				if ( signal.aborted ) {
					return;
				}
				if (
					! data.local &&
					! data.source &&
					! source &&
					! data.items
				) {
					chat.push( {
						user: text.slice( 0, 1400 ),
						assistant: data.message.slice( 0, 1600 ),
					} );
					if ( chat.length > 4 ) {
						chat.shift();
					}
				}
				if ( ! stream ) {
					detach();
				}
				input.value = '';
				intro.hidden = true;
				const turn = make( thread, 'div', 'oxa-turn' );
				make( turn, 'p', 'oxa-user', text );
				data.brief = text;
				showReply( turn, data, source );
				attachLayout();
				if ( thread.childElementCount > 11 ) {
					intro.nextElementSibling.remove();
				}
				thread.scrollTop = turn.offsetTop - thread.offsetTop;
			},
			true,
			undefined,
			!! snapshot
		);
	}
	input.addEventListener( 'input', () => {
		recovery.hidden = true;
		update();
	} );
	panel.addEventListener( 'keydown', ( event ) => {
		event.stopPropagation();
		if ( event.key === 'Escape' ) {
			close();
		}
		if (
			event.target === input &&
			event.key === 'Enter' &&
			! event.shiftKey &&
			! event.isComposing
		) {
			event.preventDefault();
			submit();
		}
	} );
	window.addEventListener( 'pagehide', () => {
		cancel();
		detach();
	} );
	window.OxilayAssistant = {
		mount,
		connect( adapter ) {
			editor = adapter;
		},
	};
	providerState();

	update();
} )();
