/* global ajaxurl */
( () => {
	const { __ } = wp.i18n;
	const root = document.getElementById( 'ox-mcp' );
	if ( ! root ) {
		return;
	}
	const get = ( id ) => document.getElementById( 'om-' + id );
	const endpoint = get( 'endpoint' ).value;
	const form = get( 'create' );
	const key = get( 'key' );
	const revoke = get( 'revoke' );
	const status = ( message ) => {
		get( 'result' ).textContent = message;
	};
	for ( const button of root.querySelectorAll( '[data-copy]' ) ) {
		button.addEventListener( 'click', async () => {
			const field = document.getElementById( button.dataset.copy );
			const value = field.value || field.textContent;
			const label = button.textContent;
			button.disabled = true;
			try {
				await navigator.clipboard.writeText( value );
				button.textContent = __( 'Copied', 'oxilay' );
			} catch {
				if ( field.select ) {
					field.focus();
					field.select();
				} else {
					const range = document.createRange();
					range.selectNodeContents( field );
					field.ownerDocument.defaultView
						.getSelection()
						.removeAllRanges();
					field.ownerDocument.defaultView
						.getSelection()
						.addRange( range );
				}
				button.textContent = __( 'Press Ctrl/Cmd+C', 'oxilay' );
			}
			setTimeout( () => {
				button.textContent = label;
				button.disabled = false;
			}, 1800 );
		} );
	}
	async function manage( operation ) {
		const body = new URLSearchParams( {
			action: 'oxilay_mcp_access',
			nonce: root.dataset.nonce,
			operation,
		} );
		if ( operation === 'create' ) {
			body.set( 'scope', get( 'scope' ).value );
			body.set( 'days', get( 'days' ).value );
		}
		const res = await fetch( ajaxurl, {
			method: 'POST',
			body,
			cache: 'no-store',
		} );
		const reply = await res.json();
		if ( ! res.ok || ! reply.success ) {
			throw new Error( 'Access' );
		}
		return reply.data;
	}
	async function test( existing = false ) {
		const report = existing
			? ( message ) => {
					get( 'check-result' ).textContent = message;
			  }
			: status;
		const value = existing
			? get( 'check-key' )
					.value.trim()
					.replace( /^Bearer +/i, '' )
			: key.value;
		if ( existing ) {
			get( 'check-key' ).value = '';
		}
		if ( ! /^oxm_[a-f0-9]{64}$/.test( value ) ) {
			report(
				__(
					'Enter the MCP key beginning with oxm_. Use the key created on this page.',
					'oxilay'
				)
			);
			return;
		}
		const testButton = get( existing ? 'check-button' : 'test' );
		testButton.disabled = true;
		report( __( 'Checking tools…', 'oxilay' ) );
		try {
			const res = await fetch( endpoint, {
				method: 'POST',
				credentials: 'omit',
				cache: 'no-store',
				redirect: 'error',
				headers: {
					'Content-Type': 'application/json',
					Accept: 'application/json, text/event-stream',
					Authorization: 'Bearer ' + value,
					'MCP-Protocol-Version': '2025-11-25',
				},
				body: JSON.stringify( {
					jsonrpc: '2.0',
					id: 1,
					method: 'tools/list',
					params: {},
				} ),
			} );
			if ( res.status === 401 ) {
				report(
					__(
						'401 · Key rejected. Check for duplicate profiles, an old key or a missing Authorization header.',
						'oxilay'
					)
				);
				return;
			}
			const reply = await res.json();
			if ( ! res.ok || ! reply.result?.tools?.length ) {
				throw new Error( 'Tools' );
			}
			report(
				__(
					'Connection verified. This key can access the MCP tools.',
					'oxilay'
				)
			);
		} catch {
			report(
				__(
					'Could not reach MCP. Check the server URL and Authorization header in Connection help.',
					'oxilay'
				)
			);
		} finally {
			testButton.disabled = false;
		}
	}
	if ( form ) {
		const scope = get( 'scope' );
		scope.addEventListener( 'change', () => {
			for ( const hint of root.querySelectorAll( '[data-scope]' ) ) {
				hint.hidden = scope.value !== hint.dataset.scope;
			}
		} );
		const submit = form.querySelector( 'button' );
		submit.disabled = submit.dataset.enabled !== 'yes';
		scope.dispatchEvent( new Event( 'change' ) );
		form.addEventListener( 'submit', async ( e ) => {
			e.preventDefault();
			if ( submit.disabled ) {
				return;
			}
			submit.disabled = true;
			try {
				const data = await manage( 'create' );
				form.hidden = true;
				get( 'secret' ).hidden = false;
				get( 'state' ).textContent = __( 'MCP key active', 'oxilay' );
				get( 'state' ).dataset.active = 'yes';
				revoke.hidden = false;
				key.value = data.token;
				root.dispatchEvent( new Event( 'oxilay-key-created' ) );
				key.focus();
				test();
			} catch {
				status(
					__(
						'Could not create a key. Refresh to check the current connection.',
						'oxilay'
					)
				);
				submit.disabled = false;
			}
		} );
	}
	get( 'test' ).addEventListener( 'click', () => test() );
	get( 'check-button' )?.addEventListener( 'click', () => test( true ) );
	get( 'done' ).addEventListener( 'click', () => {
		key.value = '';
		window.location.reload();
	} );
	window.addEventListener( 'pagehide', () => {
		key.value = '';
		if ( get( 'check-key' ) ) {
			get( 'check-key' ).value = '';
		}
	} );
	window.addEventListener( 'pageshow', ( e ) => {
		if ( e.persisted ) {
			window.location.reload();
		}
	} );
	const dialog = get( 'confirm' );
	revoke.addEventListener( 'click', () => {
		dialog.returnValue = '';
		dialog.showModal();
	} );
	dialog.addEventListener( 'close', async () => {
		if ( dialog.returnValue !== 'revoke' ) {
			return;
		}
		revoke.disabled = true;
		try {
			await manage( 'revoke' );
			key.value = '';
			window.location.reload();
		} catch {
			status(
				__(
					'Could not verify revocation. Refresh and try again.',
					'oxilay'
				)
			);
			revoke.disabled = false;
		}
	} );
	const api = get( 'api' );
	const cfg = window.oxilayAssistantConfig;
	if ( ! api || ! cfg ) {
		return;
	}
	const url = get( 'api-url' );
	const keyInput = get( 'api-key' );
	const model = get( 'model' );
	const link = get( 'api-link' );
	const options = get( 'api-options' );
	const save = get( 'api-save' );
	const remove = get( 'disconnect' );
	const report = get( 'provider' );
	const presets = Array.from( api.querySelectorAll( '[data-url]' ) );
	const refresh = get( 'refresh' );
	const manual = get( 'model-manual' );
	let saved = cfg.provider;
	let busy = false;
	let discovered = false;
	let custom = false;
	const normalized = () => {
		const address = url.value.trim().replace( /\/+$/, '' );
		const local = address.match(
			/^http:\/\/(?:localhost|127\.0\.0\.1):(3001|31415)(?:\/v1(?:\/chat\/completions|\/models)?)?$/i
		);
		return local
			? 'http://127.0.0.1:' + local[ 1 ] + '/v1'
			: address.replace( /\/chat\/completions$/i, '' );
	};
	const same = () =>
		!! saved.revision && saved.url === normalized() && ! keyInput.value;
	function display( message, success = false ) {
		report.dataset.success = success ? 'yes' : 'no';
		report.textContent = message;
	}
	function controls() {
		const active = same();
		const field = custom ? manual : model;
		keyInput.required = ! ( saved.revision && saved.url === normalized() );
		options.hidden = ! discovered;
		model.hidden = custom;
		model.required = discovered && ! custom;
		model.disabled = busy || ! discovered || custom;
		manual.hidden = ! custom;
		manual.required = discovered && custom;
		manual.disabled = busy || ! discovered || ! custom;
		get( 'model-label' ).htmlFor = field.id;
		get( 'manual-hint' ).hidden = ! custom;
		get( 'api-hint' ).hidden = discovered;
		save.textContent = active
			? __( 'Load models', 'oxilay' )
			: __( 'Connect', 'oxilay' );
		if ( discovered ) {
			save.textContent = __( 'Save model', 'oxilay' );
		}
		save.disabled =
			busy ||
			( discovered &&
				( ! field.value ||
					( active && field.value === saved.model ) ) );
		get( 'ask' ).hidden = ! active;
		remove.hidden = ! active;
		for ( const item of [ url, keyInput, refresh, remove, ...presets ] ) {
			item.disabled = busy;
		}
	}
	function reset() {
		discovered = false;
		custom = false;
		model.replaceChildren();
		manual.value = '';
		display( '' );
		controls();
	}
	function addressChanged() {
		const address = normalized();
		const preset = presets.find(
			( item ) => item.dataset.url === address && address
		);
		for ( const item of presets ) {
			item.setAttribute(
				'aria-pressed',
				String( preset ? item === preset : ! item.dataset.url )
			);
		}
		const localInfo = get( 'freellm-info' );
		localInfo.hidden =
			! address ||
			! localInfo.dataset.urls.split( ' ' ).includes( address );
		get( 'openai-info' ).hidden = address !== 'https://api.openai.com/v1';
		link.hidden = ! preset;
		if ( preset ) {
			link.href = preset.dataset.keys;
		} else {
			link.removeAttribute( 'href' );
		}
		keyInput.value = '';
		keyInput.placeholder = same()
			? __( 'Saved · leave blank to keep this key', 'oxilay' )
			: __( 'Paste your provider API key', 'oxilay' );
		reset();
	}
	for ( const item of presets ) {
		item.addEventListener( 'click', () => {
			if (
				! item.dataset.url &&
				item.getAttribute( 'aria-pressed' ) === 'true'
			) {
				url.focus();
				return;
			}
			url.value = item.dataset.url;
			addressChanged();
			if ( same() ) {
				configure( 'models' );
			} else {
				( url.value ? keyInput : url ).focus();
			}
		} );
	}
	url.addEventListener( 'input', addressChanged );
	keyInput.addEventListener( 'input', reset );
	model.addEventListener( 'change', () => {
		controls();
		display(
			model.value && ! save.disabled
				? __( 'Click Save model to use this selection.', 'oxilay' )
				: ''
		);
	} );
	manual.addEventListener( 'input', controls );
	window.addEventListener( 'pagehide', () => {
		keyInput.value = '';
	} );
	function populate( data ) {
		custom = !! data.manual;
		const current = same() ? saved.model : '';
		const choices = data.models;
		model.replaceChildren(
			new Option( __( 'Choose a model', 'oxilay' ), '' )
		);
		for ( const id of choices ) {
			model.add( new Option( id, id ) );
		}
		model.value = choices.includes( current ) ? current : '';
		manual.value = custom ? current : '';
		discovered = true;
		if ( custom ) {
			display(
				__(
					'Enter your custom model to verify the connection.',
					'oxilay'
				)
			);
		} else if ( current && ! model.value ) {
			display(
				__(
					'Your saved model is no longer listed. Choose another model and save.',
					'oxilay'
				)
			);
		} else {
			display(
				current
					? __(
							'Connected. Your current model is selected.',
							'oxilay'
					  )
					: __(
							'Connected. Choose a chat model and click Save model.',
							'oxilay'
					  ),
				true
			);
		}
	}
	async function configure( action ) {
		if ( busy ) {
			return;
		}
		const loading = action === 'models';
		const saving = action === 'save';
		const body = { action, session: cfg.session };
		if ( loading || saving ) {
			Object.assign( body, { url: url.value, secret: keyInput.value } );
			if ( saving ) {
				body.model = custom ? manual.value.trim() : model.value;
			}
		}
		busy = true;
		controls();
		const labels = {
			models: __( 'Loading chat models…', 'oxilay' ),
			save: __( 'Saving model…', 'oxilay' ),
			disconnect: __( 'Disconnecting…', 'oxilay' ),
		};
		display( labels[ action ] );
		try {
			const res = await fetch( cfg.url, {
				method: 'POST',
				credentials: 'same-origin',
				cache: 'no-store',
				redirect: 'error',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': cfg.nonce,
				},
				body: JSON.stringify( body ),
			} );
			const data = await res.json();
			if (
				! res.ok ||
				! ( loading ? Array.isArray( data.models ) : data.provider )
			) {
				if ( loading && ! discovered ) {
					keyInput.value = '';
				}
				display(
					data.message ||
						__(
							'Check your WordPress session and try again.',
							'oxilay'
						)
				);
				return;
			}
			if ( loading ) {
				populate( data );
				return;
			}
			saved = data.provider;
			keyInput.value = '';
			if ( saving ) {
				url.value = saved.url;
				keyInput.placeholder = __(
					'Saved · leave blank to keep this key',
					'oxilay'
				);
			} else {
				addressChanged();
			}
			window.dispatchEvent(
				new CustomEvent( 'oxilay-api-updated', { detail: saved } )
			);
			display(
				saving
					? __(
							'Model saved. Open the assistant to start chatting.',
							'oxilay'
					  )
					: __( 'Saved key removed.', 'oxilay' ),
				true
			);
		} catch {
			display(
				__(
					'Could not reach WordPress. Check your connection and try again.',
					'oxilay'
				)
			);
		} finally {
			busy = false;
			controls();
		}
	}
	api.addEventListener( 'submit', ( event ) => {
		event.preventDefault();
		configure( discovered ? 'save' : 'models' );
	} );
	refresh.addEventListener( 'click', () => configure( 'models' ) );
	remove.addEventListener( 'click', () => configure( 'disconnect' ) );
	addressChanged();
	if ( same() ) {
		configure( 'models' );
	}
} )();
