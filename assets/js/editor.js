/* global oxilayApi, OxilayRecovery, oxilayConfig, OxilayStore, OxilayUI, OxilayDesign, OxilayPresets, OxilayLivePreview */
( async () => {
	const app = document.querySelector( '#oxilay-editor' );
	if ( ! app ) {
		return;
	}
	const cfg = oxilayConfig;
	const panelLabels = {
		Elements: window.wp.i18n.__( 'Elements', 'oxilay' ),
		Structure: window.wp.i18n.__( 'Structure', 'oxilay' ),
		'Site Settings': window.wp.i18n.__( 'Site Settings', 'oxilay' ),
		'Page Settings': window.wp.i18n.__( 'Page Settings', 'oxilay' ),
		'User Preferences': window.wp.i18n.__( 'User Preferences', 'oxilay' ),
		History: window.wp.i18n.__( 'History', 'oxilay' ),
		Conditions: window.wp.i18n.__( 'Conditions', 'oxilay' ),
	};
	const {
		el,
		icon,
		label,
		button,
		select,
		defaults,
		fieldRow,
		contentField,
	} = OxilayUI;
	const api = oxilayApi( cfg );
	try {
		const systemTheme = window.matchMedia( '(prefers-color-scheme: dark)' );
		let theme = cfg.theme,
			themeSaving = false;
		function applyTheme() {
			if ( theme === 'auto' ) {
				if ( systemTheme.matches ) {
					app.dataset.theme = 'dark';
				} else {
					app.dataset.theme = 'light';
				}
			} else {
				app.dataset.theme = theme;
			}
		}
		applyTheme();
		systemTheme.addEventListener( 'change', applyTheme );
		let model = await api( cfg.endpoint );
		let savedDesign = structuredClone( cfg.design.values );
		let siteDirty = false,
			designSaving = false;
		const store = new OxilayStore(
			structuredClone( model.document.blocks ),
			model.settings,
			model.rules
		);
		try {
			await store.loadWasm( cfg.wasm );
		} catch {
			store.engine = null;
		}
		const foldedBranches = new Set();
		const treeRows = new Map();
		let treeActions;
		let treeWindow;
		let selected = null,
			device = 'desktop',
			tab = 'Content',
			part = 'root',
			state = 'normal';
		let panel =
				cfg.initialPanel === 'design' && cfg.designEndpoint
					? 'Site Settings'
					: 'Elements',
			preview = false,
			dragging = null,
			marker = null,
			context = 0;
		let dirty = false,
			serial = 0,
			saving = false;
		let settings = store.settings;
		let settingsTab = 'General';
		let canvasGeneration = 0;
		if ( ! model.location ) {
			context = cfg.id;
		}
		if ( model.location === 'single' ) {
			context = cfg.entries.find( ( e ) => e.type === 'post' )?.id ?? 0;
		}
		let frame = el( 'iframe', {
			title: 'Page canvas',
		} );
		const stage = el(
			'main',
			{
				class: 'oxilay-stage',
			},
			frame
		);
		const side = el( 'aside', {
			class: 'oxilay-sidebar',
		} );
		const status = el(
			'span',
			{
				class: 'oxilay-status',
				role: 'status',
			},
			model.hasDraft
				? 'Draft saved'
				: window.wp.i18n.__( 'All changes saved', 'oxilay' )
		);
		const toolbar = el( 'header', {
			class: 'oxilay-toolbar',
		} );
		// Keep the server-rendered loading screen through engine and canvas startup.
		app.append( toolbar, side, stage );
		const frames = new Map();
		let canvas,
			root,
			positionTools = () => {};
		let showGrid = true;
		// Store entries are discarded on deletion. Weak keys keep undo history
		// from retaining detached frames and widgets.
		const canvasNodes = new WeakMap();
		function viewNode( id, tree = root ) {
			if ( ! id || ! tree ) {
				return null;
			}
			if ( tree === root ) {
				const cached = canvasNodes.get( store.index.get( id ) );
				if ( cached && tree.contains( cached ) ) {
					return cached;
				}
			}
			return tree.querySelector(
				'[data-oxilay-node="' + CSS.escape( id ) + '"]'
			);
		}
		const notify = ( statusText, error = false ) => {
			status.textContent = statusText;
			status.classList.toggle( 'error', error );
		};
		store.onFallback = () => {
			app.dataset.engine = 'js';
			message(
				'Switched to JavaScript',
				'Your edits and undo history are still available. Save a draft before leaving.'
			);
		};
		const live = new OxilayLivePreview( cfg.id, notify );
		const changed = () => {
			dirty = true;
			serial++;
			scheduleRecovery();
			notify( window.wp.i18n.__( 'Unsaved changes', 'oxilay' ) );
			toolbar.querySelector( '.oxilay-primary' ).disabled = saving;
			const discard = toolbar.querySelector( '[data-discard]' );
			if ( discard ) {
				discard.disabled = saving;
			}
		};
		// Overlay only the editor stage. The page DOM and snapshots stay untouched.
		const guides = el( 'div', {
			class: 'oxilay-layout-grid',
			'aria-hidden': true,
			hidden: true,
		} );
		stage.append( guides );
		function drawGuides() {
			const g = cfg.grid[ device ];
			guides.hidden = preview || ! g.enabled;
			if ( guides.hidden ) {
				return;
			}
			const width = parseFloat( frame.style.width );
			if ( ! width ) {
				return;
			}
			const scale = Math.min( 1, stage.clientWidth / width );
			const viewport = canvas?.documentElement.clientWidth || width;
			const area = Math.min(
				g.width || viewport,
				Math.max( g.columns, viewport - 2 * g.margin )
			);
			const gap = Math.min(
				g.gutter,
				( area - g.columns ) / Math.max( 1, g.columns - 1 )
			);
			Object.assign( guides.style, {
				left:
					Math.max( 0, ( stage.clientWidth - width * scale ) / 2 ) +
					( ( viewport - area ) * scale ) / 2 +
					'px',
				width: area * scale + 'px',
				height: parseFloat( frame.style.height ) * scale + 'px',
				gridTemplateColumns: 'repeat(' + g.columns + ',minmax(0,1fr))',
				columnGap: gap * scale + 'px',
				color: g.color,
				opacity: g.opacity / 100,
			} );
			if ( guides.childElementCount !== g.columns ) {
				guides.replaceChildren(
					...Array.from(
						{
							length: g.columns,
						},
						() => el( 'i' )
					)
				);
			}
		}
		function fit( target = frame ) {
			const available = Math.max( 1, stage.clientWidth );
			let width;
			if ( device === 'desktop' ) {
				width = Math.max( 1025, window.innerWidth );
			} else if ( device === 'tablet' ) {
				width = 820;
			} else {
				width = 390;
			}
			const scale = Math.min( 1, available / width );
			Object.assign( target.style, {
				width: width + 'px',
				height:
					Math.max(
						window.innerHeight,
						Math.ceil( stage.clientHeight / scale )
					) + 'px',
				transform: 'scale(' + scale + ')',
			} );
			stage.style.setProperty( '--frame-width', width * scale + 'px' );
			if ( target === frame ) {
				if ( root && target.dataset.device !== device ) {
					target.dataset.device = device;
					root.querySelectorAll(
						'[data-widget="container"]'
					).forEach( syncContainer );
				}
				drawGuides();
			}
		}
		new ResizeObserver( () => fit() ).observe( stage );
		function tool( name, symbol, action, attrs = {} ) {
			return button( icon( symbol ), action, {
				class: 'oxilay-tool',
				title: name,
				'aria-label': name,
				...attrs,
			} );
		}
		// Width belongs to this account and browser, never to the page.
		const widthKey = 'oxilay:panel:' + cfg.siteKey + ':' + cfg.userId;
		const splitter = el( 'div', {
			class: 'oxilay-splitter',
			role: 'separator',
			tabindex: 0,
			'aria-label': 'Sidebar width',
			'aria-orientation': 'vertical',
			'aria-valuemin': 280,
			'aria-valuemax': 500,
			title: 'Drag to resize · Double-click to reset',
		} );
		app.append( splitter );
		function resizePanel( width, remember = true ) {
			width = Math.round(
				Math.max( 280, Math.min( 500, width || 324 ) )
			);
			app.style.setProperty( '--ox-width', width + 'px' );
			splitter.setAttribute( 'aria-valuenow', String( width ) );
			if ( remember ) {
				try {
					localStorage.setItem( widthKey, String( width ) );
				} catch {}
			}
		}
		try {
			resizePanel( Number( localStorage.getItem( widthKey ) ), false );
		} catch {
			resizePanel( 324, false );
		}
		splitter.onpointerdown = ( e ) => {
			if ( e.button !== 0 ) {
				return;
			}
			splitter.setPointerCapture( e.pointerId );
			app.classList.add( 'oxilay-resizing' );
		};
		splitter.onpointermove = ( e ) => {
			if ( splitter.hasPointerCapture( e.pointerId ) ) {
				resizePanel( e.clientX, false );
			}
		};
		splitter.onlostpointercapture = () => {
			app.classList.remove( 'oxilay-resizing' );
			resizePanel( side.offsetWidth );
		};
		splitter.ondblclick = () => resizePanel( 324 );
		splitter.onkeydown = ( e ) => {
			if (
				! [ 'ArrowLeft', 'ArrowRight', 'Home', 'End' ].includes( e.key )
			) {
				return;
			}
			e.preventDefault();
			e.stopPropagation();
			let _width;
			if ( e.key === 'Home' ) {
				_width = 280;
			} else if ( e.key === 'End' ) {
				_width = 500;
			} else {
				_width =
					side.offsetWidth + ( e.key === 'ArrowLeft' ? -12 : 12 );
			}
			resizePanel( _width );
		};
		function openPanel( name ) {
			const collapsed = app.classList.contains( 'collapsed' );
			app.classList.remove( 'collapsed' );
			if ( preview ) {
				togglePreview();
			} else if ( collapsed ) {
				updateToolbar();
			}
			closeMenu();
			panel = name;
			syncPanelButtons();
			sidebar();
			fit();
		}
		function showElements() {
			openPanel( 'Elements' );
			side.querySelector( 'input[type=search]' ).focus();
		}
		function togglePreview() {
			closeMenu();
			if ( canvas ) {
				applyPalette( canvas );
			}
			OxilayDesign.closePopover();
			preview = ! preview;
			app.classList.toggle( 'preview', preview );
			canvas?.body.classList.toggle( 'editing', ! preview );
			previewState();
			root?.querySelectorAll( '[data-widget=container]' ).forEach(
				syncContainer
			);
			if ( ! preview ) {
				selectNode( selected );
			}
			updateToolbar();
			syncEmptyState();
			fit();
			reloadCanvas();
		}
		function brandMenu() {
			const menu = el( 'details', {
				class: 'oxilay-brand-menu',
			} );
			const brand = el(
				'summary',
				{
					class: 'oxilay-brand',
					'aria-label': 'Oxilay menu',
					title: 'Oxilay menu',
				},
				el( 'img', {
					src: cfg.logo,
					alt: '',
					width: 28,
					height: 28,
				} ),
				'Oxilay',
				icon( 'down' )
			);
			const options = el( 'div', {
				class: 'oxilay-options',
				'aria-label': 'Editor actions',
			} );
			function action( name, symbol, run ) {
				const caption = panelLabels[ name ] || name;
				const item =
					typeof run === 'string'
						? el(
								'a',
								{
									href: run,
								},
								caption
						  )
						: button( caption, run );
				item.prepend( icon( symbol ) );
				if ( typeof run === 'function' ) {
					item.dataset.action = name;
				}
				options.append( item );
			}
			if ( cfg.designEndpoint ) {
				action( 'Site Settings', 'settings', () =>
					openPanel( 'Site Settings' )
				);
			}
			action( 'User Preferences', 'user-gear', () =>
				openPanel( 'User Preferences' )
			);
			action( 'History', 'history', () => {
				historyTab = 'Actions';
				openPanel( 'History' );
			} );
			action( 'Find & shortcuts', 'search', finder );
			action(
				preview ? 'Back to editor' : 'Canvas Preview',
				preview ? 'edit' : 'expand',
				togglePreview
			);
			options.append( el( 'hr' ) );
			if ( cfg.themeBuilder && settings ) {
				action( 'Theme Builder', 'layer-group', cfg.themeBuilder );
			}
			if ( cfg.wpEditor ) {
				action( 'WordPress editor', 'pen-to-square', cfg.wpEditor );
			}
			action(
				! model.location
					? 'Back to WordPress'
					: 'Back to Theme Builder',
				'back',
				cfg.exit
			);
			menu.append( brand, options );
			return menu;
		}
		function pageMenu() {
			const menu = el( 'details', {
				class: 'oxilay-page-menu',
			} );
			const title = el(
				'span',
				{
					class: 'oxilay-doc-title',
				},
				settings?.title || model.title || 'Untitled'
			);
			const options = el( 'div', {
				class: 'oxilay-options',
			} );
			const section = settings ? 'Page Settings' : 'Conditions';
			options.append( button( section, () => openPanel( section ) ) );
			if ( model.location ) {
				options.append(
					button( 'Conditions', () => openPanel( 'Conditions' ) )
				);
			}
			if ( cfg.canPublish ) {
				options.append(
					button( 'Save draft', () => save( 'draft' ), {
						disabled: saving,
						title: 'Ctrl / Cmd + S',
					} )
				);
			}
			options.append( button( 'Saved versions', versions ) );
			options.append(
				button(
					'Discard local edits',
					() => {
						if (
							! dirty ||
							saving ||
							! OxilayUI.confirmAction(
								'Return to the last WordPress save? This affects the document only.'
							)
						) {
							return;
						}
						if (
							edit( {
								op: 'replace',
								value: {
									document: model.document,
									settings: model.settings,
									rules: model.rules,
								},
							} )
						) {
							dirty = false;
							paused = false;
							checkpoint();
							updateToolbar();
							notify(
								siteDirty
									? 'Site changes pending'
									: 'Local edits discarded'
							);
						}
					},
					{
						disabled: saving || ! dirty,
						'data-discard': true,
					}
				)
			);
			menu.append(
				el(
					'summary',
					{
						title: 'Page actions',
						'aria-label': title.textContent + ' · Page actions',
					},
					title,
					icon( 'down' )
				),
				options
			);
			return menu;
		}
		function closeMenu( except = null ) {
			for ( const menu of toolbar.querySelectorAll( 'details[open]' ) ) {
				if ( menu !== except ) {
					menu.open = false;
				}
			}
		}
		document.addEventListener( 'pointerdown', ( event ) =>
			closeMenu( event.target.closest( '.oxilay-toolbar details' ) )
		);
		toolbar.addEventListener( 'click', ( event ) => {
			if ( event.target.closest( '.oxilay-options' ) ) {
				closeMenu();
			} else if ( event.target.closest( 'summary' ) ) {
				closeMenu( event.target.closest( 'details' ) );
			}
		} );
		document.addEventListener( 'keydown', ( event ) => {
			const menu = toolbar.querySelector( 'details[open]' );
			if ( ! menu ) {
				return;
			}
			if ( event.key === 'Escape' ) {
				closeMenu();
				menu.querySelector( 'summary' ).focus();
			} else if (
				[ 'ArrowUp', 'ArrowDown' ].includes( event.key ) &&
				menu.contains( event.target )
			) {
				event.preventDefault();
				const items = [
					...menu.querySelectorAll( 'button:enabled,a' ),
				];
				const i = items.indexOf( app.ownerDocument.activeElement );
				items[
					( event.key === 'ArrowDown'
						? i + 1
						: ( i < 0 ? 0 : i ) - 1 + items.length ) % items.length
				]?.focus();
			}
		} );
		function syncPanelButtons() {
			for ( const item of toolbar.querySelectorAll(
				'.oxilay-brand-menu [data-action]'
			) ) {
				item.setAttribute(
					'aria-current',
					String(
						! preview &&
							! app.classList.contains( 'collapsed' ) &&
							item.dataset.action === panel
					)
				);
			}
			for ( const panelButton of toolbar.querySelectorAll(
				'.oxilay-tools > button'
			) ) {
				const name = panelButton.getAttribute( 'aria-label' );
				if (
					[ 'Page Settings', 'Structure', 'Add elements' ].includes(
						name
					)
				) {
					panelButton.setAttribute(
						'aria-pressed',
						String(
							! preview &&
								! app.classList.contains( 'collapsed' ) &&
								( name === 'Add elements'
									? panel === 'Elements'
									: name === panel )
						)
					);
				}
			}
		}
		// Preview overrides live only in this editor session, outside site settings and history.
		// Keep the current frame, selection and scroll position on base color edits.
		// More specific dark overrides remain in the stylesheet generated by WordPress.
		function syncBaseColors( doc ) {
			const id = 'oxilay-editor-base-colors';
			let sheet = doc.getElementById( id );
			if ( ! sheet ) {
				sheet = doc.createElement( 'style' );
				sheet.id = id;
				sheet.textContent = ':root{}';
				doc.head.append( sheet );
			}
			for ( const token of [
				'primary',
				'secondary',
				'accent',
				'text',
			] ) {
				sheet.sheet?.cssRules[ 0 ].style.setProperty(
					'--oxilay-' + token,
					cfg.design.values[ token ]
				);
			}
		}
		function applyPalette( doc ) {
			syncBaseColors( doc );
			if ( cfg.palettePreview ) {
				doc.documentElement.dataset.oxilayMode = cfg.palettePreview;
			} else {
				delete doc.documentElement.dataset.oxilayMode;
			}
			if ( doc.defaultView ) {
				doc.dispatchEvent(
					new doc.defaultView.Event( 'oxilay-palette-preview' )
				);
			}
		}
		function previewPalette( value ) {
			cfg.palettePreview = value === 'default' ? '' : value;
			if ( canvas ) {
				applyPalette( canvas );
			}
			live.apply( ( tree ) => applyPalette( tree.ownerDocument ) );
			updateToolbar();
			sidebar();
		}
		function paletteTool() {
			const value = cfg.palettePreview || 'default';
			const trigger = tool(
				'Preview colors',
				OxilayDesign.paletteIcons[ value ],
				() => {
					OxilayDesign.popover(
						trigger,
						'Preview colors',
						( close ) =>
							el(
								'div',
								{
									class: 'oxilay-palette-menu',
								},
								OxilayDesign.previewChoices( ( next ) => {
									close();
									previewPalette( next );
									toolbar
										.querySelector(
											'[aria-label="Preview colors"]'
										)
										.focus();
								} ),
								el(
									'p',
									{},
									'Preview the canvas and Live Preview tab without changing the site.'
								)
							)
					);
				},
				{
					'aria-haspopup': 'dialog',
					'aria-expanded': false,
					'data-mode': value,
				}
			);
			return trigger;
		}
		systemTheme.addEventListener( 'change', () => {
			if (
				! cfg.palettePreview &&
				cfg.design.values.colorMode === 'system' &&
				! pendingField?.isConnected &&
				[ 'Edit', 'Site Settings', 'Page Settings' ].includes( panel )
			) {
				sidebar();
			}
		} );
		function openLivePreview() {
			live.open( ( doc ) => submitPreview( '_self', doc ) );
			syncEye();
		}
		function syncEye() {
			const eye = toolbar.querySelector( '[data-preview-tab]' );
			if ( eye ) {
				eye.dataset.previewTab = live.active ? 'open' : 'closed';
				eye.title = live.active
					? 'Switch to Live Preview'
					: 'Open Live Preview';
			}
		}
		window.addEventListener( 'focus', syncEye );
		function updateToolbar() {
			// Autosave can finish while a designer is using the menu.
			const openBrand = toolbar.querySelector(
				'.oxilay-brand-menu[open]'
			);
			const active = toolbar.ownerDocument.activeElement;
			const focusedItem = openBrand?.contains( active ) ? active : null;
			const devices = el( 'div', {
				class: 'oxilay-segment',
				'aria-label': 'Device preview',
			} );
			for ( const name of [ 'desktop', 'tablet', 'mobile' ] ) {
				devices.append(
					tool(
						label( name ),
						name,
						() => {
							device = name;
							fit();
							updateToolbar();
							sidebar();
						},
						{
							'aria-pressed': String( name === device ),
						}
					)
				);
			}
			const left = el(
				'div',
				{
					class: 'oxilay-tools',
				},
				openBrand || brandMenu(),
				el( 'span', {
					class: 'oxilay-separator',
				} ),
				tool( 'Add elements', 'plus', showElements ),
				tool( 'Structure', 'layers', () => openPanel( 'Structure' ) ),
				...( settings
					? [
							tool( 'Page Settings', 'page', () =>
								openPanel( 'Page Settings' )
							),
					  ]
					: [] ),
				tool( 'Undo', 'undo', () => history( false ), {
					disabled: ! store.undoStack.length,
					'data-history': 'undo',
				} ),
				tool( 'Redo', 'redo', () => history( true ), {
					disabled: ! store.redoStack.length,
					'data-history': 'redo',
				} )
			);
			let primary;
			if ( cfg.canPublish ) {
				if ( model.published ) {
					primary = 'Save changes';
				} else {
					primary = 'Publish';
				}
			} else {
				primary = 'Save draft';
			}
			const canSave =
				dirty ||
				( cfg.canPublish && ( ! model.published || model.hasDraft ) );
			const right = el(
				'div',
				{
					class: 'oxilay-actions',
				},
				status,
				tool(
					app.classList.contains( 'collapsed' ) || preview
						? 'Show panel'
						: 'Hide panel',
					'sidebar',
					() => {
						if ( preview ) {
							openPanel( panel );
						} else {
							app.classList.toggle( 'collapsed' );
						}
						updateToolbar();
						fit();
					}
				),
				tool( 'Live Preview', 'preview', openLivePreview, {
					'data-preview-tab': live.active ? 'open' : 'closed',
					title: live.active
						? 'Switch to Live Preview'
						: 'Open Live Preview',
				} ),
				button(
					primary,
					() => save( cfg.canPublish ? 'publish' : 'draft' ),
					{
						class: 'oxilay-primary',
						disabled: saving || ! canSave,
					}
				)
			);
			window.OxilayAssistant?.mount( right );
			toolbar.replaceChildren(
				left,
				el(
					'div',
					{
						class: 'oxilay-center',
					},
					pageMenu(),
					devices,
					paletteTool()
				),
				right
			);
			focusedItem?.focus( { preventScroll: true } );
			syncPanelButtons();
		}
		const recovery = new OxilayRecovery( cfg );
		let pendingField = null;
		const notice = el( 'section', {
			class: 'oxilay-notice',
			role: 'status',
			'aria-live': 'polite',
			hidden: true,
		} );
		app.append( notice );
		let localTimer,
			draftTimer,
			retryTimer,
			retryCount = 0,
			paused = false,
			leaving = false;
		let historyTab = 'Actions',
			unavailable = false;
		const snapshot = () => ( {
			document: store.document(),
			rules: structuredClone( store.rules ),
			settings: store.pageSettings(),
		} );
		function message( title, body, actions = [], kind = 'info' ) {
			notice.dataset.kind = kind;
			notice.hidden = false;
			const close = () => {
				notice.hidden = true;
			};
			notice.replaceChildren(
				el( 'strong', {}, title ),
				tool( 'Dismiss message', 'xmark', close ),
				el( 'p', {}, body ),
				el(
					'div',
					{
						class: 'oxilay-row',
					},
					...actions
				)
			);
		}
		function versions() {
			historyTab = 'Versions';
			openPanel( 'History' );
		}
		async function checkpoint() {
			clearTimeout( localTimer );
			localTimer = null;
			try {
				await recovery.write(
					dirty || siteDirty
						? {
								revision: model.revision,
								designRevision: cfg.design.revision,
								data: dirty ? snapshot() : null,
								design: siteDirty
									? structuredClone( cfg.design.values )
									: null,
						  }
						: null
				);
				unavailable = false;
				return true;
			} catch {
				if ( ! unavailable ) {
					message(
						'Local recovery unavailable',
						'Check browser storage and save your draft in WordPress before leaving.'
					);
				}
				unavailable = true;
				return false;
			}
		}
		function scheduleRecovery() {
			localTimer ??= setTimeout( checkpoint, 700 );
			if ( dirty && ! paused && ! draftTimer && ! retryTimer ) {
				draftTimer = setTimeout( () => {
					draftTimer = null;
					if ( dirty && ! paused && ! saving && navigator.onLine ) {
						save( 'draft', true );
					}
				}, 30000 );
			}
		}
		function reloadSafely() {
			if ( saving || designSaving ) {
				return;
			}
			if ( dirty || siteDirty ) {
				if (
					! OxilayUI.confirmAction(
						'Keep a recovery copy in this browser and reload the latest WordPress version?'
					)
				) {
					return;
				}
				checkpoint().then( ( ok ) => {
					if ( ok ) {
						leaving = true;
						location.reload();
					}
				} );
			} else {
				location.reload();
			}
		}
		function saveError( error, intent ) {
			checkpoint();
			const site = intent === 'site';
			const manualRetry = () => ( site ? saveDesign() : save( 'draft' ) );
			const retry = button(
				site ? 'Retry site settings' : 'Retry as draft',
				manualRetry
			);
			const actions = [ retry ];
			let title = 'Save failed',
				body = error.message;
			if ( error.code === 'revision' ) {
				if ( ! site ) {
					paused = true;
				}
				title = 'A newer version exists';
				body =
					'Your changes are still in this tab. Reload the latest version, then review your browser copy under History → Versions.';
				actions.splice(
					0,
					1,
					button( 'Keep copy and reload', reloadSafely )
				);
			} else if ( error.code === 'session' ) {
				title = 'WordPress session expired';
				actions.unshift(
					el(
						'a',
						{
							href: cfg.loginUrl,
							target: '_blank',
							rel: 'noopener',
						},
						'Sign in'
					)
				);
			} else if (
				! error.status ||
				error.status >= 500 ||
				error.code === 'busy'
			) {
				title = navigator.onLine
					? 'WordPress did not confirm the save'
					: 'You are offline';
				body = 'Your edits are still in this tab. ';
				if (
					! site &&
					intent === 'draft' &&
					dirty &&
					! paused &&
					retryCount < 3
				) {
					body += 'Oxilay will retry saving a draft.';
					if ( navigator.onLine ) {
						retryTimer = setTimeout(
							() => {
								retryTimer = null;
								if ( dirty && navigator.onLine && ! paused ) {
									save( 'draft', true );
								}
							},
							5000 * 2 ** retryCount++
						);
					}
				} else {
					body += 'Check the latest version before trying again.';
				}
			} else if (
				model.location &&
				! site &&
				[ 'conditions', 'condition_conflict' ].includes( error.code )
			) {
				openPanel( 'Conditions' );
			}
			notify( site ? 'Site settings not saved' : 'Save not confirmed' );
			message( title, body, actions, site ? 'site' : 'save' );
		}
		async function save( intent, automatic = false ) {
			if ( saving || ( automatic && ( ! dirty || paused ) ) ) {
				return;
			}
			if (
				intent === 'publish' &&
				model.location &&
				! model.published &&
				panel !== 'Conditions'
			) {
				openPanel( 'Conditions' );
				notify( 'Review conditions, then choose Publish.' );
				return;
			}
			if (
				intent === 'draft' &&
				! dirty &&
				model.published &&
				! model.hasDraft
			) {
				notify( 'No changes to save' );
				return;
			}
			clearTimeout( draftTimer );
			draftTimer = null;
			clearTimeout( retryTimer );
			retryTimer = null;
			if ( ! automatic ) {
				retryCount = 0;
			}
			saving = true;
			updateToolbar();
			notify( automatic ? 'Autosaving…' : 'Saving…' );
			const generation = serial;
			if ( dirty ) {
				checkpoint();
			}
			try {
				previousGesture = null;
				const data = snapshot();
				const result = await api( cfg.endpoint, {
					...data,
					intent,
					autosave: automatic,
					revision: model.revision,
				} );
				if ( ! result?.saved || ! result.revision ) {
					throw Error( 'Missing save confirmation.' );
				}
				model = result;
				if ( model.published && ! model.location ) {
					cfg.canvas = result.permalink;
				}
				dirty = serial !== generation;
				paused = false;
				retryCount = 0;
				checkpoint();
				if ( dirty ) {
					scheduleRecovery();
				}
				if ( [ 'save', 'offline' ].includes( notice.dataset.kind ) ) {
					notice.hidden = true;
				}
				let _noticeText;
				if ( dirty ) {
					_noticeText = 'Newer edits pending';
				} else if ( siteDirty ) {
					_noticeText = 'Site changes pending';
				} else if ( automatic ) {
					_noticeText = 'Draft autosaved';
				} else if ( intent === 'draft' ) {
					_noticeText = 'Draft saved';
				} else {
					_noticeText = 'Published';
				}
				notify( _noticeText );
				if ( panel === 'History' && historyTab === 'Versions' ) {
					sidebar();
				}
			} catch ( error ) {
				saveError( error, intent );
			} finally {
				saving = false;
				updateToolbar();
			}
		}
		window.addEventListener( 'offline', () => {
			checkpoint();
			message(
				'You are offline',
				'Keep this tab open. Pending page edits will retry as a draft when the connection returns.',
				[],
				'offline'
			);
		} );
		window.addEventListener( 'online', () => {
			if ( notice.dataset.kind === 'offline' ) {
				notice.hidden = true;
			}
			if ( dirty && ! paused ) {
				save( 'draft', true );
			}
			reloadCanvas();
		} );
		document.addEventListener( 'visibilitychange', () => {
			if ( ! document.hidden ) {
				return;
			}
			// Commit the active control before the tab is suspended.
			const active =
				app.ownerDocument.activeElement === frame
					? canvas?.activeElement
					: app.ownerDocument.activeElement;
			if (
				active?.matches(
					'textarea,input:not([type=search]),[contenteditable=true]'
				)
			) {
				active.blur();
			}
			if ( dirty || siteDirty ) {
				checkpoint();
			}
		} );
		window.addEventListener( 'pagehide', () => {
			if ( dirty || siteDirty ) {
				checkpoint();
			}
		} );
		function restore( data, design, stale = false, copyId ) {
			if ( saving || designSaving ) {
				return false;
			}
			const warning = stale
				? 'WordPress changed after this copy was made. Restoring replaces the editor contents. Review before saving.'
				: 'Restore this version in the editor? It will stay unpublished until you explicitly save it.';
			if ( ! OxilayUI.confirmAction( warning ) ) {
				return false;
			}
			if ( data ) {
				paused = true;
				clearTimeout( draftTimer );
				draftTimer = null;
				clearTimeout( retryTimer );
				retryTimer = null;
				if (
					! edit( {
						op: 'replace',
						value: {
							...data,
							settings: data.settings ?? store.settings,
						},
					} )
				) {
					return false;
				}
			}
			if ( design && cfg.designEndpoint ) {
				cfg.design.values = structuredClone( design );
				siteDirty = true;
				reloadCanvas();
				openPanel( 'Site Settings' );
			}
			checkpoint()
				.then( async ( ok ) => {
					if ( ok && copyId ) {
						await recovery.remove( copyId );
						if ( panel === 'History' ) {
							sidebar();
						}
					}
				} )
				.catch( () =>
					message(
						'Recovery copy retained',
						'Remove the old copy in Versions when you are done.'
					)
				);
			notice.hidden = true;
			notify(
				data
					? 'Restored · Save draft to resume autosave'
					: 'Site changes pending'
			);
			return true;
		}
		function versionHistory() {
			const box = el( 'div', {
				class: 'oxilay-versions',
			} );
			const local = el( 'div', {} );
			const server = el( 'div', {}, 'Loading versions…' );
			const timestamp = ( time ) =>
				new Date( time ).toLocaleString( undefined, {
					dateStyle: 'medium',
					timeStyle: 'medium',
				} );
			box.append( local, el( 'h3', {}, 'Saved in WordPress' ), server );
			recovery
				.list()
				.then( ( copies ) => {
					if ( ! copies.length ) {
						return;
					}
					local.append( el( 'h3', {}, 'Browser recovery' ) );
					for ( const savedCopy of copies ) {
						const stale =
							( savedCopy.data &&
								savedCopy.revision !== model.revision ) ||
							( savedCopy.design &&
								savedCopy.designRevision !==
									cfg.design.revision );
						const remove = button( 'Delete copy', async () => {
							if (
								OxilayUI.confirmAction(
									'Permanently delete this browser copy?'
								)
							) {
								await recovery.remove( savedCopy.id );
								item.remove();
							}
						} );
						const item = el(
							'div',
							{
								class: 'oxilay-version',
							},
							el( 'strong', {}, timestamp( savedCopy.time ) ),
							el(
								'small',
								{},
								[
									savedCopy.data ? 'Document' : '',
									savedCopy.design ? 'Site settings' : '',
									stale ? 'Different revision' : '',
								]
									.filter( Boolean )
									.join( ' · ' )
							),
							el(
								'div',
								{
									class: 'oxilay-row',
								},
								button( 'Recover copy', () =>
									restore(
										savedCopy.data,
										savedCopy.design,
										stale,
										savedCopy.id
									)
								),
								remove
							)
						);
						local.append( item );
					}
				} )
				.catch( () => {
					local.textContent = 'Browser recovery unavailable.';
				} );
			api( cfg.versionsEndpoint )
				.then( ( rows ) => {
					server.replaceChildren();
					if ( ! rows.length ) {
						server.textContent =
							'Versions appear here after the first save.';
					}
					for ( const row of rows ) {
						const heading = {
							draft: 'Draft',
							published: 'Published',
							autosave: 'Autosave',
						}[ row.kind ];
						const load = button( 'Restore version', async () => {
							load.disabled = true;
							try {
								const url = new URL( cfg.versionsEndpoint );
								url.searchParams.set( 'version_id', row.id );
								const data = await api( url );
								if ( load.isConnected ) {
									restore( data );
								}
							} catch ( e ) {
								message( 'Unable to restore', e.message );
							} finally {
								load.disabled = false;
							}
						} );
						server.append(
							el(
								'div',
								{
									class: 'oxilay-version',
								},
								el( 'strong', {}, heading ),
								el( 'span', {}, row.summary ),
								el( 'span', {}, timestamp( row.time * 1000 ) ),
								el( 'small', {}, row.name ),
								load
							)
						);
					}
				} )
				.catch( ( e ) =>
					server.replaceChildren(
						e.message,
						button( 'Retry', sidebar )
					)
				);
			return box;
		}
		function historyPanel() {
			return el(
				'div',
				{},
				propertyTabs(
					[ 'Actions', 'Versions' ],
					historyTab,
					( name ) => {
						historyTab = name;
						sidebar();
					}
				),
				historyTab === 'Actions' ? actionHistory() : versionHistory()
			);
		}
		function checkRecovery() {
			recovery
				.list()
				.then( ( copies ) => {
					if ( ! copies.length || ! notice.hidden ) {
						return;
					}
					message(
						'Unsaved work found',
						'Review copies from this browser before editing.',
						[
							button( 'Review copies', () => {
								notice.hidden = true;
								versions();
							} ),
						]
					);
				} )
				.catch( () => {
					unavailable = false;
				} );
		}
		function previewState() {
			positionTools();
			const grid =
				showGrid &&
				! preview &&
				panel === 'Edit' &&
				tab === 'Layout' &&
				selected &&
				viewNode( selected );
			canvas?.body.classList.toggle(
				'oxilay-grid-guides',
				!! grid &&
					canvas.defaultView.getComputedStyle( grid ).display ===
						'grid'
			);
			root?.querySelectorAll( '[data-oxilay-preview]' ).forEach(
				( target ) => delete target.dataset.oxilayPreview
			);
			if (
				preview ||
				panel !== 'Edit' ||
				tab !== 'Style' ||
				state === 'normal' ||
				! selected
			) {
				return;
			}
			const node = viewNode( selected );
			if ( ! node ) {
				return;
			}
			const targets =
				part === 'root'
					? [ node ]
					: node.querySelectorAll(
							'[data-part="' + CSS.escape( part ) + '"]'
					  );
			for ( const target of targets ) {
				if ( target.closest( '[data-oxilay-node]' ) !== node ) {
					continue;
				}
				if (
					node.dataset.widget === 'color-mode' &&
					state === 'active' &&
					target.closest( '[aria-pressed=false]' )
				) {
					continue;
				}
				if (
					node.dataset.widget === 'mode-toggle' &&
					part === 'icon' &&
					state === 'active' &&
					! target.hasAttribute( 'data-oxilay-on' )
				) {
					continue;
				}
				target.dataset.oxilayPreview = state;
			}
		}
		function selectNode( id ) {
			for (
				let entry = store.index.get( id );
				entry?.parent;
				entry = store.index.get( entry.parent )
			) {
				const parent = store.index.get( entry.parent ).node;
				if ( parent.type === 'tabs' ) {
					const index = parent.children.indexOf( entry.node );
					const target = viewNode( parent.id )?.querySelector(
						':scope > [role=tablist] [data-tab="' + index + '"]'
					);
					if (
						target &&
						target.getAttribute( 'aria-selected' ) !== 'true'
					) {
						target.dispatchEvent(
							new canvas.defaultView.CustomEvent(
								'oxilay-select-tab',
								{ bubbles: true }
							)
						);
					}
				}
			}
			selected = store.index.has( id ) ? id : null;
			root?.querySelector( '.oxilay-selected' )?.classList.remove(
				'oxilay-selected'
			);
			if ( selected ) {
				viewNode( selected )?.classList.add( 'oxilay-selected' );
			}
		}
		function revealParents( parent ) {
			for ( let id = parent; id; id = store.index.get( id )?.parent ) {
				foldedBranches.delete( id );
			}
		}
		// Use the rendered part names from the widget catalog. Addons keep their own default wrapper.
		const widgetParts = {
			container: { root: 'Container' },
			heading: { title: 'Heading' },
			text: { body: 'Paragraphs' },
			image: { image: 'Image', caption: 'Caption' },
			button: { button: 'Button', icon: 'Button icon' },
			icon: { icon: 'Icon' },
			'icon-list': { title: 'List text', icon: 'List icons' },
			'icon-box': { icon: 'Icon', title: 'Title', body: 'Description' },
			'image-box': {
				image: 'Image',
				title: 'Title',
				body: 'Description',
			},
			divider: { line: 'Divider line', label: 'Label' },
			spacer: { root: 'Spacer' },
			video: { video: 'Video player' },
			gallery: { image: 'Gallery images', caption: 'Captions' },
			carousel: {
				image: 'Slides',
				caption: 'Captions',
				arrow: 'Arrows',
				dot: 'Pagination dots',
			},
			tabs: { title: 'Tab labels', body: 'Tab panels' },
			accordion: { title: 'Item titles', body: 'Item content' },
			testimonial: {
				body: 'Quote',
				name: 'Author',
				role: 'Job title',
				image: 'Portrait',
				icon: 'Quote icon',
				rating: 'Rating stars',
			},
			social: { icon: 'Social icons' },
			'site-logo': { image: 'Site logo' },
			'mode-toggle': {
				button: 'Switch button',
				track: 'Switch track',
				thumb: 'Sliding indicator',
				label: 'Label',
				icon: 'Sun and moon',
			},
			'color-mode': {
				option: 'Mode buttons',
				group: 'Switch layout',
				icon: 'Mode icons',
				label: 'Labels',
			},
			'site-title': { title: 'Site title' },
			navigation: {
				menu: 'Main menu',
				toggle: 'Mobile button',
				submenu: 'Submenus',
				indicator: 'Submenu arrow',
			},
			search: { input: 'Search field', button: 'Submit button' },
			'post-title': { title: 'Post title' },
			'featured-image': { image: 'Featured image' },
			'post-content': { body: 'Article text' },
			'post-meta': { meta: 'Post details' },
		};
		const itemNames = {
			gallery: 'Image',
			carousel: 'Slide',
			tabs: 'Tab',
			accordion: 'Section',
			social: 'Profile',
			'icon-list': 'List item',
		};
		const contentHints = {
			'mode-toggle':
				'Switches between light and dark. The label also names the switch for screen readers.',
			'color-mode':
				'Site default clears the visitor’s choice and follows Site Settings. Labels also name icon-only buttons.',

			'site-logo':
				'Set the logo in WordPress Site Identity. Use Style to change its display size.',
			'site-title':
				'WordPress supplies the site title from Settings → General.',
			'post-title': 'The title follows the current post.',
			'post-meta': 'The date and author follow the current post.',
			'featured-image':
				'Choose a featured image in the WordPress post editor.',
			'post-content':
				'Edit the article in WordPress. This widget displays its content.',
			tabs: 'Select a tab in the canvas, then drop widgets into its panel.',
			spacer: 'Use a spacer for a fixed gap. For spacing between all items, use the container gap.',
			video: 'Paste a YouTube, Vimeo or direct video file URL.',
			navigation:
				'Choose a WordPress menu. Use the device preview to check the mobile button.',
		};
		function inspect( id ) {
			selectNode( id );
			revealParents( store.index.get( id )?.parent );
			const type = store.index.get( id )?.node.type;
			part =
				cfg.widgets[ type ]?.parts.find(
					( key ) => widgetParts[ type ]?.[ key ]
				) || 'root';
			state = 'normal';
			tab =
				store.index.get( id )?.node.type === 'container'
					? 'Layout'
					: 'Content';
			openPanel( 'Edit' );
		}
		function tabOwner( id ) {
			const owner = store.index.get(
				store.index.get( id )?.parent
			)?.node;
			return owner?.type === 'tabs' ? owner : null;
		}
		function destination( id ) {
			const found = store.index.get( id );
			if ( found?.node.type === 'tabs' ) {
				const selectedTab = viewNode( id )?.querySelector(
					':scope > [role=tablist] [aria-selected=true]'
				);
				return (
					found.node.children[
						Number( selectedTab?.dataset.tab || 0 )
					]?.id ?? found.parent
				);
			}
			return found?.node.type === 'container'
				? found.node.id
				: found?.parent ?? null;
		}
		function newId() {
			return (
				'ox-' +
				( globalThis.crypto?.randomUUID?.() ??
					Date.now().toString( 36 ) +
						Math.random().toString( 36 ).slice( 2 ) )
			);
		}
		function make( type ) {
			const id = newId();
			const props = defaults( cfg.widgets[ type ].fields );
			if ( type === 'tabs' ) {
				if ( props.items.length === 1 ) {
					props.items.push( structuredClone( props.items[ 0 ] ) );
				}
				props.items.forEach( ( item, index ) => {
					item.title = 'Tab ' + ( index + 1 );
					item.body = '';
				} );
			}
			return {
				id,
				type,
				props,
				...( type === 'tabs'
					? { children: props.items.map( () => make( 'container' ) ) }
					: {} ),
				style: {},
				cssId: '',
				className: '',
				...( type === 'container'
					? {
							children: [],
					  }
					: {} ),
			};
		}
		function add( type, parent = destination( selected ), before = null ) {
			const block = make( type );
			if (
				! edit( {
					op: 'add',
					block,
					parent,
					before,
				} )
			) {
				return;
			}
			if ( type === 'container' && dragging?.type === 'container' ) {
				selectNode( block.id );
				searchText = '';
				openPanel( 'Elements' );
				viewNode( block.id )?.scrollIntoView( {
					block: 'nearest',
				} );
			} else {
				inspect( block.id );
			}
		}
		function elementAt( cmd, tree = root ) {
			const parent = cmd.parent ? viewNode( cmd.parent, tree ) : tree;
			const before = cmd.before && viewNode( cmd.before, tree );
			return {
				parent,
				before: before || null,
			};
		}
		// Leave small decorative boxes at their authored size. They remain targets for drops and Structure.
		function isCompactContainer( node ) {
			const size = {};
			for ( const viewport of [ 'desktop', 'tablet', 'mobile' ] ) {
				Object.assign( size, node?.style?.[ viewport ]?.root?.normal );
				if ( viewport === device ) {
					break;
				}
			}
			return [ 'width', 'height', 'max-width', 'max-height' ].some(
				( key ) =>
					/^\d+(?:\.\d+)?px$/.test( size[ key ] ) &&
					parseFloat( size[ key ] ) < 120
			);
		}
		// Keep the insertion control out of the document and out of populated flex layouts.
		function syncContainer( container ) {
			if ( container?.dataset.widget !== 'container' ) {
				return;
			}
			const hint = container.querySelector( ':scope > .oxilay-insert' );
			if (
				preview ||
				container.querySelector( ':scope > [data-oxilay-node]' ) ||
				isCompactContainer(
					store.index.get( container.dataset.oxilayNode )?.node
				)
			) {
				hint?.remove();
				return;
			}
			if ( ! hint ) {
				const plus = el(
					'button',
					{
						type: 'button',
						'aria-label': 'Add element to container',
					},
					icon( 'plus' )
				);
				container.append(
					el(
						'div',
						{
							class: 'oxilay-insert',
						},
						plus,
						el( 'span', {}, 'Drag widget here' )
					)
				);
			}
		}
		function decorate( node ) {
			const elements = node.querySelectorAll( '[data-oxilay-node]' );
			for ( const child of node === root
				? elements
				: [ node, ...elements ] ) {
				const entry = store.index.get( child.dataset.oxilayNode );
				if ( entry ) {
					canvasNodes.set( entry, child );
				}
				child.draggable = ! tabOwner( child.dataset.oxilayNode );
				child.dataset.label =
					cfg.widgets[ child.dataset.widget ]?.label || '';
				syncContainer( child );
			}
		}
		function renderShell( element, html ) {
			const tpl = element.ownerDocument.createElement( 'template' );
			tpl.innerHTML = html;
			window.Oxilay.mountStyles( tpl.content );
			const next = tpl.content.firstElementChild;
			if ( next.dataset.widget === 'tabs' ) {
				// Reuse rendered panel subtrees, including in-flight descendant edits.
				for ( const old of element.querySelectorAll(
					':scope > [role=tabpanel] > [data-oxilay-key]'
				) ) {
					const match = next.querySelector(
						':scope > [role=tabpanel] > [data-oxilay-node="' +
							CSS.escape( old.dataset.oxilayNode ) +
							'"]'
					);
					if ( match ) {
						match.replaceWith( old );
					}
				}
				const active = element.querySelector(
					':scope > [role=tablist] [aria-selected=true]'
				)?.dataset.tab;
				const panels = next.querySelectorAll(
					':scope > [role=tabpanel]'
				);
				const tabs = next.querySelectorAll(
					':scope > [role=tablist] > [role=tab]'
				);
				if (
					panels[ active ] &&
					element.dataset.initial === next.dataset.initial
				) {
					tabs.forEach( ( tabButton, i ) => {
						const chosen = String( i ) === active;
						tabButton.setAttribute(
							'aria-selected',
							String( chosen )
						);
						tabButton.tabIndex = chosen ? 0 : -1;
						panels[ i ].hidden = ! chosen;
					} );
				}
				element.replaceWith( next );
				return next;
			}
			for ( const child of [ ...element.children ].filter( ( e ) =>
				e.hasAttribute( 'data-oxilay-node' )
			) ) {
				next.append( child );
			}
			element.replaceWith( next );
			return next;
		}
		const queued = new Map(),
			fullRefresh = new Set();
		function reconcile( id, key ) {
			const node = store.index.get( id )?.node;
			if ( ! node ) {
				return;
			}
			if ( key !== 'style' ) {
				fullRefresh.add( id );
			}
			const draw = ( tree ) =>
				window.OxilayInstant.widget( viewNode( id, tree ), node, key );
			draw( root );
			if ( node.type === 'container' && key === 'style' ) {
				syncContainer( viewNode( id ) );
			}
			live.apply( draw );
			// Invalidate an older response immediately, even while the next request is debounced.
			const token = Symbol();
			frames.set( id, token );
			clearTimeout( queued.get( id ) );
			queued.set(
				id,
				setTimeout( () => {
					queued.delete( id );
					if ( frames.get( id ) === token ) {
						refresh( id, ! fullRefresh.has( id ) );
					}
				}, 140 )
			);
			previewState();
		}
		async function refresh( id, stylesOnly = false ) {
			if ( ! stylesOnly ) {
				fullRefresh.add( id );
			}
			const current = store.index.get( id )?.node;
			const element = viewNode( id );
			if ( ! current || ! element ) {
				return;
			}
			const token = Symbol();
			frames.set( id, token );
			// Request only this shell. Keep existing descendants and their pending previews.
			const block =
				current.children && current.type !== 'tabs'
					? {
							...current,
							children: [],
					  }
					: current;
			try {
				const result = await api( cfg.render, {
					blocks: [ block ],
					context,
					settings,
					...( siteDirty
						? {
								design: cfg.design.values,
						  }
						: {} ),
				} );
				if ( frames.get( id ) !== token || ! element.isConnected ) {
					return;
				}
				fullRefresh.delete( id );
				if ( stylesOnly && element.dataset.oxilayKey ) {
					const replaceStyle = ( target ) => {
						if ( ! target ) {
							return;
						}
						const template =
							target.ownerDocument.createElement( 'template' );
						template.innerHTML = result.html;
						window.Oxilay.mountStyles( template.content );
						const query = ':scope > style[data-oxilay-style]';
						const original = target.querySelector( query ),
							next =
								template.content.firstElementChild?.querySelector(
									query
								);
						if ( next ) {
							if ( original ) {
								original.replaceWith( next );
							} else {
								window.Oxilay.insertOverride( target, next );
							}
						} else {
							original?.remove();
						}
					};
					replaceStyle( element );
					live.apply( ( tree ) =>
						replaceStyle( viewNode( id, tree ) )
					);
					return;
				}
				const next = renderShell( element, result.html );
				decorate( next );
				live.apply( ( tree ) => {
					const target = viewNode( id, tree );
					if ( target ) {
						renderShell( target, result.html );
					}
				} );
				if ( id === selected ) {
					next.classList.add( 'oxilay-selected' );
					previewState();
				}
			} catch ( e ) {
				if ( frames.get( id ) === token ) {
					notify( 'Preview: ' + e.message, true );
				}
			}
		}
		function placeholder( node ) {
			const shell = canvas.createElement( 'div' );
			shell.className = 'oxilay-element';
			shell.dataset.oxilayNode = node.id;
			shell.dataset.widget = node.type;
			for ( const child of node.children ?? [] ) {
				shell.append( placeholder( child ) );
			}
			return shell;
		}
		function patch( cmd ) {
			if ( cmd.op === 'set' || cmd.op === 'panels' ) {
				if (
					cmd.op === 'set' &&
					[ 'style', 'props' ].includes( cmd.key )
				) {
					reconcile( cmd.id, cmd.key );
				} else if ( cmd.key !== 'name' ) {
					refresh( cmd.id );
				}
				return;
			}
			const current = cmd.id && viewNode( cmd.id );
			const previousParent = current?.parentElement;
			if ( cmd.op === 'remove' ) {
				current?.remove();
				live.apply( ( tree ) => viewNode( cmd.id, tree )?.remove() );
				frames.delete( cmd.id );
				fullRefresh.delete( cmd.id );
				clearTimeout( queued.get( cmd.id ) );
				queued.delete( cmd.id );
				syncContainer( previousParent );
				return;
			}
			const { parent, before } = elementAt( cmd );
			if ( cmd.op === 'move' ) {
				if ( current !== before ) {
					if ( parent.moveBefore && current?.isConnected ) {
						parent.moveBefore( current, before );
					} else {
						parent.insertBefore( current, before );
					}
				}
				live.apply( ( tree ) => {
					const target = viewNode( cmd.id, tree );
					const pos = elementAt( cmd, tree );
					if ( target && pos.parent ) {
						pos.parent.insertBefore( target, pos.before );
					}
				} );
				syncContainer( previousParent );
			} else {
				const shell = placeholder( cmd.block );
				parent.insertBefore( shell, before );
				if ( live.active ) {
					const recoveryCopy = shell.cloneNode( true );
					live.apply( ( tree ) => {
						const pos = elementAt( cmd, tree );
						pos.parent?.insertBefore(
							tree.ownerDocument.importNode( recoveryCopy, true ),
							pos.before
						);
					} );
				}
				decorate( shell );
				for ( const node of [
					shell,
					...shell.querySelectorAll( '[data-oxilay-node]' ),
				] ) {
					refresh( node.dataset.oxilayNode );
				}
			}
			syncContainer( parent );
		}
		let pageTimer;
		function deferCanvas() {
			clearTimeout( pageTimer );
			pageTimer = setTimeout( reloadCanvas, 220 );
		}
		function after( cmd, rebuildInspector = false ) {
			try {
				Oxilay.hooks.doAction(
					'oxilay.documentChanged',
					structuredClone( cmd ),
					cfg.id
				);
			} catch ( error ) {
				message(
					'An addon could not process this edit',
					error.message
				);
			}
			if ( cmd.op === 'replace' || cmd.op === 'rules' ) {
				settings = store.settings;
				changed();
				if ( cmd.op === 'replace' ) {
					selectNode( null );
					frames.clear();
					panel = 'History';
					reloadCanvas();
				}
				updateToolbar();
				sidebar();
				return;
			}
			if ( cmd.op === 'page' ) {
				changed();
				const title = toolbar.querySelector( '.oxilay-doc-title' );
				title.textContent = settings.title || 'Untitled';
				title.parentElement.setAttribute(
					'aria-label',
					title.textContent + ' · Page actions'
				);
				toolbar.querySelector( '[data-history=undo]' ).disabled =
					! store.undoStack.length;
				toolbar.querySelector( '[data-history=redo]' ).disabled =
					! store.redoStack.length;
				if (
					canvas &&
					[
						'title',
						'appearance',
						'background',
						'spacing',
						'excerpt',
					].includes( cmd.key )
				) {
					window.OxilayInstant.page(
						canvas,
						settings,
						model.location
					);
					live.apply( ( tree ) =>
						window.OxilayInstant.page(
							tree.ownerDocument,
							settings,
							model.location
						)
					);
					deferCanvas();
				} else {
					reloadCanvas();
				}
				if ( rebuildInspector ) {
					sidebar();
				}
				return;
			}
			if ( cmd.op === 'move' || cmd.op === 'add' ) {
				revealParents( cmd.parent );
			}
			// The document is already updated even if patching the iframe fails.
			changed();
			try {
				patch( cmd );
				if (
					cmd.op !== 'move' ||
					! viewNode( selected )?.classList.contains(
						'oxilay-selected'
					)
				) {
					selectNode( selected );
				}
			} catch {
				frames.clear();
				reloadCanvas();
				message(
					'Rebuilding preview',
					'The layout changed unexpectedly. Your edit is still in the document.'
				);
			}
			toolbar.querySelector( '[data-history=undo]' ).disabled =
				! store.undoStack.length;
			toolbar.querySelector( '[data-history=redo]' ).disabled =
				! store.redoStack.length;
			if ( panel === 'Structure' && cmd.op === 'move' ) {
				const row = treeRows.get( cmd.id );
				const branch = row?.parentElement;
				if ( treeWindow ) {
					if (
						branch &&
						( branch.dataset.parent || null ) === cmd.parent &&
						row.getAttribute( 'aria-pressed' ) ===
							String( selected === cmd.id )
					) {
						treeWindow.reorder( cmd );
					} else {
						sidebar();
					}
					treeWindow?.reveal( cmd.id );
					return;
				}
				const tree = branch?.parentElement;
				// Sibling moves keep all row handlers, folded branches and keyboard focus.
				if (
					tree &&
					! branch.closest( '[hidden]' ) &&
					( tree.dataset.parent || null ) === cmd.parent &&
					row.getAttribute( 'aria-pressed' ) ===
						String( selected === cmd.id )
				) {
					const before = cmd.before && treeRows.get( cmd.before );
					const focused = branch.contains(
						app.ownerDocument.activeElement
					)
						? app.ownerDocument.activeElement
						: null;
					if ( tree.moveBefore ) {
						tree.moveBefore(
							branch,
							before?.parentElement || null
						);
					} else {
						tree.insertBefore(
							branch,
							before?.parentElement || null
						);
					}
					focused?.focus( {
						preventScroll: true,
					} );
					previewState();
					return;
				}
			}
			if ( cmd.op !== 'set' || rebuildInspector || panel === 'History' ) {
				sidebar();
			}
		}
		// Coalesce a typing or drag gesture into one undo step, including its final change event.
		let gesture, previousGesture;
		const trackInput = ( e ) => {
			if (
				e.type.startsWith( 'pointer' ) &&
				! e.target.closest?.( '.oxilay-popover' )
			) {
				return;
			}
			gesture = e.target;
			setTimeout( () => {
				if ( gesture === e.target ) {
					gesture = null;
				}
			}, 0 );
		};
		for ( const event of [
			'input',
			'change',
			'pointermove',
			'pointerdown',
			'pointerup',
		] ) {
			document.addEventListener( event, trackInput, true );
		}
		document.addEventListener(
			'focusout',
			() => {
				previousGesture = null;
			},
			true
		);
		function edit( cmd, rebuildInspector = false ) {
			if ( ! root && cmd.op !== 'page' ) {
				notify(
					'Open a page layout containing editable content first.',
					true
				);
				return false;
			}
			try {
				const field =
					gesture instanceof Element &&
					( cmd.op === 'page' || cmd.op === 'set' ) &&
					! gesture.matches( 'select,input[type=checkbox]' )
						? gesture
						: null;
				const value =
					cmd.op === 'page'
						? settings[ cmd.key ]
						: store.index.get( cmd.id )?.node[ cmd.key ];
				if (
					( cmd.op === 'page' || cmd.op === 'set' ) &&
					JSON.stringify( value ) === JSON.stringify( cmd.value )
				) {
					return true;
				}
				const merge =
					field &&
					field === previousGesture &&
					! store.redoStack.length;
				previousGesture = field;
				after( store.edit( cmd, merge ), rebuildInspector );
				return true;
			} catch ( e ) {
				notify( e.message, true );
				return false;
			}
		}
		function history( redo ) {
			previousGesture = null;
			try {
				const cmd = store.history( redo );
				if ( cmd ) {
					after( cmd, true );
				}
			} catch ( e ) {
				notify( e.message, true );
			}
		}
		function move( id, how ) {
			const found = store.index.get( id );
			if ( ! found ) {
				return;
			}
			const list = store.list( found.parent ),
				i = list.indexOf( found.node );
			let parent = found.parent,
				before = null;
			if ( how === 'up' ) {
				if ( i === 0 ) {
					return;
				}
				before = list[ i - 1 ].id;
			}
			if ( how === 'down' ) {
				if ( i === list.length - 1 ) {
					return;
				}
				before = list[ i + 2 ]?.id ?? null;
			}
			if ( how === 'in' ) {
				if ( list[ i - 1 ]?.type !== 'container' ) {
					return;
				}
				parent = list[ i - 1 ].id;
			}
			if ( how === 'out' ) {
				if ( ! parent ) {
					return;
				}
				const ancestor = store.index.get( parent );
				const siblings = store.list( ancestor.parent );
				before =
					siblings[ siblings.indexOf( ancestor.node ) + 1 ]?.id ??
					null;
				parent = ancestor.parent;
			}
			edit( {
				op: 'move',
				id,
				parent,
				before,
			} );
		}
		function layoutValues( node, includeCurrent = true ) {
			const devices = [ 'desktop', 'tablet', 'mobile' ];
			const sizes = devices.slice(
				0,
				devices.indexOf( device ) + Number( includeCurrent )
			);
			return Object.assign(
				{},
				...sizes.map( ( size ) => node.style?.[ size ]?.root?.normal )
			);
		}
		function widgetLabel( node ) {
			const owner = store.index.get(
				store.index.get( node.id )?.parent
			)?.node;
			if ( owner?.type === 'tabs' ) {
				return (
					'Panel · ' +
					( owner.props.items[ owner.children.indexOf( node ) ]
						?.title || 'Tab' )
				);
			}
			if ( node.name ) {
				return node.name;
			}
			if (
				node.type === 'container' &&
				layoutValues( node ).display === 'grid'
			) {
				return 'Grid Container';
			}
			return cfg.widgets[ node.type ]?.label || node.type;
		}
		// Keep native buttons and their handlers, but only mount visible rows
		// plus overscan. The document tree, not the DOM, owns the full order.
		function windowedStructure( scroll ) {
			const height = 38;
			const overscan = 10;
			const list = el( 'div', {
				class: 'oxilay-tree oxilay-windowed',
				role: 'list',
				'aria-label': 'Structure',
			} );
			const mounted = new Map();
			const order = [];
			const indices = new Map();
			let treeTop = 0;
			let scrollY = 0;
			let viewport = 0;
			let start = -1;
			let end = -1;
			function flatten( nodes, depth ) {
				for ( const node of nodes ) {
					indices.set( node.id, order.length );
					order.push( { node, depth } );
					if (
						node.children?.length &&
						! foldedBranches.has( node.id )
					) {
						flatten( node.children, depth + 1 );
					}
				}
			}
			function render( force = false ) {
				const offset = scrollY - treeTop;
				const first = Math.max(
					0,
					Math.floor( offset / height ) - overscan
				);
				const last = Math.min(
					order.length,
					Math.ceil( ( offset + viewport ) / height ) + overscan
				);
				if ( ! force && first === start && last === end ) {
					return;
				}
				start = first;
				end = last;
				const active = list.ownerDocument.activeElement;
				const visible = [];
				for ( let i = first; i < last; i++ ) {
					visible.push( i );
				}
				// Removing a focused input commits its edit. Keep that row and
				// the drag source alive even when scrolled beyond the overscan.
				for ( const [ id, branch ] of mounted ) {
					const index = indices.get( id );
					if ( index >= first && index < last ) {
						continue;
					}
					if (
						index !== undefined &&
						( branch.contains( active ) || dragging?.id === id )
					) {
						visible.push( index );
						continue;
					}
					branch.remove();
					mounted.delete( id );
					treeRows.delete( id );
				}
				visible.sort( ( a, b ) => a - b );
				let previous = null;
				for ( const index of visible ) {
					const { node, depth } = order[ index ];
					let branch = mounted.get( node.id );
					if ( ! branch ) {
						branch = structureBranch( node, depth, true );
						mounted.set( node.id, branch );
						branch.setAttribute( 'role', 'listitem' );
					}
					if (
						branch.getAttribute( 'aria-setsize' ) !==
						String( order.length )
					) {
						branch.setAttribute(
							'aria-setsize',
							String( order.length )
						);
					}
					if (
						branch.getAttribute( 'aria-posinset' ) !==
						String( index + 1 )
					) {
						branch.setAttribute(
							'aria-posinset',
							String( index + 1 )
						);
						branch.style.top = index * height + 'px';
					}
					const next = previous
						? previous.nextElementSibling
						: list.firstElementChild;
					if ( next !== branch ) {
						if ( branch.isConnected && list.moveBefore ) {
							list.moveBefore( branch, next );
						} else {
							const hadFocus = branch.contains( active );
							list.insertBefore( branch, next );
							if ( hadFocus ) {
								active.focus( { preventScroll: true } );
							}
						}
					}
					previous = branch;
				}
			}
			// Sibling sorts keep the same flattened order outside the moved range.
			function reorder( cmd ) {
				const from = indices.get( cmd.id );
				let to = indices.get( cmd.before );
				if (
					from === undefined ||
					( cmd.before && to === undefined )
				) {
					refreshRows();
					return;
				}
				const depth = order[ from ].depth;
				let stop = from + 1;
				while ( stop < order.length && order[ stop ].depth > depth ) {
					stop++;
				}
				if ( ! cmd.before ) {
					to = order.length;
					if ( cmd.parent ) {
						to = stop;
						while (
							to < order.length &&
							order[ to ].depth >= depth
						) {
							to++;
						}
					}
				}
				if ( from === to || stop === to ) {
					return;
				}
				const startAt = Math.min( from, to );
				const endAt = Math.max( stop, to );
				const moved = order.slice( from, stop );
				const rest =
					from < to
						? order.slice( stop, to )
						: order.slice( to, from );
				const range =
					from < to ? rest.concat( moved ) : moved.concat( rest );
				for ( let i = startAt; i < endAt; i++ ) {
					const item = range[ i - startAt ];
					order[ i ] = item;
					indices.set( item.node.id, i );
				}
				render( true );
			}
			function refreshRows() {
				indices.clear();
				order.length = 0;
				flatten( store.blocks, 0 );
				list.style.height = order.length * height + 'px';
				render( true );
			}
			function measure() {
				if ( ! list.isConnected ) {
					return;
				}
				scrollY = scroll.scrollTop;
				treeTop =
					list.getBoundingClientRect().top -
					scroll.getBoundingClientRect().top +
					scrollY;
				viewport = scroll.clientHeight;
				render( true );
			}
			function reveal( id ) {
				const index = indices.get( id );
				if ( index === undefined ) {
					return;
				}
				const y = treeTop + index * height;
				if ( y < scrollY ) {
					scroll.scrollTop = y;
				} else if ( y + height > scrollY + viewport ) {
					scroll.scrollTop = y + height - viewport;
				} else {
					return;
				}
				scrollY = scroll.scrollTop;
				render();
			}
			list.onkeydown = ( event ) => {
				if (
					event.altKey ||
					event.ctrlKey ||
					event.metaKey ||
					event.shiftKey ||
					event.target.matches( 'input' )
				) {
					return;
				}
				const row = event.target
					.closest( '.oxilay-branch' )
					?.querySelector( '[data-node]' );
				if ( ! row ) {
					return;
				}
				const index = indices.get( row.dataset.node );
				const page = Math.max( 1, Math.floor( viewport / height ) - 1 );
				const destinations = {
					ArrowUp: index - 1,
					ArrowDown: index + 1,
					Home: 0,
					End: order.length - 1,
					PageUp: index - page,
					PageDown: index + page,
				};
				if ( ! Object.hasOwn( destinations, event.key ) ) {
					return;
				}
				event.preventDefault();
				const target =
					order[
						Math.max(
							0,
							Math.min(
								order.length - 1,
								destinations[ event.key ]
							)
						)
					].node;
				reveal( target.id );
				treeRows.get( target.id )?.focus( { preventScroll: true } );
			};
			const resize = new ResizeObserver( measure );
			scroll.onscroll = () => {
				scrollY = scroll.scrollTop;
				render();
			};
			refreshRows();
			return {
				list,
				refresh: refreshRows,
				reorder,
				reveal,
				start() {
					measure();
					resize.observe( scroll );
				},
				destroy() {
					resize.disconnect();
					scroll.onscroll = null;
				},
			};
		}

		function structureBranch( node, depth, flat = false ) {
			const row = button(
				el(
					'span',
					{
						class: 'oxilay-tree-label',
					},
					widgetLabel( node )
				),
				() => {
					if ( selected === node.id ) {
						return;
					}
					treeRows
						.get( selected )
						?.setAttribute( 'aria-pressed', 'false' );
					selectNode( node.id );
					row.setAttribute( 'aria-pressed', 'true' );
					treeActions.hidden = !! tabOwner( node.id );
					row.focus( { preventScroll: true } );
				},
				{
					class: 'oxilay-tree-node',
					draggable: String( ! tabOwner( node.id ) ),
					'data-node': node.id,
					'aria-pressed': selected === node.id,
					title: widgetLabel( node ),
				}
			);
			treeRows.set( node.id, row );
			row.oncontextmenu = ( event ) => showContext( event, node );
			row.ondblclick = () => inspect( node.id );
			row.prepend( icon( cfg.widgets[ node.type ]?.icon || 'cube' ) );
			row.append(
				el( 'span', {
					class: 'oxilay-grip',
					'aria-hidden': 'true',
				} )
			);
			const branch = el(
				'div',
				{
					class: 'oxilay-branch',
				},
				row
			);
			branch.style.setProperty(
				'--tree-indent',
				Math.min( depth, 10 ) * 14 + 'px'
			);
			if ( node.children?.length ) {
				const children = flat
					? null
					: structure( node.children, depth + 1 );
				if ( children ) {
					children.dataset.parent = node.id;
					children.id = 'oxilay-children-' + node.id;
				}
				const toggle = button(
					icon( 'down' ),
					() => setExpanded( foldedBranches.has( node.id ), true ),
					{
						class: 'oxilay-tree-toggle',
						'aria-controls': children?.id,
					}
				);
				function setExpanded( expanded, update = false ) {
					if ( expanded ) {
						foldedBranches.delete( node.id );
					} else {
						foldedBranches.add( node.id );
					}
					if ( children ) {
						children.hidden = ! expanded;
					} else if ( update ) {
						treeWindow.refresh();
					}
					toggle.setAttribute( 'aria-expanded', String( expanded ) );
					toggle.title =
						( expanded ? 'Collapse ' : 'Expand ' ) +
						widgetLabel( node );
					toggle.setAttribute( 'aria-label', toggle.title );
				}
				function onArrow( e ) {
					if ( e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ) {
						return;
					}
					if ( e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' ) {
						return;
					}
					e.preventDefault();
					setExpanded( e.key === 'ArrowRight', true );
				}
				toggle.onkeydown = row.onkeydown = onArrow;
				setExpanded( ! foldedBranches.has( node.id ) );
				branch.prepend( toggle );
				if ( children ) {
					branch.append( children );
				}
			}

			if ( flat ) {
				branch.dataset.parent = store.index.get( node.id ).parent || '';
			}
			return branch;
		}
		function structure( nodes, depth = 0 ) {
			const list = el( 'div', { class: 'oxilay-tree' } );
			for ( const node of nodes ) {
				list.append( structureBranch( node, depth ) );
			}
			return list;
		}
		function setProp( node, key, val, rebuild = false ) {
			const propChanges = { [ key ]: val };
			if (
				key === 'items' &&
				[ 'tabs', 'accordion' ].includes( node.type )
			) {
				const previous = node.props.items;
				const indexes = val.map( ( item ) => previous.indexOf( item ) );
				const reordered =
					val.length !== previous.length ||
					indexes.some( ( old, i ) => old !== -1 && old !== i );
				if (
					reordered &&
					node.type === 'accordion' &&
					Number( node.props.initial ) > 0
				) {
					// Keep the selected section on sort. Removing it closes the accordion.
					propChanges.initial =
						indexes.indexOf( Number( node.props.initial ) - 1 ) + 1;
				}
				if ( reordered && node.type === 'tabs' ) {
					if ( ! val.length ) {
						notify( 'Keep at least one tab.', true );
						return;
					}
					const removed = node.children.find(
						( child, i ) =>
							! indexes.includes( i ) && child.children.length
					);
					if (
						removed &&
						! OxilayUI.confirmAction(
							'Remove this tab and its widgets? You can undo this change.'
						)
					) {
						return;
					}
					const children = indexes.map( ( old, i ) => {
						if ( old >= 0 ) {
							return node.children[ old ];
						}
						if (
							i > 0 &&
							i < previous.length + 1 &&
							val[ i ].oxCopyTab !== undefined
						) {
							const source = node.children[ val[ i ].oxCopyTab ];
							delete val[ i ].oxCopyTab;
							return cloneElement( source );
						}
						val[ i ].body = '';
						return make( 'container' );
					} );
					const active = indexes.indexOf(
						Number( node.props.initial ) - 1
					);
					edit(
						{
							op: 'panels',
							id: node.id,
							props: {
								...node.props,
								items: val,
								initial: Math.max( 0, active ) + 1,
							},
							children,
						},
						true
					);
					return;
				}
			}
			const fields = cfg.widgets[ node.type ].fields;
			const controlsVisibility = Object.values( fields ).some( ( f ) =>
				Object.keys( f.condition || {} ).some(
					( k ) => k.replace( /!$/, '' ) === key
				)
			);
			const redraw =
				rebuild ||
				controlsVisibility ||
				[ 'image', 'gallery' ].includes( fields[ key ].kind ) ||
				( fields[ key ].kind === 'items' &&
					! gesture?.closest?.(
						'.oxilay-item input[type=text],.oxilay-item textarea'
					) );
			const open =
				redraw &&
				side
					.querySelector( '[data-field-group] [aria-expanded=true]' )
					?.closest( '[data-field-group]' )?.dataset.fieldGroup;
			edit(
				{
					op: 'set',
					id: node.id,
					key: 'props',
					value: {
						...node.props,
						...propChanges,
					},
				},
				redraw
			);
			if ( open ) {
				side.querySelector(
					'[data-field-group="' +
						CSS.escape( open ) +
						'"] .oxilay-edit-effect'
				)?.click();
			}
		}
		function widgetControls( box, def, node ) {
			let count = 0;
			for ( const [ sectionId, section ] of Object.entries(
				def.sections
			) ) {
				const sectionTab =
					node.type === 'container' && section.tab === 'Content'
						? 'Layout'
						: section.tab;
				if ( sectionTab !== tab ) {
					continue;
				}
				const rows = [];
				const options = [];
				const grouped = new Map();
				for ( const [ key, field ] of Object.entries( def.fields ) ) {
					if (
						field.section !== sectionId ||
						field.device ||
						! OxilayUI.visible( field, node.props )
					) {
						continue;
					}
					const override = field.responsive && device !== 'desktop';
					const actual = override ? key + '_' + device : key;
					let value = node.props[ actual ];
					if ( override && value === '' ) {
						const tablet = node.props[ key + '_tablet' ];
						value =
							device === 'mobile' && tablet !== ''
								? tablet
								: node.props[ key ];
					}
					if (
						key === 'initial' &&
						[ 'tabs', 'accordion' ].includes( node.type )
					) {
						const accordion = node.type === 'accordion';
						const items = node.props.items;
						const choicesByIndex = accordion
							? { 0: 'All closed' }
							: {};
						items.forEach( ( item, i ) => {
							choicesByIndex[ i + 1 ] =
								i +
								1 +
								' · ' +
								( item.title || itemNames[ node.type ] );
						} );
						const selectedIndex = choicesByIndex[ value ]
							? value
							: Number( ! accordion );
						const promptLabel = accordion
							? 'Initially open'
							: 'Default active tab';
						options.push(
							fieldRow(
								promptLabel,
								select(
									choicesByIndex,
									selectedIndex,
									( v ) => setProp( node, key, Number( v ) ),
									{ 'aria-label': promptLabel }
								)
							)
						);
						continue;
					}
					if ( node.type === 'accordion' && key === 'exclusive' ) {
						options.push(
							fieldRow(
								'Open mode',
								select(
									{
										single: 'Single open',
										multiple: 'Multiple open',
									},
									value ? 'single' : 'multiple',
									( choice ) =>
										setProp(
											node,
											key,
											choice === 'single'
										),
									{ 'aria-label': 'Open mode' }
								)
							)
						);
						continue;
					}
					const name =
						field.label ||
						( widgetParts[ node.type ] &&
							{
								url:
									node.type === 'video'
										? 'Video URL'
										: 'Link URL',
								level: 'Heading level',
								height:
									node.type === 'spacer'
										? 'Gap height (px)'
										: '',
								items: itemNames[ node.type ]
									? itemNames[ node.type ] + 's'
									: '',
								body:
									node.type === 'testimonial'
										? 'Quote'
										: 'Description',
							}[ key ] ) ||
						label( key );
					const apply = ( v ) => {
						setProp( node, actual, v );
						if (
							field.kind === 'items' &&
							[ 'tabs', 'accordion' ].includes( node.type )
						) {
							const control = box.querySelector(
								'[aria-label="Initially open"],[aria-label="Default active tab"]'
							);
							for ( const [ i, item ] of v.entries() ) {
								const option = control?.querySelector(
									'[value="' + ( i + 1 ) + '"]'
								);
								if ( option ) {
									option.textContent =
										i +
										1 +
										' · ' +
										( item.title ||
											itemNames[ node.type ] );
								}
							}
						}
					};
					const row =
						field.group &&
						field.property &&
						[ 'css-value', 'select', 'color' ].includes(
							field.kind
						)
							? OxilayDesign.field(
									field.property,
									value,
									apply,
									name
							  )
							: fieldRow(
									name,
									contentField(
										actual,
										field.kind === 'items'
											? {
													...field,
													itemName:
														itemNames[ node.type ],
													isTabs:
														node.type === 'tabs',
													repeaterKey:
														node.id + '/' + actual,
											  }
											: {
													...field,
													label: name,
													live: ! Object.values(
														def.fields
													).some( ( f ) =>
														Object.keys(
															f.condition || {}
														).some(
															( k ) =>
																k.replace(
																	/!$/,
																	''
																) === key
														)
													),
											  },
										value,
										apply,
										cfg
									)
							  );
					if ( field.responsive ) {
						row.append( el( 'small', {}, label( device ) ) );
						if ( override ) {
							row.append(
								button( 'Reset to inherited', () =>
									setProp( node, actual, '', true )
								)
							);
						}
					}
					if ( field.group ) {
						if ( ! grouped.has( field.group ) ) {
							const group = groupControl(
								field.groupLabel,
								[],
								field.groupType || field.group
							);
							group.row.dataset.fieldGroup = field.group;
							if (
								field.groupType === 'image-size' ||
								field.group === 'image-size'
							) {
								group.body.append(
									el(
										'p',
										{},
										'Select a WordPress image source. Custom dimensions limit the source size and preserve its proportions. Set the display size in Style.'
									)
								);
							}
							grouped.set( field.group, group.body );
							rows.push( group.row );
						}
						grouped.get( field.group ).append( row );
					} else if (
						tab === 'Content' &&
						[
							'initial',
							'exclusive',
							'placement',
							'trigger',
							'transition',
							'collapse',
							'hoverEffect',
							'layout',
							'ratio',
							'lightbox',
							'autoplay',
							'muted',
							'loop',
						].includes( key )
					) {
						options.push( row );
					} else {
						rows.push( row );
					}
				}
				if ( ! rows.length && options.length ) {
					rows.push( ...options.splice( 0 ) );
				}
				if ( ! rows.length ) {
					continue;
				}
				const sectionName =
					section.label === 'Content' ? def.label : section.label;
				box.append(
					OxilayDesign.section(
						sectionName,
						rows,
						true,
						node.type + '-' + tab
					)
				);
				if ( options.length ) {
					box.append(
						OxilayDesign.section(
							{
								accordion: 'Opening behavior',
								tabs: 'Tab layout & selection',
								navigation: 'Mobile & submenu behavior',
								gallery: 'Image layout & lightbox',
								carousel: 'Slide proportions',
								'icon-list': 'List direction',
								'icon-box': 'Icon placement & hover',
								'image-box': 'Image placement & hover',
							}[ node.type ] ||
								( options.length === 1 && def.fields.hoverEffect
									? 'Hover animation'
									: 'Behavior & layout' ),
							options,
							true,
							node.type + '-' + tab
						)
					);
				}
				count += rows.length;
			}
			return count;
		}
		const { section, field, choices, spacing, groupControl } = OxilayDesign;
		function deviceBar() {
			const bar = el( 'div', {
				class: 'oxilay-device-bar',
			} );
			for ( const name of [ 'desktop', 'tablet', 'mobile' ] ) {
				bar.append(
					tool(
						'Edit ' + name,
						name,
						() => {
							device = name;
							fit();
							updateToolbar();
							sidebar();
						},
						{
							'aria-pressed': device === name,
						}
					)
				);
			}
			return bar;
		}
		function styleGroups( box, node, def ) {
			if (
				tab === 'Style' &&
				[ 'mode-toggle', 'color-mode' ].includes( node.type )
			) {
				const hiddenParts =
					node.type === 'mode-toggle'
						? {
								track: node.props.appearance === 'Single icon',
								thumb: node.props.appearance === 'Single icon',
								icon: node.props.appearance === 'Plain switch',
								label: ! node.props.showLabel,
						  }
						: {
								icon: node.props.appearance === 'Text only',
								label: node.props.appearance === 'Icons only',
						  };

				def = {
					...def,
					parts: def.parts.filter( ( key ) => ! hiddenParts[ key ] ),
				};
				if ( hiddenParts[ part ] ) {
					part = def.parts[ 0 ];
					state = 'normal';
				}
			}
			const target = tab === 'Style' ? part : 'root';
			const mode = tab === 'Style' ? state : 'normal';
			const syncLinks = [];
			const commit = ( style, redraw ) => {
				edit(
					{
						op: 'set',
						id: node.id,
						key: 'style',
						value: style,
					},
					redraw
				);
				if ( ! redraw ) {
					syncLinks.forEach( ( sync ) => sync() );
				}
			};
			const presets = OxilayPresets.binding(
				node,
				target,
				mode,
				device,
				commit,
				( group ) => {
					openPanel( 'Site Settings' );
					const type =
						group === 'typography'
							? 'Global Typography'
							: 'Global Styles';
					const definition = side.querySelector(
						'[data-group="' + type + '"]'
					);
					if ( ! definition ) {
						return;
					}
					definition.open = true;
					const choice = definition.querySelector(
						'[aria-label="Style group"]'
					);
					if ( choice ) {
						choice.value = group;
					}
					definition.scrollIntoView( {
						block: 'start',
					} );
				}
			);
			const current = presets.effective( device );
			function change( updates, size = device ) {
				presets.write( {
					updates,
					size,
				} );
			}
			function control( key, caption ) {
				const fallback = tab === 'Layout' ? inherited[ key ] : '';
				const ui = field(
					key,
					current[ key ],
					( v ) =>
						change( {
							[ key ]: v,
						} ),
					typeof caption === 'string' ? caption : undefined,
					true,
					fallback
				);
				const updateMarker = () => {
					const source = [ 'desktop', 'tablet', 'mobile' ];
					const active = source
						.slice( 0, source.indexOf( device ) + 1 )
						.reverse()
						.find( ( size ) =>
							Object.hasOwn(
								node.style?.[ size ]?.[ target ]?.[ mode ] ||
									{},
								key
							)
						);
					const captionNode = ui.querySelector( '.oxilay-caption' );
					if ( captionNode ) {
						captionNode.dataset.override =
							active === device ? 'set' : active || '';
						captionNode.title = active
							? ( active === device
									? 'Set on '
									: 'Inherited from ' ) + active
							: '';
					}
				};
				updateMarker();
				syncLinks.push( updateMarker );
				const single = {
					'text-shadow': 'text-shadow',
					'box-shadow': 'box-shadow',
					filter: 'css-filter',
					transform: 'transform',
				}[ key ];
				if ( single ) {
					syncLinks.push( presets.attach( ui, single ) );
				}
				return ui;
			}
			function popupGroup( name, keys, controls = keys.map( control ) ) {
				const id = name.toLowerCase().replaceAll( ' ', '-' );
				const popup = groupControl(
					name,
					controls,
					id,
					() => {
						if ( presets.reference( id ) ) {
							return presets.write( {
								group: id,
							} );
						}
						change(
							Object.fromEntries(
								keys.map( ( key ) => [ key, '' ] )
							)
						);
						sidebar();
					},
					() =>
						presets.reference( id )
							? [ id ]
							: keys.filter( ( key ) =>
									Object.hasOwn(
										node.style?.[ device ]?.[ target ]?.[
											mode
										] || {},
										key
									)
							  )
				);
				syncLinks.push( presets.attach( popup.row, id ) );
				return popup;
			}
			const group = (
				name,
				keys,
				open = true,
				id = name.toLowerCase().replaceAll( ' ', '-' )
			) => {
				const groupName = section(
					name,
					keys
						.filter(
							( key ) =>
								! [
									'display',
									'content-mode',
									'custom-width',
									'boxed-width',
								].includes( key )
						)
						.map( control ),
					open,
					node.type + '-' + tab + '-' + target
				);
				groupName.dataset.controlGroup = id;
				const reset = tool(
					'Reset ' + name + ' group',
					'undo',
					() => {
						change(
							Object.fromEntries(
								keys.map( ( key ) => [ key, '' ] )
							)
						);
						sidebar();
					},
					{
						class: 'oxilay-reset',
					}
				);
				const summary = groupName.querySelector( 'summary' );
				const brief = el( 'small', {
					class: 'oxilay-group-value',
				} );
				summary.append( brief, reset );
				function sync() {
					const values =
						node.style?.[ device ]?.[ target ]?.[ mode ] || {};
					const edited = keys.filter( ( key ) =>
						Object.hasOwn( values, key )
					);
					reset.hidden = ! edited.length;
					brief.textContent = edited.length
						? edited.length + ' set'
						: '';
					brief.title = edited.map( label ).join( ', ' );
				}
				reset.addEventListener( 'click', ( e ) => e.preventDefault() );
				groupName.addEventListener( 'oxilay-pick', sync );
				groupName.addEventListener( 'change', sync );
				groupName.addEventListener( 'click', sync );
				sync();
				return groupName;
			};
			const shared = cfg.groups;
			// Preserve Gallery's original Content settings as defaults for responsive tracks.
			const gallery = node.type === 'gallery';
			const inherited = gallery
				? {
						'grid-template-columns': Number( node.props.columns )
							? 'repeat(' + node.props.columns + ',minmax(0,1fr))'
							: '',
						'column-gap': node.props.gap + 'px',
						'row-gap': node.props.gap + 'px',
				  }
				: {
						'grid-template-columns': 'repeat(3,minmax(0,1fr))',
				  };
			if ( device !== 'desktop' ) {
				Object.assign( inherited, layoutValues( node, false ) );
			}
			const parentDisplay = inherited.display || 'flex';
			const display = current.display || parentDisplay;
			if ( tab === 'Style' ) {
				const type = node.type;
				const profile = widgetParts[ type ];
				const toggle = type === 'mode-toggle';
				const segmented = type === 'color-mode';
				const palette = toggle || segmented;
				const names = Object.fromEntries(
					def.parts.map( ( key ) => [
						key,
						profile?.[ key ] || label( key ),
					] )
				);
				names.root = profile?.root || 'Whole widget';
				const scope = type + '-Style-' + part;
				const partSection = ( title, rows, open = true ) =>
					section( title, rows, open, scope );
				const saved = ( key ) =>
					Object.values( node.style || {} ).some(
						( styles ) =>
							Object.keys( styles[ part ]?.[ key ] || {} ).length
					);
				const options = el( 'div', { class: 'oxilay-style-target' } );
				if ( def.parts.length ) {
					options.append(
						fieldRow(
							'Style part',
							select(
								names,
								part,
								( next ) => {
									part = next;
									state = 'normal';
									sidebar();
									side.querySelector(
										'.oxilay-style-target select'
									)?.focus( { preventScroll: true } );
								},
								{ 'aria-label': 'Style part' }
							)
						)
					);
				}
				const modes = { normal: 'Normal' };
				if ( type !== 'spacer' || saved( 'hover' ) ) {
					modes.hover = 'Hover';
				}
				if (
					! profile ||
					( palette &&
						[ 'icon', 'label', 'track', 'thumb' ].includes(
							part
						) ) ||
					saved( 'active' ) ||
					[
						'button',
						'toggle',
						'indicator',
						'option',
						'dot',
						'arrow',
					].includes( part ) ||
					( type === 'tabs' && part === 'title' ) ||
					( type === 'accordion' && part !== 'root' ) ||
					( part === 'icon' &&
						( type === 'social' || node.props.url ) )
				) {
					modes.active = 'Active';
				}
				if ( Object.keys( modes ).length > 1 ) {
					options.append(
						choices(
							modes,
							state,
							( next ) => {
								state = next;
								sidebar();
								side.querySelector(
									'.oxilay-style-target [aria-pressed=true]'
								)?.focus( { preventScroll: true } );
							},
							'State'
						)
					);
				}
				if ( options.childElementCount ) {
					box.append( options );
				}
				const media = [ 'image', 'video' ].includes( part );
				const graphic = [
					'icon',
					'indicator',
					'rating',
					'arrow',
				].includes( part );
				const wrapper = part === 'root' && !! profile;
				const text =
					! wrapper &&
					! media &&
					! graphic &&
					! [ 'line', 'track', 'thumb', 'group', 'dot' ].includes(
						part
					);
				const primary = [];
				const extra = [];
				const props = node.props;
				const missing = {
					icon:
						[
							'button',
							'testimonial',
							'icon-box',
							'icon',
						].includes( type ) &&
						! props.icon &&
						'Choose an icon in Content to preview these styles.',
					rating:
						props.rating === 'Off' &&
						'Choose a rating in Content to display the stars.',
					caption:
						! (
							props.caption ||
							props.items?.some?.( ( item ) => item.caption )
						) &&
						'Add a caption in Content to preview these styles.',
					label:
						type === 'divider' &&
						! props.label &&
						'Add a label in Content to display it between the lines.',
					toggle:
						type === 'navigation' &&
						( ! props.collapse
							? 'Enable the mobile menu button in Content.'
							: device === 'desktop' &&
							  'Switch to Mobile to preview this button.' ),
					image:
						[ 'image', 'testimonial', 'image-box' ].includes(
							type
						) &&
						! props.image &&
						'Choose an image in Content to preview its size.',
					video:
						! props.url &&
						'Add a video URL in Content to preview its size.',
				}[ part ];
				if ( profile && missing ) {
					primary.push(
						el( 'p', { class: 'oxilay-inspector-hint' }, missing )
					);
				}
				const surface = [
					popupGroup( 'Background', shared.background ).row,
					popupGroup( 'Border', shared.border ).row,
					control( 'box-shadow' ),
				];
				// Align the inline element in its parent independently of its text.
				if (
					mode === 'normal' &&
					( ( [ 'button', 'mode-toggle' ].includes( type ) &&
						part === 'button' ) ||
						( segmented &&
							[ 'group', 'option' ].includes( part ) ) ||
						( type === 'icon' && part === 'icon' ) ||
						( [ 'image', 'site-logo', 'featured-image' ].includes(
							type
						) &&
							part === 'image' ) )
				) {
					const outer = OxilayPresets.binding(
						node,
						'root',
						mode,
						device,
						commit
					);
					const alignment = field(
						'text-align',
						outer.effective( device )[ 'text-align' ],
						( v ) =>
							outer.write( { updates: { 'text-align': v } } ),
						'Alignment'
					);
					alignment
						.querySelector( 'button[value=justify]' )
						?.remove();
					primary.push( alignment );
				}
				if ( palette && mode === 'normal' ) {
					if ( part === 'group' ) {
						primary.push(
							control( 'flex-direction', 'Direction' ),
							control( 'column-gap', 'Horizontal gap' ),
							control( 'row-gap', 'Vertical gap' )
						);
					}
					if (
						( part === 'button' && props.showLabel ) ||
						( part === 'option' &&
							props.appearance === 'Icons and text' )
					) {
						primary.push(
							control(
								'column-gap',
								part === 'button' ? 'Label gap' : 'Icon gap'
							)
						);
					}
					if ( part === 'track' ) {
						primary.push(
							control( 'width', 'Track width' ),
							control( 'min-height', 'Track height' )
						);
					}
				}
				if ( media ) {
					primary.push( control( 'width' ), control( 'height' ) );
					if (
						part === 'image' ||
						! /youtu(?:be|\.be)|vimeo/i.test( node.props.url )
					) {
						primary.push(
							control(
								'object-fit',
								part === 'video' ? 'Video fit' : 'Image fit'
							)
						);
					}
					primary.push( control( 'filter' ) );
				} else if ( part === 'line' ) {
					primary.push(
						control( 'color', 'Line color' ),
						control( 'border-top-style', 'Line style' ),
						control( 'border-top-width', 'Thickness' )
					);
				} else if ( graphic ) {
					const size =
						{
							rating: 'Star size',
							arrow: 'Arrow size',
							indicator: 'Arrow size',
						}[ part ] || 'Icon size';
					primary.push(
						control( 'font-size', size ),
						control( 'color' )
					);
					if ( part === 'rating' ) {
						primary.push(
							control( 'letter-spacing', 'Star spacing' )
						);
					}
				} else if ( text ) {
					primary.push(
						control( 'color' ),
						popupGroup( 'Typography', shared.typography ).row
					);
					if (
						! [ 'button', 'toggle', 'option' ].includes( part ) ||
						current[ 'text-align' ]
					) {
						primary.push( control( 'text-align' ) );
					}
					const effects = [
						popupGroup( 'Text Stroke', shared[ 'text-stroke' ] )
							.row,
						control( 'text-shadow' ),
					];
					if ( type === 'heading' ) {
						primary.push( ...effects );
					} else {
						extra.push( ...effects );
					}
				} else if ( part === 'dot' || part === 'track' ) {
					primary.push( control( 'color' ) );
				}
				if ( part !== 'root' ) {
					const insets = shared.spacing.flatMap( ( key ) =>
						[ 'top', 'right', 'bottom', 'left' ].map(
							( edge ) => key + '-' + edge
						)
					);
					const space = popupGroup(
						'Spacing',
						insets,
						shared.spacing.map( ( key ) =>
							spacing( key, current, change )
						)
					).row;
					if (
						[ 'button', 'title', 'input', 'option' ].includes(
							part
						) &&
						type !== 'heading'
					) {
						primary.push( space );
					} else {
						extra.push( space );
					}
					if (
						! media &&
						! ( part === 'track' && mode === 'normal' ) &&
						( part !== 'line' || current.width || current.height )
					) {
						extra.push( control( 'width' ), control( 'height' ) );
					}
					extra.push( control( 'transition-duration' ) );
				}
				if ( graphic && current[ 'text-align' ] ) {
					extra.push( control( 'text-align' ) );
				}
				if ( ! media ) {
					extra.push( control( 'filter' ) );
				}
				extra.push( control( 'opacity' ) );
				if ( primary.length ) {
					box.append( partSection( names[ part ], primary ) );
				}
				box.append(
					partSection(
						wrapper
							? names[ part ] + ' background & border'
							: 'Background & border',
						surface,
						part !== 'line'
					)
				);
				// Retain editable inherited text styles and existing settings without putting them ahead of the widget itself.
				if (
					wrapper &&
					type !== 'spacer' &&
					( type !== 'icon' ||
						Object.keys( current ).some(
							( key ) =>
								shared.typography.includes( key ) ||
								[
									'@typography',
									'color',
									'text-align',
									'text-shadow',
								].includes( key )
						) )
				) {
					box.append(
						partSection(
							'Inherited text',
							[
								control( 'text-align' ),
								control( 'color' ),
								popupGroup( 'Typography', shared.typography )
									.row,
								popupGroup(
									'Text Stroke',
									shared[ 'text-stroke' ]
								).row,
								control( 'text-shadow' ),
							],
							false
						)
					);
				}
				box.append(
					partSection(
						wrapper ? 'Effects' : 'More styles',
						extra,
						false
					)
				);
			} else if ( tab === 'Layout' ) {
				if ( ! gallery ) {
					const sizing = group( 'Container', [
						'content-mode',
						'custom-width',
						'boxed-width',
						'min-height',
					] );
					const layout = {
						'':
							device === 'desktop'
								? 'Default (Flexbox)'
								: 'Inherit (' + label( parentDisplay ) + ')',
						flex: 'Flexbox',
						grid: 'Grid',
					};
					if ( current.display && ! layout[ current.display ] ) {
						layout[ current.display ] = label( current.display );
					}
					const widthMode =
						current[ 'content-mode' ] ||
						inherited[ 'content-mode' ] ||
						'full';
					const modes = {
						full: 'Full Width',
						boxed: 'Boxed',
						custom: 'Custom',
					};
					const widths =
						device === 'desktop'
							? modes
							: {
									'':
										'Inherit (' +
										modes[
											inherited[ 'content-mode' ] ||
												'full'
										] +
										')',
									...modes,
							  };
					const widthControls = [];
					if ( widthMode !== 'full' ) {
						const boxed = widthMode === 'boxed';
						const key = widthMode + '-width';
						widthControls.push(
							field(
								boxed ? 'max-width' : 'width',
								current[ key ],
								( v ) => change( { [ key ]: v } ),
								boxed ? 'Boxed width' : 'Custom width',
								true,
								inherited[ key ] ||
									( boxed
										? cfg.design.values[ 'boxed-width' ] ||
										  '1140px'
										: '80%' )
							)
						);
					} else if (
						! layoutValues( node )[ 'content-mode' ] &&
						layoutValues( node )[ 'max-width' ]
					) {
						widthControls.push( control( 'max-width' ) );
					}
					sizing.querySelector( '.oxilay-fold-body' ).prepend(
						fieldRow(
							'Content width',
							select(
								widths,
								current[ 'content-mode' ] ||
									( device === 'desktop' ? 'full' : '' ),
								( v ) => {
									change( { 'content-mode': v } );
									sidebar();
								},
								{ 'aria-label': 'Content width' }
							)
						),
						...widthControls,
						fieldRow(
							'Container layout',
							select(
								layout,
								current.display || '',
								( value ) => {
									change( {
										display: value,
									} );
									sidebar();
								},
								{
									'aria-label': 'Container layout',
								}
							)
						)
					);
					box.append( sizing );
				}
				const grid = gallery || display === 'grid';
				const id = grid ? 'grid-container' : 'flex-container';
				const items = popupGroup(
					grid ? 'Grid Container' : 'Flex Container',
					shared[ id ].filter( ( key ) => key !== 'display' )
				);
				if ( grid ) {
					items.body.prepend(
						fieldRow(
							'Grid outline',
							contentField(
								'Grid outline',
								{
									kind: 'switcher',
								},
								showGrid,
								( value ) => {
									showGrid = value;
									previewState();
								},
								cfg
							)
						)
					);
				}
				box.append( items.row );
			} else {
				const edges = shared.spacing.flatMap( ( key ) =>
					[ 'top', 'right', 'bottom', 'left' ].map(
						( edge ) => key + '-' + edge
					)
				);
				box.append(
					popupGroup(
						'Spacing',
						edges,
						shared.spacing.map( ( key ) =>
							spacing( key, current, change )
						)
					).row,
					popupGroup( 'Size', shared.size ).row,
					popupGroup( 'Flex Item', shared[ 'flex-item' ] ).row,
					group(
						'Position',
						[
							'position',
							'top',
							'right',
							'bottom',
							'left',
							'z-index',
							'overflow',
						],
						false
					),
					group(
						'Motion effects',
						[
							'animation-name',
							'animation-duration',
							'animation-delay',
							'animation-timing-function',
							...shared.transform,
						],
						false
					)
				);
				const motion =
					box.lastElementChild.querySelector( '.oxilay-fold-body' );
				motion.append(
					button( 'Replay entrance', () => {
						const widget = viewNode( node.id );
						if (
							! widget ||
							! widget.ownerDocument.defaultView
								.getComputedStyle( widget )
								.animationName.startsWith( 'oxilay-' )
						) {
							notify(
								'Choose an entrance animation and check your reduced motion preference.'
							);
							return;
						}
						widget.style.animationName = 'none';
						widget.getBoundingClientRect();
						widget.style.removeProperty( 'animation-name' );
					} )
				);
				const visibility = [ 'desktop', 'tablet', 'mobile' ].map(
					( size ) => {
						const hidden =
							node.style?.[ size ]?.root?.normal?.[
								'hide-device'
							] === 'yes';
						return fieldRow(
							'Hide on ' + size,
							contentField(
								'Hide on ' + size,
								{
									kind: 'switcher',
								},
								hidden,
								( enabled ) =>
									change(
										{
											'hide-device': enabled ? 'yes' : '',
										},
										size
									),
								cfg
							)
						);
					}
				);
				box.append(
					section(
						'Responsive',
						[ ...visibility, control( 'display' ) ],
						false,
						tab
					)
				);
				const identifiers = [
					[ 'cssId', 'CSS ID' ],
					[ 'className', 'CSS classes' ],
				].map( ( [ key, name ] ) =>
					fieldRow(
						name,
						contentField(
							name,
							{
								kind: 'text',
							},
							node[ key ],
							( v ) =>
								edit( {
									op: 'set',
									id: node.id,
									key,
									value: v,
								} ),
							cfg
						)
					)
				);
				box.append( section( 'Attributes', identifiers, false, tab ) );
			}
		}
		function propertyTabs( labels, active, change ) {
			const symbols = {
				Actions: 'history',
				Versions: 'layers',
				General: 'sliders',
				Content: 'pen-to-square',
				Style: 'paintbrush',
				Layout: 'table-columns',
				Advanced: 'gear',
			};
			const nav = el( 'nav', {
				class: 'oxilay-tabs' + ( labels.length > 3 ? ' compact' : '' ),
			} );
			for ( const name of labels ) {
				const item = button( name, () => change( name ), {
					'aria-pressed': name === active,
				} );
				if ( labels.length <= 3 ) {
					item.prepend( icon( symbols[ name ] ) );
				}
				nav.append( item );
			}
			return nav;
		}
		// Build shortcuts from this widget's actual controls, including conditional
		// fields and addon sections. Avoid creating other tabs until a search starts.
		function controlFinder( node, tabs ) {
			const search = el( 'input', {
				type: 'search',
				'aria-label': 'Search controls',
				placeholder: 'Find a control…',
			} );
			const results = el( 'div', { class: 'ox-control-results' } );
			const box = el(
				'div',
				{ class: 'ox-control-finder' },
				search,
				results
			);
			const selector =
				'[data-property], [data-control-group], .oxilay-field, details[data-group]';
			let index;
			function build() {
				const start = tab,
					items = [];
				try {
					for ( const name of tabs ) {
						tab = name;
						const controlsTab =
							tab === start
								? box.parentElement
								: inspector( node, true );
						const controls =
							controlsTab.querySelectorAll( selector );
						controls.forEach( ( row, i ) => {
							const key = row.dataset.property,
								group = row.dataset.controlGroup;
							const caption = key
								? row.querySelector( '.oxilay-caption' )
										?.firstChild?.textContent ||
								  label( key )
								: row.dataset.group ||
								  row.firstElementChild?.textContent;
							if ( ! caption || caption.length > 64 ) {
								return;
							}
							const terms = [
								caption,
								key,
								group,
								...( cfg.groups[ group ] || [] ),
							]
								.filter( Boolean )
								.join( ' ' )
								.replaceAll( '-', ' ' )
								.toLowerCase();
							items.push( { name, caption, terms, i } );
						} );
					}
				} finally {
					tab = start;
				}
				return items;
			}
			function reveal( item ) {
				tab = item.name;
				sidebar();
				const target = side.querySelectorAll(
					'.oxilay-section ' +
						selector.split( ', ' ).join( ', .oxilay-section ' )
				)[ item.i ];
				if ( ! target ) {
					return;
				}
				for (
					let parent = target;
					parent;
					parent = parent.parentElement
				) {
					if ( parent.matches( 'details' ) ) {
						parent.open = true;
					}
				}
				target.scrollIntoView( { block: 'nearest' } );
				const trigger = target.querySelector(
					':scope > .oxilay-edit-effect'
				);
				if ( trigger ) {
					trigger.click();
				} else {
					target
						.querySelector(
							'summary,input,select,textarea,[contenteditable=true],button:not(.oxilay-reset)'
						)
						?.focus( { preventScroll: true } );
				}
				target.classList.add( 'ox-control-found' );
				setTimeout(
					() => target.classList.remove( 'ox-control-found' ),
					1400
				);
			}
			search.oninput = () => {
				results.replaceChildren();
				const query = search.value
					.trim()
					.toLowerCase()
					.replaceAll( '-', ' ' );
				if ( ! query ) {
					return;
				}
				index ??= build();
				const matches = index
					.filter( ( item ) => item.terms.includes( query ) )
					.sort(
						( a, b ) =>
							a.terms.indexOf( query ) - b.terms.indexOf( query )
					);
				for ( const item of matches ) {
					const result = button( item.caption, () => reveal( item ) );
					result.append( el( 'small', {}, item.name ) );
					results.append( result );
				}
				if ( ! matches.length ) {
					results.append(
						el(
							'small',
							{ role: 'status' },
							'No matching controls for this element.'
						)
					);
				}
			};
			box.onkeydown = ( e ) => {
				const buttons = Array.from(
					results.querySelectorAll( 'button' )
				);
				if ( e.key === 'Escape' && search.value ) {
					e.stopPropagation();
					e.preventDefault();
					search.value = '';
					results.replaceChildren();
					search.focus();
				}
				if ( ! buttons.length ) {
					return;
				}
				if ( e.key === 'Enter' && e.target === search ) {
					e.preventDefault();
					buttons[ 0 ].click();
				}
				if ( [ 'ArrowDown', 'ArrowUp' ].includes( e.key ) ) {
					e.preventDefault();
					(
						buttons[
							buttons.indexOf( e.target ) +
								( e.key === 'ArrowDown' ? 1 : -1 )
						] || search
					).focus();
				}
			};
			return box;
		}
		function inspector( node, indexing = false ) {
			const def =
				Object.hasOwn( cfg.widgets, node.type ) &&
				cfg.widgets[ node.type ];
			const box = el( 'div', {
				class: 'oxilay-section',
			} );
			const remove = button(
				'Delete element',
				() =>
					edit( {
						op: 'remove',
						id: node.id,
					} ),
				{
					class: 'oxilay-delete',
				}
			);
			if ( ! def ) {
				box.append(
					el( 'p', {}, 'Activate this widget’s addon to edit it.' ),
					remove
				);
				return box;
			}
			const tabs =
				node.type === 'container'
					? [ 'Layout', 'Style', 'Advanced' ]
					: [ 'Content', 'Style', 'Advanced' ];
			if ( node.type === 'gallery' ) {
				tabs.splice( 1, 0, 'Layout' );
			}
			if ( ! tabs.includes( tab ) ) {
				tab = tabs[ 0 ];
			}
			box.append(
				propertyTabs( tabs, tab, ( t ) => {
					tab = t;
					sidebar();
				} )
			);
			if ( ! indexing ) {
				box.append( controlFinder( node, tabs ) );
			}
			if ( tab !== 'Content' ) {
				box.append( deviceBar() );
			}
			const hint = tab === 'Content' && contentHints[ node.type ];
			if ( hint ) {
				box.append(
					el( 'p', { class: 'oxilay-inspector-hint' }, hint )
				);
			}
			if (
				tab === 'Content' &&
				[ 'mode-toggle', 'color-mode' ].includes( node.type )
			) {
				box.append(
					fieldRow(
						'Preview only',
						OxilayDesign.previewChoices( previewPalette )
					)
				);
			}
			const count = widgetControls( box, def, node );
			if ( tab === 'Content' ) {
				if ( ! count && ! hint ) {
					box.append(
						el( 'p', {}, 'Content comes from WordPress.' )
					);
				}
			} else if ( tab === 'Style' ) {
				styleGroups( box, node, def );
			} else {
				const groups = el( 'div', {} );
				styleGroups( groups, node, def );
				const rows = [ ...groups.children ].filter(
					( row ) => ! row.matches( '.oxilay-fold' )
				);
				if ( rows.length ) {
					const title =
						tab === 'Advanced' ? 'Spacing & sizing' : 'Items';
					const fold = section(
						title,
						[],
						true,
						node.type + '-' + tab
					);
					rows[ 0 ].before( fold );
					fold.querySelector( '.oxilay-fold-body' ).append( ...rows );
				}
				box.append( ...groups.children );
			}
			if ( tabOwner( node.id ) ) {
				box.append(
					button( 'Manage tabs', () =>
						inspect( tabOwner( node.id ).id )
					)
				);
				return box;
			}
			box.append(
				el(
					'div',
					{
						class: 'oxilay-element-actions',
					},
					button( 'Duplicate', () => duplicate( node ) ),
					remove
				)
			);
			return box;
		}
		let gridWrites = Promise.resolve();
		function gridSettings() {
			const size = device;
			const values = cfg.grid[ size ];
			const gridPanel = el( 'div', {
				class: 'oxilay-layout-controls',
			} );
			const gridStatus = el( 'small', {
				role: 'status',
			} );
			let revision = 0;
			function saveGrid() {
				const current = ++revision;
				const body = {
					document: cfg.id,
					device: size,
					...values,
				};
				gridStatus.textContent = 'Saving…';
				gridWrites = gridWrites
					.then( () => api( cfg.gridEndpoint, body ) )
					.then( () => {
						if ( revision === current ) {
							gridStatus.textContent = 'Grid saved';
						}
					} )
					.catch( ( error ) => {
						gridStatus.textContent = error.message;
						notify( error.message, true );
					} );
			}
			function commit( key, value ) {
				values[ key ] = value;
				drawGuides();
				saveGrid();
			}
			const toggle = contentField(
				'Show layout grid',
				{
					kind: 'switcher',
				},
				values.enabled,
				( enabled ) => commit( 'enabled', enabled ),
				cfg
			);
			const color = OxilayDesign.colors(
				'Grid color',
				values.color,
				( next ) => commit( 'color', next ),
				false,
				{ required: true, hexOnly: true }
			);
			function number( key, title, min, max, suffix = '' ) {
				const input = el( 'input', {
					type: 'number',
					min,
					max,
					step: 1,
					'aria-label': title,
				} );
				input.value = values[ key ];
				input.oninput = () => {
					if ( ! input.value || ! input.validity.valid ) {
						return;
					}
					values[ key ] = input.valueAsNumber;
					drawGuides();
				};
				input.onchange = () => {
					input.value = Math.max(
						min,
						Math.min( max, Math.round( input.valueAsNumber || 0 ) )
					);
					commit( key, input.valueAsNumber );
				};
				return el(
					'label',
					{
						class: 'oxilay-grid-field',
					},
					el( 'span', {}, title ),
					input,
					el( 'small', {}, suffix )
				);
			}
			const controls = el(
				'div',
				{
					class: 'oxilay-grid-options',
				},
				number( 'columns', 'Columns', 1, 24 ),
				number( 'gutter', 'Gutter', 0, 200, 'px' ),
				number( 'margin', 'Side margin', 0, 500, 'px' ),
				number( 'width', 'Max grid width', 0, 3840, 'px' ),
				el( 'small', {}, 'Use 0 for full width between margins.' ),
				fieldRow( 'Grid color', color ),
				number( 'opacity', 'Opacity', 1, 80, '%' )
			);
			gridPanel.append(
				el( 'h3', {}, 'Layout Grid' ),
				fieldRow( 'Show layout grid', toggle ),
				controls,
				el(
					'p',
					{},
					'Guides are saved for your account on this page and device. Only visible in the editor.'
				),
				gridStatus
			);
			return gridPanel;
		}
		function pageSettings() {
			const box = el( 'section', {
				class: 'oxilay-section',
			} );
			function change( key, value ) {
				if ( settings[ key ] === value ) {
					return;
				}
				edit(
					{
						op: 'page',
						key,
						value,
					},
					[ 'featuredImage', 'backgroundImage' ].includes( key )
				);
			}
			function pageField( key, name, kind ) {
				return fieldRow(
					name,
					contentField(
						name,
						{
							kind,
							live: true,
						},
						settings[ key ],
						( v ) => change( key, v ),
						cfg
					)
				);
			}
			function responsive( group, updates ) {
				const values = {
					...settings[ group ]?.[ device ],
				};
				for ( const [ key, value ] of Object.entries( updates ) ) {
					if ( value ) {
						values[ key ] = value;
					} else {
						delete values[ key ];
					}
				}
				change( group, {
					...settings[ group ],
					[ device ]: values,
				} );
			}
			box.append(
				propertyTabs(
					[ 'General', 'Style', 'Advanced', 'Grid' ],
					settingsTab,
					( name ) => {
						settingsTab = name;
						sidebar();
					}
				)
			);
			if ( settingsTab === 'Grid' ) {
				box.append( deviceBar(), gridSettings() );
				return box;
			}
			if ( settingsTab === 'General' ) {
				box.append(
					section( 'Page information', [
						pageField( 'title', 'Page title', 'text' ),
						...( model.location
							? []
							: [
									pageField(
										'excerpt',
										'Excerpt',
										'textarea'
									),
									pageField(
										'featuredImage',
										'Featured image',
										'image'
									),
							  ] ),
						el(
							'div',
							{
								class: 'oxilay-caption',
							},
							'Status',
							el(
								'strong',
								{},
								model.published ? 'Published' : 'Draft'
							)
						),
					] ),
					section( 'Layout', [
						...( model.location
							? []
							: [
									pageField(
										'hideTitle',
										'Hide page title',
										'switcher'
									),
							  ] ),
						fieldRow(
							'Page layout',
							select(
								{
									theme: 'Theme default',
									full: 'Oxilay Full Width',
									canvas: 'Oxilay Canvas',
								},
								settings.layout,
								( v ) => change( 'layout', v ),
								{
									'aria-label': 'Page layout',
								}
							)
						),
					] )
				);
			} else {
				box.append( deviceBar() );
				const appearance = ( key ) =>
					field(
						key,
						settings.appearance?.[ device ]?.[ key ],
						( v ) =>
							responsive( 'appearance', {
								[ key ]: v,
							} )
					);
				if ( settingsTab === 'Style' ) {
					box.append(
						section( 'Page colors', [
							el(
								'p',
								{
									class: 'oxilay-site-note',
								},
								'Reset a color to use the site default.'
							),
							field(
								'color',
								settings.appearance?.[ device ]?.color,
								( v ) =>
									responsive( 'appearance', {
										color: v,
									} ),
								'Page text color'
							),
							field(
								'background-color',
								settings.background,
								( v ) => change( 'background', v ),
								'Page background'
							),
							pageField(
								'backgroundImage',
								'Background image',
								'image'
							),
						] ),
						groupControl(
							'Typography',
							[ 'font-family', 'font-size', 'line-height' ].map(
								appearance
							),
							'typography'
						).row
					);
				} else {
					box.append(
						section( 'Content width', [
							appearance( 'max-width' ),
						] ),
						groupControl(
							'Spacing',
							[ 'margin', 'padding' ].map( ( key ) =>
								spacing(
									key,
									settings.spacing?.[ device ] || {},
									( updates ) =>
										responsive( 'spacing', updates )
								)
							),
							'spacing'
						).row
					);
				}
			}
			return box;
		}
		function preferences() {
			const mode = el( 'div', {
				class: 'oxilay-themes',
				role: 'group',
				'aria-label': 'Editor theme',
			} );
			const preferenceMessage = el( 'small', {
				role: 'status',
				class: 'oxilay-pref-status',
			} );
			function refreshTheme() {
				for ( const item of mode.children ) {
					item.setAttribute(
						'aria-pressed',
						String( item.value === theme )
					);
					item.disabled = themeSaving;
				}
			}
			async function choose( next ) {
				if ( themeSaving || theme === next ) {
					return;
				}
				const previous = theme;
				theme = next;
				themeSaving = true;
				applyTheme();
				refreshTheme();
				preferenceMessage.textContent = 'Saving preference…';
				try {
					await api( cfg.preferencesEndpoint, {
						theme,
						document: cfg.id,
					} );
					preferenceMessage.textContent = 'Preference saved';
				} catch ( error ) {
					theme = previous;
					applyTheme();
					preferenceMessage.textContent = error.message;
					notify( error.message, true );
				} finally {
					themeSaving = false;
					refreshTheme();
					if ( ! mode.isConnected && panel === 'User Preferences' ) {
						sidebar();
					}
				}
			}
			for ( const [ key, symbol ] of Object.entries( {
				light: 'sun',
				dark: 'moon',
				auto: 'circle-half-stroke',
			} ) ) {
				const option = button( label( key ), () => choose( key ), {
					value: key,
				} );
				option.prepend( icon( symbol ) );
				mode.append( option );
			}
			refreshTheme();
			return el(
				'div',
				{
					class: 'oxilay-section',
				},
				section(
					'Editor theme',
					[
						mode,
						el(
							'p',
							{},
							'Auto follows your device. This setting applies to your account and leaves the page design unchanged.'
						),
						preferenceMessage,
					],
					true,
					'preferences'
				)
			);
		}
		function siteSettings() {
			const box = el( 'div', {
				class: 'oxilay-section oxilay-site',
			} );
			box.append(
				el(
					'p',
					{
						class: 'oxilay-site-note',
					},
					'Saving here updates all Oxilay pages and templates using these settings.'
				)
			);
			const groups = new Map();
			const saveSite = button( 'Save site settings', saveDesign, {
				class: 'oxilay-primary',
				disabled: designSaving || ! siteDirty,
			} );
			const discard = button(
				'Discard',
				() => {
					cfg.design.values = structuredClone( savedDesign );
					siteDirty = false;
					checkpoint();
					notify(
						dirty
							? window.wp.i18n.__( 'Unsaved changes', 'oxilay' )
							: window.wp.i18n.__(
									'Site changes discarded',
									'oxilay'
							  )
					);
					reloadCanvas();
					sidebar();
					updateToolbar();
				},
				{
					disabled: designSaving || ! siteDirty,
				}
			);
			const actions = el(
				'div',
				{
					class: 'oxilay-site-actions',
				},
				discard,
				saveSite
			);
			function update( key, value ) {
				cfg.design.values[ key ] =
					value || cfg.designFields[ key ][ 3 ];
				if ( key === 'custom' ) {
					const dark = {
						...cfg.design.values.darkColors,
					};
					for ( const id of Object.keys( dark ) ) {
						if ( ! cfg.designFields[ id ] && ! value[ id ] ) {
							delete dark[ id ];
						}
					}
					cfg.design.values.darkColors = Object.keys( dark ).length
						? dark
						: [];
				}
				if ( key === 'custom' ) {
					drawSpacing();
				}
				if (
					[ 'custom', 'darkColors', 'colorMode' ].includes( key ) ||
					cfg.designFields[ key ]?.[ 0 ].startsWith( 'Global' )
				) {
					for ( const setting of box.querySelectorAll(
						'[data-setting]'
					) ) {
						const id = setting.dataset.setting;
						if (
							! cfg.designFields[ id ][ 0 ].startsWith( 'Global' )
						) {
							setting.replaceWith( siteField( id ) );
						}
					}
				}
				siteDirty =
					JSON.stringify( cfg.design.values ) !==
					JSON.stringify( savedDesign );
				scheduleRecovery();
				saveSite.disabled = discard.disabled =
					designSaving || ! siteDirty;
				if ( siteDirty ) {
					status.textContent = 'Site changes pending';
				} else if ( dirty ) {
					status.textContent = window.wp.i18n.__(
						'Unsaved changes',
						'oxilay'
					);
				} else {
					status.textContent = window.wp.i18n.__(
						'All changes saved',
						'oxilay'
					);
				}
				if (
					canvas &&
					cfg.designFields[ key ]?.[ 0 ] === 'Global Colors'
				) {
					syncBaseColors( canvas );
					live.apply( ( tree ) =>
						syncBaseColors( tree.ownerDocument )
					);
				} else if ( canvas ) {
					const draw = ( tree ) => {
						if ( key === 'presets' ) {
							for ( const [ id, { node } ] of store.index ) {
								if (
									node.style &&
									JSON.stringify( node.style ).includes(
										'"@'
									)
								) {
									window.OxilayInstant.widget(
										viewNode( id, tree ),
										node,
										'style'
									);
								}
							}
						}
						window.OxilayInstant.site( tree.ownerDocument, key );
					};
					if ( root ) {
						draw( root );
					}
					live.apply( draw );
					deferCanvas();
				}
				if ( ! value && ! gesture ) {
					sidebar();
				}
			}
			function siteField( key ) {
				const [ category, name, property ] = cfg.designFields[ key ];
				const control = field(
					property,
					cfg.design.values[ key ],
					( v ) => update( key, v ),
					name,
					! category.startsWith( 'Global' )
				);
				control.dataset.setting = key;
				return control;
			}
			for ( const [ key, [ category ] ] of Object.entries(
				cfg.designFields
			) ) {
				if ( category === 'Global Colors' ) {
					continue;
				}
				if ( ! groups.has( category ) ) {
					groups.set( category, [] );
				}
				groups.get( category ).push( siteField( key ) );
			}
			const custom = ( type ) =>
				OxilayDesign.customList( type, ( entries ) =>
					update( 'custom', entries )
				);
			groups.set( 'Global Colors', [
				OxilayDesign.colorLibrary( update, previewPalette ),
			] );
			groups.get( 'Global Fonts' ).push( custom( 'font' ) );
			function pageOverride( group ) {
				if ( ! settings ) {
					return [];
				}
				const colors = group === 'Style';
				const values = colors ? settings.appearance : settings.spacing;
				const devices = [ 'desktop', 'tablet', 'mobile' ];
				const affected = devices
					.slice( 0, devices.indexOf( device ) + 1 )
					.some( ( size ) =>
						colors
							? values?.[ size ]?.color
							: Object.keys( values?.[ size ] || {} ).length
					);
				let parts;
				if ( colors ) {
					parts = [
						affected && 'text color',
						settings.background && 'background color',
						settings.backgroundImage && 'background image',
					].filter( Boolean );
				} else if ( affected ) {
					parts = [ 'spacing' ];
				} else {
					parts = [];
				}
				if ( ! parts.length ) {
					return [];
				}
				const review = button(
					colors ? 'Review page colors' : 'Review page spacing',
					() => {
						settingsTab = group;
						openPanel( 'Page Settings' );
					}
				);
				return [
					el(
						'div',
						{
							class: 'oxilay-override-note',
						},
						'This page has its own ' + parts.join( ' and ' ) + '.',
						review
					),
				];
			}
			const spacingPanel = el( 'div', {
				class: 'oxilay-global-spacing',
			} );
			function drawSpacing() {
				const size = device;
				const commit = ( updates ) => {
					const next = {
						...cfg.design.values.pageSpacing,
					};
					const sides = {
						...next[ size ],
					};
					for ( const [ key, value ] of Object.entries( updates ) ) {
						if ( value ) {
							sides[ key ] = value;
						} else {
							delete sides[ key ];
						}
					}
					if ( Object.keys( sides ).length ) {
						next[ size ] = sides;
					} else {
						delete next[ size ];
					}
					update(
						'pageSpacing',
						Object.keys( next ).length ? next : []
					);
				};
				spacingPanel.replaceChildren(
					deviceBar(),
					...pageOverride( 'Advanced' ),
					...[ 'margin', 'padding' ].map( ( key ) =>
						spacing(
							key,
							cfg.design.values.pageSpacing?.[ size ] || {},
							commit
						)
					),
					el(
						'p',
						{
							class: 'oxilay-site-note',
						},
						'Applies to the entire page. Page Settings can override each side. Empty values inherit from larger screens.'
					)
				);
			}
			drawSpacing();
			const library = OxilayPresets.sections(
				update,
				groups.get( 'Typography' ),
				device,
				( d ) => {
					device = d;
					drawSpacing();
					fit();
					updateToolbar();
				}
			);
			const category = ( name ) =>
				el(
					'h3',
					{
						class: 'oxilay-settings-category',
					},
					name
				);
			const fold = ( name ) =>
				section(
					name,
					groups.get( name ),
					name === 'Global Colors',
					'site'
				);
			const layout = groups.get( 'Layout' );
			box.append(
				category( 'Design System' ),
				fold( 'Global Colors' ),
				fold( 'Global Fonts' ),
				library.fonts,
				section( 'Global Sizes', [ custom( 'size' ) ], false, 'site' ),
				library.other,
				category( 'Theme Style' ),
				section(
					'Body',
					[
						...pageOverride( 'Style' ),
						...groups.get( 'Body' ),
						el(
							'p',
							{
								class: 'oxilay-site-note',
							},
							'Sets the default text and background for Oxilay pages. Individual page and widget colors take priority.'
						),
					],
					false,
					'site'
				),
				library.typography,
				fold( 'Buttons' ),
				fold( 'Images' ),
				fold( 'Form Fields' ),
				category( 'Settings' ),
				section(
					'Layout',
					layout.filter(
						( row ) => row.dataset.setting !== 'background'
					),
					false,
					'site'
				),
				section( 'Page Spacing', [ spacingPanel ], false, 'site' ),
				section(
					'Background',
					[
						...layout.filter(
							( row ) => row.dataset.setting === 'background'
						),
						el(
							'p',
							{
								class: 'oxilay-site-note',
							},
							'Canvas background covers the content area. Set the full page background in Theme Style → Body.'
						),
					],
					false,
					'site'
				),
				actions
			);
			return box;
		}
		async function saveDesign() {
			if ( ! siteDirty || designSaving ) {
				return;
			}
			const invalid = side.querySelector( '.oxilay-site :invalid' );
			if ( invalid ) {
				invalid.closest( 'details' ).open = true;
				invalid.reportValidity();
				return;
			}
			designSaving = true;
			const submitted = structuredClone( cfg.design.values );
			sidebar();
			try {
				const result = await api( cfg.designEndpoint, {
					values: submitted,
					revision: cfg.design.revision,
				} );
				if ( notice.dataset.kind === 'site' ) {
					notice.hidden = true;
				}
				savedDesign = result.values;
				cfg.design.revision = result.revision;
				siteDirty =
					JSON.stringify( cfg.design.values ) !==
					JSON.stringify( submitted );
				if ( ! siteDirty ) {
					cfg.design.values = structuredClone( savedDesign );
				}
				checkpoint();
				let _noticeText2;
				if ( siteDirty ) {
					_noticeText2 = 'Site changes pending';
				} else if ( dirty ) {
					_noticeText2 = 'Page changes pending';
				} else {
					_noticeText2 = 'Site settings saved';
				}
				notify( _noticeText2 );
			} catch ( error ) {
				saveError( error, 'site' );
			} finally {
				designSaving = false;
				if ( panel === 'Site Settings' ) {
					sidebar();
				}
			}
		}
		function conditions() {
			const box = el( 'div', {
				class: 'oxilay-section',
			} );
			let _all;
			if ( model.location === 'single' ) {
				_all = 'All posts';
			} else if ( model.location === '404' ) {
				_all = '404 requests';
			} else {
				_all = 'Entire site';
			}
			const targets = {
				all: _all,
			};
			if ( model.location !== '404' ) {
				targets.entry = 'Specific entry';
			}
			if ( model.location === 'single' ) {
				targets.category = 'Category';
			}
			const rules = structuredClone( store.rules );
			function redraw() {
				edit( {
					op: 'rules',
					value: rules,
				} );
			}
			rules.forEach( ( rule, i ) => {
				const row = el(
					'fieldset',
					{},
					el( 'legend', {}, 'Condition ' + ( i + 1 ) ),
					select(
						{
							include: 'Include',
							exclude: 'Exclude',
						},
						rule.mode,
						( v ) => {
							rule.mode = v;
							redraw();
						}
					),
					select( targets, rule.target, ( v ) => {
						rule.target = v;
						rule.id = 0;
						redraw();
					} )
				);
				if ( rule.target !== 'all' ) {
					const entryChoices =
						rule.target === 'category'
							? cfg.categories
							: Object.fromEntries(
									cfg.entries
										.filter(
											( e ) =>
												model.location !== 'single' ||
												e.type === 'post'
										)
										.map( ( e ) => [ e.id, e.label ] )
							  );
					row.append(
						select(
							{
								0: 'Choose…',
								...entryChoices,
							},
							rule.id,
							( v ) => {
								rule.id = Number( v );
								redraw();
							}
						)
					);
				}
				row.append(
					button( 'Remove', () => {
						rules.splice( i, 1 );
						redraw();
					} )
				);
				box.append( row );
			} );
			box.append(
				button( 'Add condition', () => {
					rules.push( {
						mode: 'include',
						target: 'all',
						id: 0,
					} );
					redraw();
				} )
			);
			return box;
		}
		let expanded = false;
		let searchText = '';
		function elementsPanel() {
			const box = el( 'div', {
				class: 'oxilay-palette',
			} );
			const search = el( 'input', {
				type: 'search',
				placeholder: 'Search elements…',
				'aria-label': 'Search elements',
			} );
			search.value = searchText;
			const list = el( 'div', {
				class: 'oxilay-groups',
			} );
			const more = button(
				'',
				() => {
					expanded = ! expanded;
					redraw();
				},
				{
					class: 'oxilay-more',
				}
			);
			const hint = el(
				'p',
				{},
				'Drag an element into the canvas, or click to insert it.'
			);
			const groups = {
				Layout: [ 'container' ],
				Basic: [ 'heading', 'text', 'button', 'mode-toggle' ],
				General: [
					'image',
					'icon',
					'icon-list',
					'icon-box',
					'image-box',
					'divider',
					'spacer',
					'video',
					'gallery',
					'carousel',
					'tabs',
					'accordion',
					'testimonial',
					'social',
				],
				'Site & post': [
					'color-mode',
					'site-logo',
					'site-title',
					'navigation',
					'search',
					'post-title',
					'featured-image',
					'post-content',
					'post-meta',
				],
			};
			const builtins = new Set( Object.values( groups ).flat() );
			groups.Addons = Object.keys( cfg.widgets ).filter(
				( type ) => ! builtins.has( type )
			);
			function redraw() {
				const query = searchText.trim().toLowerCase();
				list.replaceChildren();
				for ( const [ name, types ] of Object.entries( groups ) ) {
					const quick = name === 'Layout' || name === 'Basic';
					if ( ! quick && ! expanded && ! query ) {
						continue;
					}
					const grid = el( 'div', {
						class: 'oxilay-grid',
					} );
					for ( const type of types ) {
						const def = cfg.widgets[ type ];
						if ( ! def ) {
							continue;
						}
						let keywords;
						if ( type === 'mode-toggle' ) {
							keywords =
								' light dark button light/dark toggle switch theme mode terang gelap';
						} else if ( type === 'color-mode' ) {
							keywords = ' light dark theme terang gelap';
						} else {
							keywords = '';
						}
						if (
							! ( def.label.toLowerCase() + keywords ).includes(
								query
							)
						) {
							continue;
						}
						const card = button(
							type === 'container' ? 'Container' : def.label,
							() => add( type ),
							{
								draggable: 'true',
								'data-add': type,
							}
						);
						card.prepend( icon( def.icon ) );
						grid.append( card );
					}
					if ( grid.childElementCount ) {
						list.append( el( 'h3', {}, name ), grid );
					}
				}
				if ( ! list.childElementCount ) {
					list.append(
						el(
							'p',
							{
								role: 'status',
							},
							'No elements found.'
						)
					);
				}
				hint.hidden = Boolean( query );
				more.hidden = Boolean( query );
				more.setAttribute( 'aria-expanded', String( expanded ) );
				more.replaceChildren(
					expanded ? 'Show fewer elements' : 'Show all elements',
					icon( 'down' )
				);
			}
			search.oninput = () => {
				searchText = search.value;
				redraw();
			};
			box.append(
				el(
					'label',
					{
						class: 'oxilay-search',
					},
					icon( 'search' ),
					search
				),
				list,
				hint,
				more
			);
			redraw();
			return box;
		}
		function sidebar() {
			treeWindow?.destroy();
			treeWindow = null;
			treeRows.clear();
			treeActions = null;
			OxilayDesign.closePopover();
			const node = store.index.get( selected )?.node;
			if ( panel === 'Edit' && ! node ) {
				panel = 'Elements';
			}
			const previous = side.querySelector( '.oxilay-scroll' );
			let view;
			if ( panel === 'Edit' ) {
				view = [ panel, selected, tab ].join( '/' );
			} else if ( panel === 'Page Settings' ) {
				view = panel + '/' + settingsTab;
			} else {
				view = panel;
			}
			const scroll =
				side.dataset.view === view ? previous?.scrollTop || 0 : 0;
			side.dataset.view = view;
			side.dataset.panel = panel;
			const title =
				panel === 'Edit'
					? window.wp.i18n.sprintf(
							/* translators: %s: widget name. */ window.wp.i18n.__(
								'Edit %s',
								'oxilay'
							),
							widgetLabel( node )
					  )
					: panelLabels[ panel ] || panel;
			let eyebrow;
			if ( panel === 'Elements' ) {
				if ( model.location ) {
					eyebrow = window.wp.i18n.__(
						'Build your template',
						'oxilay'
					);
				} else {
					eyebrow = window.wp.i18n.__( 'Build your page', 'oxilay' );
				}
			} else {
				eyebrow = '';
			}
			const header = el(
				'div',
				{
					class: 'oxilay-panel-header',
				},
				el(
					'div',
					{},
					...( eyebrow ? [ el( 'span', {}, eyebrow ) ] : [] ),
					el( 'h2', {}, title )
				),
				panel === 'Elements'
					? tool( 'View structure', 'layers', () =>
							openPanel( 'Structure' )
					  )
					: tool( 'Elements', 'plus', showElements )
			);
			const content = el( 'div', {
				class: 'oxilay-scroll',
			} );
			if ( model.location === 'single' && panel !== 'User Preferences' ) {
				content.append(
					fieldRow(
						'Preview article',
						select(
							{
								0: 'Select article',
								...Object.fromEntries(
									cfg.entries
										.filter( ( e ) => e.type === 'post' )
										.map( ( e ) => [ e.id, e.label ] )
								),
							},
							context,
							( v ) => {
								context = Number( v );
								reloadCanvas();
							}
						)
					)
				);
			}
			if ( panel === 'Edit' ) {
				content.append( inspector( node ) );
			}
			if ( panel === 'Elements' ) {
				content.append( elementsPanel() );
			}
			if ( panel === 'Structure' ) {
				const box = el( 'div', {
					class: 'oxilay-section',
				} );
				const branches = [ ...store.index.values() ].filter(
					( item ) => item.node.children?.length
				);
				if ( branches.length ) {
					const all = ( fold ) => {
						foldedBranches.clear();
						if ( fold ) {
							for ( const item of branches ) {
								foldedBranches.add( item.node.id );
							}
						}
						sidebar();
					};
					box.append(
						el(
							'div',
							{
								class: 'oxilay-tree-actions',
							},
							button( 'Expand all', () => all( false ) ),
							button( 'Collapse all', () => all( true ) )
						)
					);
				}
				if ( store.index.size > 250 ) {
					treeWindow = windowedStructure( content );
					box.append( treeWindow.list );
				} else {
					box.append( structure( store.blocks ) );
				}
				if ( ! store.blocks.length ) {
					box.append( button( 'Add an element', showElements ) );
				} else {
					box.append(
						el(
							'div',
							{
								class: 'oxilay-tree-end',
							},
							'Drop here at page level'
						)
					);
				}
				treeActions = el(
					'div',
					{
						class: 'oxilay-row',
						hidden: ! node || !! tabOwner( node.id ),
					},
					...[ 'up', 'down', 'in', 'out' ].map( ( h ) =>
						button( 'Move ' + h, () => move( selected, h ) )
					),
					button( 'Edit', () => inspect( selected ) )
				);
				box.append( treeActions );
				content.append( box );
			}
			if ( panel === 'Conditions' ) {
				content.append( conditions() );
			}
			if ( panel === 'Page Settings' && settings ) {
				content.append( pageSettings() );
			}
			if ( panel === 'Site Settings' && cfg.designEndpoint ) {
				content.append( siteSettings() );
			}
			if ( panel === 'User Preferences' ) {
				content.append( preferences() );
			}
			if ( panel === 'History' ) {
				content.append( historyPanel() );
			}
			const footer = el(
				'div',
				{
					class: 'oxilay-panel-footer',
				},
				el(
					'a',
					{
						href: cfg.wpEditor || cfg.exit,
					},
					cfg.wpEditor ? 'WordPress editor' : 'Theme Builder'
				)
			);
			side.replaceChildren( header, content, footer );
			app.dataset.engine = store.engine ? 'wasm' : 'js';
			syncPanelButtons();
			previewState();
			content.scrollTop = scroll;
			treeWindow?.start();
			syncEmptyState();
		}
		function syncEmptyState() {
			if ( ! root ) {
				return;
			}
			if ( empty?.ownerDocument !== root.ownerDocument ) {
				mountDropzone();
			}
			empty.hidden = preview;
			if ( root && root.nextElementSibling !== empty ) {
				root.after( empty );
			}
		}
		function chooseAtEnd() {
			selectNode( null );
			searchText = '';
			showElements();
		}
		let empty;
		function mountDropzone() {
			empty = el(
				'div',
				{
					class: 'oxilay-empty',
					hidden: true,
				},
				el(
					'div',
					{
						class: 'oxilay-dropzone',
					},
					tool( 'Choose an element', 'plus', chooseAtEnd ),
					el(
						'strong',
						{},
						model.location
							? 'Start building your template'
							: 'Start building your page'
					),
					el( 'span', {}, 'Drag an element here or click +' )
				)
			);
			empty.addEventListener( 'contextmenu', ( event ) =>
				showContext( event, null )
			);
			empty.addEventListener( 'dragover', ( event ) => {
				if ( ! dragging ) {
					return;
				}
				event.preventDefault();
				empty.classList.add( 'dragging' );
			} );
			empty.addEventListener( 'dragleave', ( event ) => {
				if ( ! empty.contains( event.relatedTarget ) ) {
					empty.classList.remove( 'dragging' );
				}
			} );
			empty.addEventListener( 'drop', ( event ) => {
				event.preventDefault();
				empty.classList.remove( 'dragging' );
				if ( dragging?.type ) {
					add( dragging.type, null );
				} else if ( dragging?.id ) {
					edit( {
						op: 'move',
						id: dragging.id,
						parent: null,
						before: null,
					} );
				}
				finishDrag();
			} );
		}
		function clearMarker() {
			if ( marker ) {
				delete marker.dataset.drop;
			}
			marker = null;
		}
		function startDrag( e ) {
			const item = e.target.closest(
				'[data-add],[data-node],[data-oxilay-node]'
			);
			if (
				! item ||
				preview ||
				( item.ownerDocument === canvas && ! root.contains( item ) )
			) {
				return;
			}
			canvas?.body.classList.add( 'oxilay-dragging' );
			dragging = item.dataset.add
				? {
						type: item.dataset.add,
				  }
				: {
						id: item.dataset.node ?? item.dataset.oxilayNode,
				  };
			if ( dragging.id ) {
				side.classList.add( 'oxilay-moving' );
			}
			e.dataTransfer.setData(
				'text/plain',
				dragging.type || dragging.id
			);
			e.dataTransfer.effectAllowed = dragging.type ? 'copy' : 'move';
		}
		// Structure and the iframe share one move command and one history stack.
		function treePlace( event ) {
			if ( panel !== 'Structure' || preview || ! dragging?.id ) {
				return null;
			}
			const source = store.index.get( dragging.id );
			if ( ! source ) {
				return null;
			}
			let parent = null,
				before = null,
				edge = 'inside';
			const row = event.target.closest( '[data-node],.oxilay-tree-end' );
			if ( ! row ) {
				return null;
			}
			if ( row.dataset.node ) {
				const id = row.dataset.node;
				const target = store.index.get( id );
				if ( ! target || id === dragging.id ) {
					return null;
				}
				const rect = row.getBoundingClientRect();
				const y = ( event.clientY - rect.top ) / rect.height;
				if ( target.node.children && y >= 0.25 && y <= 0.75 ) {
					parent = id;
				} else {
					parent = target.parent;
					const list = store.list( parent );
					edge = y < 0.5 ? 'before' : 'after';
					before =
						edge === 'before'
							? id
							: list[ list.indexOf( target.node ) + 1 ]?.id ??
							  null;
				}
			}
			for ( let at = parent; at; at = store.index.get( at )?.parent ) {
				if ( at === dragging.id ) {
					return null;
				}
			}
			if ( source.parent === parent ) {
				const list = store.list( parent );
				const next =
					list[ list.indexOf( source.node ) + 1 ]?.id ?? null;
				if ( before === dragging.id || before === next ) {
					return null;
				}
			}
			return {
				target: row,
				parent,
				before,
				edge,
			};
		}
		side.addEventListener( 'dragover', ( event ) => {
			if ( panel !== 'Structure' || ! dragging ) {
				return;
			}
			clearMarker();
			const scroll = event.target.closest( '.oxilay-scroll' );
			if ( scroll ) {
				const rect = scroll.getBoundingClientRect();
				if ( event.clientY < rect.top + 28 ) {
					scroll.scrollTop -= 14;
				} else if ( event.clientY > rect.bottom - 28 ) {
					scroll.scrollTop += 14;
				}
			}
			const place = treePlace( event );
			if ( ! place ) {
				return;
			}
			event.preventDefault();
			event.dataTransfer.dropEffect = 'move';
			marker = place.target;
			marker.dataset.drop = place.edge;
		} );
		side.addEventListener( 'dragleave', ( event ) => {
			if ( ! side.contains( event.relatedTarget ) ) {
				clearMarker();
			}
		} );
		side.addEventListener( 'drop', ( event ) => {
			if ( ! dragging?.id || panel !== 'Structure' ) {
				return;
			}
			event.preventDefault();
			const place = treePlace( event ),
				id = dragging.id;
			finishDrag();
			if ( ! place ) {
				return;
			}
			selected = id;
			if (
				edit( {
					op: 'move',
					id,
					parent: place.parent,
					before: place.before,
				} )
			) {
				side.querySelector(
					'[data-node="' + CSS.escape( id ) + '"]'
				)?.scrollIntoView( {
					block: 'nearest',
				} );
				viewNode( id )?.scrollIntoView( {
					block: 'nearest',
				} );
			}
		} );
		function dropPlace( e ) {
			const target = e.target.closest( '[data-oxilay-node]' );
			if ( ! target ) {
				return {
					parent: null,
					before: null,
					target: root,
					edge: 'inside',
				};
			}
			const id = target.dataset.oxilayNode,
				found = store.index.get( id );
			if (
				! found ||
				( dragging.id && viewNode( dragging.id )?.contains( target ) )
			) {
				return null;
			}
			if ( found.node.type === 'tabs' ) {
				const trigger = e.target.closest( '[role=tab][data-tab]' );
				const area = e.target.closest( '[role=tabpanel]' );
				const panelId = trigger
					? found.node.children[ Number( trigger.dataset.tab ) ]?.id
					: area?.querySelector( ':scope > [data-oxilay-node]' )
							?.dataset.oxilayNode;
				const panelElement = viewNode( panelId );
				if ( panelElement ) {
					return {
						parent: panelId,
						before: null,
						target: panelElement,
						edge: 'inside',
					};
				}
			}
			if ( tabOwner( id ) ) {
				return { parent: id, before: null, target, edge: 'inside' };
			}
			const rect = target.getBoundingClientRect();
			const layout = canvas.defaultView.getComputedStyle(
				target.parentElement
			);
			let direction;
			if ( layout.display === 'grid' ) {
				if ( layout.gridAutoFlow.startsWith( 'column' ) ) {
					direction = 'column';
				} else {
					direction = 'row';
				}
			} else {
				direction = layout.flexDirection;
			}
			const row =
				target.parentElement.dataset.widget === 'container' &&
				direction.startsWith( 'row' );
			const size = Math.max( 1, row ? rect.width : rect.height );
			const offset = row ? e.clientX - rect.left : e.clientY - rect.top;
			const container = found.node.type === 'container';
			// Reserve a narrow rim for sibling insertion around an empty container.
			const rim =
				container && ! found.node.children.length
					? Math.min( 8, size / 8 )
					: size / 4;
			if ( container && offset >= rim && offset <= size - rim ) {
				return {
					parent: id,
					before: null,
					target,
					edge: 'inside',
				};
			}
			const secondHalf = offset >= size / 2;
			const insertAfter = direction.endsWith( 'reverse' )
				? ! secondHalf
				: secondHalf;
			const siblings = store.list( found.parent );
			const before = insertAfter
				? siblings[ siblings.indexOf( found.node ) + 1 ]?.id ?? null
				: id;
			let edge;
			if ( row ) {
				if ( secondHalf ) {
					edge = 'right';
				} else {
					edge = 'left';
				}
			} else if ( secondHalf ) {
				edge = 'after';
			} else {
				edge = 'before';
			}
			return {
				parent: found.parent,
				before,
				target,
				edge,
			};
		}
		function finishDrag() {
			canvas?.body.classList.remove( 'oxilay-dragging' );
			dragging = null;
			side.classList.remove( 'oxilay-moving' );
			clearMarker();
			empty?.classList.remove( 'dragging' );
		}
		let clipboard = null;
		const popup = el( 'div', {
			class: 'oxilay-context',
			hidden: true,
		} );
		app.append( popup );
		function closePopup() {
			popup.hidden = true;
		}
		document.addEventListener( 'pointerdown', ( event ) => {
			if ( ! popup.contains( event.target ) ) {
				closePopup();
			}
		} );
		function cloneElement( source ) {
			const clone = structuredClone( source );
			function renew( node ) {
				node.id = newId();
				node.cssId = '';
				node.children?.forEach( renew );
			}
			renew( clone );
			return clone;
		}
		function insertCopy( source, node, inside ) {
			const found = store.index.get( node.id );
			const parent =
				inside && [ 'tabs', 'container' ].includes( node.type )
					? destination( node.id )
					: found.parent;
			const siblings = store.list( parent );
			const before =
				parent !== found.parent
					? null
					: siblings[ siblings.indexOf( node ) + 1 ]?.id ?? null;
			const block = cloneElement( source );
			if (
				edit( {
					op: 'add',
					block,
					parent,
					before,
				} )
			) {
				inspect( block.id );
			}
		}
		function duplicate( node ) {
			insertCopy( node, node, false );
		}
		function copy( node ) {
			clipboard = structuredClone( node );
		}
		function replaceContent( blocks ) {
			const ok = edit( {
				op: 'replace',
				value: {
					document: { version: 2, blocks },
					settings: store.pageSettings(),
					rules: store.rules,
				},
			} );
			if ( ok ) {
				openPanel( 'Elements' );
			}
			return ok;
		}
		window.OxilayAssistant?.connect( {
			context: () => ( {
				device,
				panel,
				selectedType: store.index.get( selected )?.node.type,
			} ),
			insert( blocks, inside ) {
				if ( ! blocks?.length ) {
					return false;
				}
				const target = inside
					? store.index.get( selected )?.node
					: null;
				if ( inside && target?.type !== 'container' ) {
					return false;
				}
				const all = structuredClone( store.blocks );
				const additions = structuredClone( blocks );
				const used = new Set();
				const anchors = new Map();
				let destinationList = all;
				function walk( nodes, visit ) {
					for ( const node of nodes ) {
						visit( node );
						if ( node.children ) {
							walk( node.children, visit );
						}
					}
				}
				walk( all, ( node ) => {
					if ( node.cssId ) {
						used.add( node.cssId );
					}
					if ( node.id === target?.id ) {
						destinationList = node.children;
					}
				} );
				walk( additions, ( node ) => {
					node.id = newId();
					if ( node.cssId ) {
						const original = node.cssId;
						let suffix = 2;
						while ( used.has( node.cssId ) ) {
							node.cssId = original + '-' + suffix++;
						}
						used.add( node.cssId );
						if ( ! anchors.has( '#' + original ) ) {
							anchors.set( '#' + original, '#' + node.cssId );
						}
					}
				} );
				function relink( props ) {
					for ( const [ key, value ] of Object.entries( props ) ) {
						if ( typeof value === 'object' && value ) {
							relink( value );
						} else if ( key === 'url' && anchors.has( value ) ) {
							props[ key ] = anchors.get( value );
						}
					}
				}
				walk( additions, ( node ) => relink( node.props ) );
				destinationList.push( ...additions );
				if ( ! replaceContent( all ) ) {
					return false;
				}
				inspect( additions[ 0 ].id );
				notify( 'Template inserted. Undo to remove it.' );
				return true;
			},
		} );
		function exportBlocks( blocks ) {
			const text = JSON.stringify( {
				oxilay: 1,
				site: cfg.siteKey,
				blocks,
			} );
			if ( ! navigator.clipboard?.writeText ) {
				transferDialog( text );
				return;
			}
			navigator.clipboard
				.writeText( text )
				.then( () =>
					notify(
						'Copied. Use Paste from other site on the destination site.'
					)
				)
				.catch( () => transferDialog( text ) );
		}
		function transferDialog( text = '' ) {
			const title = text ? 'Copy to other site' : 'Paste from other site';
			const input = el( 'textarea', {
				'aria-label': 'Oxilay content',
				rows: 6,
				placeholder: 'Paste Oxilay content here',
			} );
			input.value = text;
			input.readOnly = !! text;
			const note = el(
				'p',
				{ role: 'status' },
				text
					? 'Copy this text and paste it in the destination editor.'
					: 'Elements will be added at the end. Choose local images and menus again when transferring between sites.'
			);
			const dialog = el(
				'dialog',
				{ class: 'oxilay-finder oxilay-transfer', 'aria-label': title },
				el( 'strong', {}, title ),
				note,
				input
			);
			const close = button( text ? 'Done' : 'Cancel', () =>
				dialog.close()
			);
			const apply = button( 'Insert content', async () => {
				apply.disabled = true;
				try {
					const data = JSON.parse( input.value );
					if (
						data.oxilay !== 1 ||
						! Array.isArray( data.blocks ) ||
						! data.blocks.length
					) {
						throw Error( 'Paste content copied from Oxilay.' );
					}
					const result = await api( cfg.render, {
						blocks: data.blocks,
						validateOnly: true,
					} );
					if ( ! dialog.open ) {
						return;
					}
					const blocks = result.blocks.map( cloneElement );
					function clean( nodes ) {
						for ( const block of nodes ) {
							const def = cfg.widgets[ block.type ];
							if ( ! def ) {
								throw Error( 'Missing widget: ' + block.type );
							}
							if ( data.site !== cfg.siteKey ) {
								function local( props, schemas ) {
									for ( const [
										key,
										schema,
									] of Object.entries( schemas ) ) {
										if (
											[ 'image', 'menu' ].includes(
												schema.kind
											)
										) {
											props[ key ] = 0;
										}
										if ( schema.kind === 'gallery' ) {
											props[ key ] = [];
										}
										if ( schema.kind === 'items' ) {
											for ( const item of props[ key ] ||
												[] ) {
												local( item, schema.options );
											}
										}
									}
								}
								local( block.props, def.fields );
								for ( const parts of Object.values(
									block.style
								) ) {
									for ( const states of Object.values(
										parts
									) ) {
										for ( const values of Object.values(
											states
										) ) {
											if (
												values[
													'background-image'
												]?.startsWith( 'media:' )
											) {
												delete values[
													'background-image'
												];
											}
										}
									}
								}
							}
							if ( block.children ) {
								clean( block.children );
							}
						}
					}
					clean( blocks );
					if ( replaceContent( [ ...store.blocks, ...blocks ] ) ) {
						dialog.close();
					}
				} catch ( error ) {
					note.textContent =
						error instanceof SyntaxError
							? 'Invalid clipboard data. Use Copy to other site.'
							: error.message;
				} finally {
					apply.disabled = false;
				}
			} );
			dialog.append(
				el(
					'div',
					{ class: 'oxilay-row' },
					close,
					...( text ? [] : [ apply ] )
				)
			);
			app.append( dialog );
			dialog.onclose = () => dialog.remove();
			dialog.showModal();
			input.focus();
			input.select();
		}
		function pasteStyle( node ) {
			if ( clipboard?.type !== node.type ) {
				notify(
					'Copy an element of the same type to paste its style.',
					true
				);
				return;
			}
			edit(
				{
					op: 'set',
					id: node.id,
					key: 'style',
					value: structuredClone( clipboard.style ),
				},
				true
			);
		}
		function rename( node ) {
			revealParents( store.index.get( node.id )?.parent );
			openPanel( 'Structure' );
			treeWindow?.reveal( node.id );
			const row = side.querySelector(
				'[data-node="' + CSS.escape( node.id ) + '"]'
			);
			if ( ! row ) {
				return;
			}
			const input = el( 'input', {
				type: 'text',
				class: 'oxilay-rename',
				maxlength: 80,
				'aria-label': 'Element name',
				placeholder: cfg.widgets[ node.type ]?.label || node.type,
			} );
			input.value = node.name || widgetLabel( node );
			let done = false;
			const finish = ( cancel ) => {
				if ( done ) {
					return;
				}
				done = true;
				const value = input.value.trim();
				if ( ! cancel && value !== widgetLabel( node ) ) {
					edit(
						{
							op: 'set',
							id: node.id,
							key: 'name',
							value,
						},
						true
					);
				} else {
					input.replaceWith( row );
				}
			};
			input.onblur = () => finish( false );
			input.onkeydown = ( e ) => {
				if ( e.key === 'Enter' || e.key === 'Escape' ) {
					e.preventDefault();
					finish( e.key === 'Escape' );
				}
			};
			row.replaceWith( input );
			input.focus();
			input.select();
		}
		function showContext( event, node ) {
			event.preventDefault();
			if ( ! node ) {
				closeMenu();
			} else if ( panel === 'Edit' && selected !== node.id ) {
				inspect( node.id );
			} else {
				selectNode( node.id );
				if ( panel === 'Structure' ) {
					sidebar();
				}
			}
			const action = ( name, run, disabled = false ) =>
				button(
					name,
					() => {
						closePopup();
						run();
					},
					{
						disabled,
					}
				);
			if ( ! node ) {
				popup.replaceChildren(
					action( 'Add element', chooseAtEnd ),
					action(
						'Copy all content',
						() => exportBlocks( store.blocks ),
						! store.blocks.length
					),
					action(
						'Paste',
						() => {
							const block = cloneElement( clipboard );
							if (
								edit( {
									op: 'add',
									block,
									parent: null,
									before: null,
								} )
							) {
								inspect( block.id );
							}
						},
						! clipboard
					),
					action( 'Paste from other site', () => transferDialog() ),
					action(
						'Delete all content',
						() => {
							if (
								OxilayUI.confirmAction(
									'Delete all elements in this document? You can undo before leaving the editor.'
								)
							) {
								replaceContent( [] );
							}
						},
						! store.blocks.length
					)
				);
			} else {
				popup.replaceChildren(
					action( 'Edit ' + widgetLabel( node ), () =>
						inspect( node.id )
					),
					action( 'Rename', () => rename( node ) ),
					action( 'Duplicate', () => duplicate( node ) ),
					action( 'Copy', () => copy( node ) ),
					action( 'Copy to other site', () =>
						exportBlocks( [ node ] )
					),
					action(
						'Paste',
						() => insertCopy( clipboard, node, true ),
						! clipboard
					),
					action(
						'Paste style',
						() => pasteStyle( node ),
						! clipboard || clipboard.type !== node.type
					),
					action( 'Reset style', () =>
						edit(
							{
								op: 'set',
								id: node.id,
								key: 'style',
								value: {},
							},
							true
						)
					),
					action( 'Structure', () => openPanel( 'Structure' ) ),
					action( 'Delete', () =>
						edit( {
							op: 'remove',
							id: node.id,
						} )
					)
				);
			}
			if ( node && tabOwner( node.id ) ) {
				for ( const option of popup.children ) {
					if (
						[ 'Rename', 'Duplicate', 'Delete' ].includes(
							option.textContent
						)
					) {
						option.remove();
					}
				}
				popup.prepend(
					action( 'Manage tabs', () =>
						inspect( tabOwner( node.id ).id )
					)
				);
			}
			popup.hidden = false;
			const rect = frame.getBoundingClientRect();
			const scale = rect.width / frame.offsetWidth;
			const inside = event.target.ownerDocument === canvas;
			const x = inside
				? rect.left + event.clientX * scale
				: event.clientX;
			const y = inside ? rect.top + event.clientY * scale : event.clientY;
			popup.style.left =
				Math.max(
					0,
					Math.min( x, innerWidth - popup.offsetWidth - 8 )
				) + 'px';
			popup.style.top =
				Math.max(
					0,
					Math.min( y, innerHeight - popup.offsetHeight - 8 )
				) + 'px';
			popup.querySelector( 'button' ).focus();
		}
		function actionHistory() {
			const box = el( 'div', {
				class: 'oxilay-section',
			} );
			const current = store.undoStack.length;
			const actions = [
				...store.undoStack,
				...store.redoStack.slice().reverse(),
			];
			function jump( index ) {
				while ( store.undoStack.length !== index ) {
					const count = store.undoStack.length;
					history( index > count );
					if ( store.undoStack.length === count ) {
						break;
					}
				}
			}
			const names = {
				replace: 'Restored version',
				rules: 'Display conditions',
				remove: 'Added',
				add: 'Deleted',
				set: 'Edited',
				panels: 'Edited tabs',
				move: 'Moved',
				page: 'Page settings',
			};
			const items = actions.map( ( cmd, i ) => {
				const node = cmd.block || store.index.get( cmd.id )?.node;
				const type =
					cfg.widgets[ node?.type ]?.label || cmd.key || 'element';
				const op =
					i < current
						? cmd.op
						: {
								add: 'remove',
								remove: 'add',
						  }[ cmd.op ] || cmd.op;
				return [ 'replace', 'rules' ].includes( op )
					? names[ op ]
					: names[ op ] + ' · ' + type;
			} );
			[ 'Opened editor', ...items ].forEach( ( name, index ) => {
				box.append(
					button( name, () => jump( index ), {
						class: 'oxilay-tree-node',
						'aria-pressed': index === current,
					} )
				);
			} );
			return box;
		}
		function finder() {
			closeMenu();
			if ( app.querySelector( '.oxilay-finder' ) ) {
				return;
			}
			const fieldName = el( 'input', {
				type: 'search',
				placeholder: 'Find an element or editor action…',
				'aria-label': 'Find in editor',
			} );
			const results = el( 'div', {
				class: 'oxilay-find-results',
			} );
			const dialog = el(
				'dialog',
				{
					class: 'oxilay-finder',
					'aria-label': 'Find & shortcuts',
				},
				el(
					'header',
					{},
					fieldName,
					tool( 'Close search', 'xmark', () => dialog.close() )
				),
				results,
				el(
					'small',
					{},
					'↑ ↓ Navigate   ·   Enter Choose   ·   Esc Close'
				)
			);
			const commands = [
				[ 'Elements', showElements ],
				[ 'Structure', () => openPanel( 'Structure' ) ],
				[
					settings ? 'Page Settings' : 'Conditions',
					() =>
						openPanel( settings ? 'Page Settings' : 'Conditions' ),
				],
				[ 'Live Preview', openLivePreview ],
				[ 'Saved versions', versions ],
				[ 'User Preferences', () => openPanel( 'User Preferences' ) ],
				[ 'Save draft', () => save( 'draft' ), 'Ctrl / ⌘ S' ],
				[ 'Undo', () => history( false ), 'Ctrl / ⌘ Z' ],
				[ 'Redo', () => history( true ), 'Ctrl / ⌘ Shift Z' ],
			];
			if ( cfg.designEndpoint ) {
				commands.push( [
					'Site Settings',
					() => openPanel( 'Site Settings' ),
				] );
			}
			if ( selected ) {
				const node = store.index.get( selected )?.node;
				if ( node && clipboard?.type === node.type ) {
					commands.unshift( [
						'Paste style',
						() => pasteStyle( node ),
						'Ctrl / ⌘ Shift V',
					] );
				}
				if ( node ) {
					commands.unshift(
						[
							'Find a control',
							() => {
								inspect( node.id );
								side.querySelector(
									'.ox-control-finder input'
								)?.focus();
							},
						],
						[ 'Rename element', () => rename( node ), 'F2' ],
						[
							'Duplicate element',
							() => duplicate( node ),
							'Ctrl / ⌘ D',
						]
					);
				}
			}
			for ( const { node } of store.index.values() ) {
				const title = node.props?.text || node.props?.title;
				commands.push( [
					widgetLabel( node ) +
						( typeof title === 'string'
							? ' · ' +
							  title.replace( /<[^>]+>/g, '' ).slice( 0, 64 )
							: '' ),
					() => {
						inspect( node.id );
						viewNode( node.id )?.scrollIntoView( {
							block: 'center',
						} );
					},
					'Element',
				] );
			}
			function draw() {
				results.replaceChildren();
				for ( const [ name, run, key ] of commands ) {
					if (
						! name
							.toLowerCase()
							.includes( fieldName.value.trim().toLowerCase() )
					) {
						continue;
					}
					const item = button( el( 'span', {}, name ), () => {
						dialog.close();
						run();
					} );
					if ( key ) {
						item.append( el( 'small', {}, key ) );
					}
					results.append( item );
					if ( results.childElementCount === 60 ) {
						break;
					}
				}
				if ( ! results.childElementCount ) {
					results.append( el( 'p', {}, 'No matches' ) );
				}
			}
			fieldName.oninput = draw;
			dialog.onkeydown = ( e ) => {
				e.stopPropagation();
				const list = [
					fieldName,
					...results.querySelectorAll( 'button' ),
				];
				if ( e.key === 'Enter' && e.target === fieldName ) {
					e.preventDefault();
					list[ 1 ]?.click();
				}
				if ( [ 'ArrowDown', 'ArrowUp' ].includes( e.key ) ) {
					e.preventDefault();
					list[
						( list.indexOf( e.target ) +
							( e.key === 'ArrowDown' ? 1 : -1 ) +
							list.length ) %
							list.length
					].focus();
				}
			};
			dialog.onclose = () => dialog.remove();
			app.append( dialog );
			draw();
			dialog.showModal();
			fieldName.focus();
		}
		// Reserve this shortcut only inside the builder. The WP command palette
		// listens for the same key in wp-admin.
		window.addEventListener(
			'keydown',
			( e ) => {
				if (
					! ( e.ctrlKey || e.metaKey ) ||
					e.key.toLowerCase() !== 'k' ||
					( ! app.contains( e.target ) && e.target !== document.body )
				) {
					return;
				}
				e.preventDefault();
				e.stopImmediatePropagation();
				finder();
			},
			true
		);
		function keydown( e ) {
			if ( ( e.ctrlKey || e.metaKey ) && e.key.toLowerCase() === 'k' ) {
				e.preventDefault();
				e.stopPropagation();
				finder();
				return;
			}
			if ( e.key === 'Escape' ) {
				closePopup();
			}
			if ( ( e.ctrlKey || e.metaKey ) && e.key.toLowerCase() === 's' ) {
				e.preventDefault();
				e.target.blur?.();
				if ( panel === 'Site Settings' ) {
					if ( siteDirty ) {
						checkpoint().then( ( ok ) => {
							if ( ok ) {
								notify(
									'Local copy saved. Use Save site settings to apply.'
								);
							}
						} );
					}
				} else {
					save( 'draft' );
				}
				return;
			}
			if (
				e.target.closest(
					'input,textarea,select,[contenteditable=true],.oxilay-popover'
				) ||
				preview
			) {
				return;
			}
			if ( ( e.ctrlKey || e.metaKey ) && e.key.toLowerCase() === 'z' ) {
				e.preventDefault();
				history( e.shiftKey );
				return;
			}
			const node = store.index.get( selected )?.node;
			if (
				node &&
				[ 'Structure', 'Elements', 'Edit' ].includes( panel )
			) {
				if ( e.key === 'F2' ) {
					e.preventDefault();
					rename( node );
					return;
				}
				if ( e.key === 'Delete' ) {
					e.preventDefault();
					edit( {
						op: 'remove',
						id: selected,
					} );
					return;
				}
				if ( e.ctrlKey || e.metaKey ) {
					const key = e.key.toLowerCase();
					if ( key === 'd' ) {
						e.preventDefault();
						duplicate( node );
						return;
					}
					if ( key === 'c' ) {
						e.preventDefault();
						copy( node );
						return;
					}
					if ( key === 'v' && e.shiftKey ) {
						e.preventDefault();
						pasteStyle( node );
						return;
					}
					if ( key === 'v' && clipboard ) {
						e.preventDefault();
						insertCopy( clipboard, node, true );
						return;
					}
				}
			}
			if (
				panel === 'Structure' &&
				selected &&
				e.altKey &&
				e.key.startsWith( 'Arrow' )
			) {
				e.preventDefault();
				move(
					selected,
					{
						ArrowUp: 'up',
						ArrowDown: 'down',
						ArrowRight: 'in',
						ArrowLeft: 'out',
					}[ e.key ]
				);
			}
		}
		function canvasTools() {
			// Kept outside the content tree so controls never become flex items or get saved.
			const doc = canvas;
			const win = doc.defaultView;
			const parent = tool( 'Edit parent container', 'parent', () =>
				inspect( store.index.get( selected ).parent )
			);
			const bar = el(
				'div',
				{
					class: 'oxilay-canvas-tools',
					role: 'toolbar',
					'aria-label': 'Selected element',
					hidden: true,
				},
				parent,
				tool( 'Add elements', 'plus', showElements ),
				tool( 'Edit element', 'edit', () => inspect( selected ) ),
				tool( 'Duplicate element', 'duplicate', () =>
					duplicate( store.index.get( selected ).node )
				),
				tool( 'Delete element', 'remove', () =>
					edit( {
						op: 'remove',
						id: selected,
					} )
				)
			);
			doc.body.append( bar );
			let observed = null;
			const resize = new win.ResizeObserver( place );
			function place() {
				if ( doc !== canvas ) {
					return;
				}
				const node =
					panel === 'Edit' && ! preview && selected
						? viewNode( selected )
						: null;
				if ( observed !== node ) {
					resize.disconnect();
					if ( node ) {
						resize.observe( node );
					}
					observed = node;
				}
				const box = node?.getBoundingClientRect();
				bar.hidden =
					! box ||
					box.bottom <= 0 ||
					box.top >= win.innerHeight ||
					! box.width;
				if ( bar.hidden ) {
					return;
				}
				parent.hidden = ! store.index.get( selected )?.parent;
				for ( const item of [ ...bar.children ].slice( -2 ) ) {
					item.hidden = !! tabOwner( selected );
				}
				const x =
					node.dataset.widget === 'container'
						? ( box.left + box.right - bar.offsetWidth ) / 2
						: box.right - bar.offsetWidth;
				bar.style.left =
					Math.max(
						0,
						Math.min(
							x,
							doc.documentElement.clientWidth - bar.offsetWidth
						)
					) + 'px';
				bar.style.top =
					Math.max( 0, box.top - bar.offsetHeight ) + 'px';
			}
			positionTools = place;
			win.addEventListener( 'scroll', place, true );
			win.addEventListener( 'resize', place );
			place();
		}
		function inlineHeading( event ) {
			const title = event.target.closest(
				'[data-widget="heading"] > [data-part="title"]'
			);
			if (
				preview ||
				! title ||
				! root.contains( title ) ||
				title.isContentEditable
			) {
				return;
			}
			const wrapper = title.parentElement;
			const node = store.index.get( wrapper.dataset.oxilayNode )?.node;
			if ( ! node ) {
				return;
			}
			const text = title.querySelector( 'a' ) || title;
			const original = text.textContent;
			wrapper.draggable = false;
			text.contentEditable = 'plaintext-only';
			text.focus();
			canvas.getSelection().selectAllChildren( text );
			text.onkeydown = ( e ) => {
				if ( e.key === 'Enter' || e.key === 'Escape' ) {
					e.preventDefault();
					if ( e.key === 'Escape' ) {
						text.textContent = original;
					}
					text.blur();
				}
			};
			text.onblur = () => {
				text.removeAttribute( 'contenteditable' );
				text.onkeydown = text.onblur = null;
				wrapper.draggable = true;
				if (
					original !== text.textContent &&
					store.index.has( node.id )
				) {
					setProp( node, 'text', text.textContent, true );
				}
			};
		}
		function bindCanvas() {
			canvasTools();
			canvas.addEventListener( 'dblclick', inlineHeading );
			canvas.addEventListener( 'pointerdown', () => {
				closeMenu();
				closePopup();
				OxilayDesign.closePopover();
			} );
			canvas.addEventListener( 'contextmenu', ( event ) => {
				const target = event.target.closest( '[data-oxilay-node]' );
				if ( preview || ! target || ! root.contains( target ) ) {
					return;
				}
				const found = store.index.get( target.dataset.oxilayNode );
				if ( found ) {
					showContext( event, found.node );
				}
			} );
			canvas.addEventListener(
				'click',
				( e ) => {
					if ( e.target.isContentEditable ) {
						return;
					}
					const node = e.target.closest( '[data-oxilay-node]' );
					if ( e.target.closest( 'a' ) ) {
						e.preventDefault();
					}
					if (
						! node ||
						! root.contains( node ) ||
						! store.index.has( node.dataset.oxilayNode )
					) {
						return;
					}
					if ( ! preview ) {
						const interactive =
							e.target.closest(
								'[data-tab],[data-step],[data-goto],[data-play],[data-part=toggle],[data-part=indicator],summary'
							) &&
							[
								'tabs',
								'accordion',
								'carousel',
								'navigation',
							].includes( node.dataset.widget );
						if ( interactive ) {
							if (
								selected !== node.dataset.oxilayNode ||
								panel !== 'Edit'
							) {
								inspect( node.dataset.oxilayNode );
							}
							return;
						}
						e.preventDefault();
						e.stopImmediatePropagation();
						if ( e.target.closest( '.oxilay-insert button' ) ) {
							selectNode( node.dataset.oxilayNode );
							searchText = '';
							showElements();
						} else {
							inspect( node.dataset.oxilayNode );
						}
					} else if ( e.target.closest( 'a' ) ) {
						e.preventDefault();
					}
				},
				true
			);
			canvas.addEventListener( 'submit', ( e ) => e.preventDefault() );
			canvas.addEventListener( 'dragstart', startDrag );
			canvas.addEventListener( 'dragover', ( e ) => {
				clearMarker();
				if ( ! dragging || preview || ! root.contains( e.target ) ) {
					return;
				}
				const tabTarget = e.target.closest( '[role=tab][data-tab]' );
				if (
					tabTarget &&
					tabTarget.getAttribute( 'aria-selected' ) !== 'true'
				) {
					tabTarget.dispatchEvent(
						new canvas.defaultView.CustomEvent(
							'oxilay-select-tab',
							{ bubbles: true }
						)
					);
				}
				const place = dropPlace( e );
				if ( ! place ) {
					return;
				}
				e.preventDefault();
				e.dataTransfer.dropEffect = dragging.type ? 'copy' : 'move';
				marker = place.target;
				marker.dataset.drop = place.edge;
			} );
			canvas.addEventListener( 'dragleave', ( e ) => {
				if ( ! root.contains( e.relatedTarget ) ) {
					clearMarker();
				}
			} );
			canvas.addEventListener( 'drop', ( e ) => {
				e.preventDefault();
				const place =
					dragging &&
					! preview &&
					root.contains( e.target ) &&
					dropPlace( e );
				if ( place ) {
					const { parent, before } = place;
					if ( dragging.type ) {
						add( dragging.type, parent, before );
					} else {
						edit( {
							op: 'move',
							id: dragging.id,
							parent,
							before,
						} );
					}
				}
				finishDrag();
			} );
			canvas.addEventListener( 'dragend', finishDrag );
			canvas.addEventListener( 'keydown', keydown );
		}
		function submitPreview( target, owner = document ) {
			const article =
				model.location === 'single' &&
				cfg.entries.find( ( entry ) => entry.id === context );
			const url = new URL( article?.url || cfg.canvas );
			if ( url.origin !== window.location.origin ) {
				throw Error(
					'The preview must share the editor’s site origin.'
				);
			}
			if ( model.location === '404' ) {
				url.searchParams.set( 'name', 'oxilay-not-found-' + cfg.id );
			}
			url.searchParams.set( 'oxilay_canvas', cfg.id );
			const form = el( 'form', {
				method: 'post',
				action: url.href,
				target,
				hidden: true,
			} );
			const payload = {
				document: store.document(),
				settings: store.pageSettings(),
			};
			if ( siteDirty ) {
				payload.design = cfg.design.values;
			}
			if ( cfg.palettePreview ) {
				payload.palette = cfg.palettePreview;
			}
			form.append(
				el( 'input', {
					type: 'hidden',
					name: 'oxilay_token',
					value: cfg.previewToken,
				} ),
				el( 'input', {
					type: 'hidden',
					name: 'oxilay_snapshot',
					value: JSON.stringify( payload ),
				} )
			);
			owner.body.append( form );
			form.submit();
			form.remove();
		}
		async function reloadCanvas() {
			clearTimeout( pageTimer );
			const generation = ++canvasGeneration,
				revisionAtLoad = serial;
			const next = el( 'iframe', {
				name: 'oxilay-preview-' + generation,
				title: 'Page canvas',
			} );
			next.style.visibility = 'hidden';
			const scrollY = canvas?.defaultView?.scrollY ?? 0;
			stage.append( next );
			fit( next );
			try {
				const loaded = new Promise( ( resolve, reject ) => {
					next.onload = () => {
						try {
							if (
								next.contentWindow.location.href !==
								'about:blank'
							) {
								resolve();
							}
						} catch {
							reject(
								Error(
									'The preview must share the editor’s site origin.'
								)
							);
						}
					};
					next.onerror = () =>
						reject( Error( 'The page preview could not load.' ) );
				} );
				submitPreview( next.name );
				let timer;
				try {
					await Promise.race( [
						loaded,
						new Promise( ( _, reject ) => {
							timer = setTimeout(
								() =>
									reject(
										Error( 'Page preview timed out.' )
									),
								30000
							);
						} ),
					] );
				} finally {
					clearTimeout( timer );
				}
				if ( generation !== canvasGeneration ) {
					next.remove();
					return;
				}
				if ( revisionAtLoad !== serial ) {
					next.remove();
					return reloadCanvas();
				}
				const doc = next.contentDocument,
					content = doc?.querySelector( '#oxilay-root' );
				if ( ! content ) {
					throw Error(
						'This template does not render the editable content. Choose a different page layout or preview article.'
					);
				}
				window.Oxilay.mountStyles( doc );
				applyPalette( doc );
				live.syncPage( doc );
				live.apply( ( tree ) => applyPalette( tree.ownerDocument ) );
				const sheet = doc.createElement( 'link' );
				sheet.rel = 'stylesheet';
				sheet.href = cfg.canvasCss;
				doc.head.append( sheet );
				frame.remove();
				frame = next;
				canvas = doc;
				root = content;
				frames.clear();
				decorate( root );
				canvas.body.classList.toggle( 'editing', ! preview );
				selectNode( selected );
				bindCanvas();
				syncEmptyState();
				previewState();
				if ( notice.dataset.kind === 'preview' ) {
					notice.hidden = true;
				}
				frame.style.visibility = '';
				fit();
				canvas.defaultView.scrollTo( 0, scrollY );
			} catch ( error ) {
				next.remove();
				if ( generation === canvasGeneration && notice.hidden ) {
					message(
						'Preview unavailable',
						error.message,
						[
							button( 'Retry preview', () => {
								notice.hidden = true;
								reloadCanvas();
							} ),
						],
						'preview'
					);
				}
			}
		}
		// A text field commits on blur, just before the toolbar receives its click.
		app.addEventListener( 'input', ( event ) => {
			if (
				! event.target.closest( '.oxilay-sidebar,.oxilay-popover' ) ||
				event.target.closest( '.oxilay-layout-controls' )
			) {
				return;
			}
			if (
				event.target.matches(
					'input:not([type=search]),textarea,[contenteditable=true]'
				)
			) {
				pendingField = event.target;
			}
			if ( panel === 'Site Settings' && ! designSaving ) {
				side.querySelectorAll( '.oxilay-site-actions button' ).forEach(
					( btn ) => {
						btn.disabled = false;
					}
				);
			}
			if (
				panel !== 'Site Settings' &&
				event.target.closest(
					'.oxilay-section,.oxilay-popup-fields'
				) &&
				! saving
			) {
				toolbar.querySelector( '.oxilay-primary' ).disabled = false;
			}
		} );
		app.addEventListener( 'change', ( e ) => {
			if ( e.target === pendingField ) {
				pendingField = null;
			}
		} );
		app.addEventListener( 'focusout', ( e ) => {
			if ( e.target === pendingField ) {
				pendingField = null;
			}
		} );
		side.addEventListener( 'dragstart', startDrag );
		side.addEventListener( 'dragend', finishDrag );
		document.addEventListener( 'keydown', keydown );
		await reloadCanvas();
		updateToolbar();
		if ( cfg.initialPanel === 'versions' ) {
			versions();
		} else {
			sidebar();
		}
		app.querySelector( '.oxilay-loader' )?.remove();
		try {
			Oxilay.hooks.doAction( 'oxilay.editorReady', cfg.id );
		} catch ( error ) {
			message( 'An addon failed to start', error.message );
		}
		checkRecovery();
		window.addEventListener( 'beforeunload', ( e ) => {
			if (
				! leaving &&
				( dirty ||
					siteDirty ||
					pendingField?.isConnected ||
					canvas?.activeElement?.isContentEditable )
			) {
				e.preventDefault();
				e.returnValue = '';
			}
		} );
	} catch ( e ) {
		app.replaceChildren(
			el(
				'div',
				{
					class: 'oxilay-loader',
				},
				el(
					'div',
					{
						role: 'alert',
					},
					el( 'p', {}, 'Could not open Oxilay. ' + e.message ),
					button( 'Retry', () => location.reload() ),
					el(
						'a',
						{
							href: cfg.exit,
						},
						' Back to WordPress'
					)
				)
			)
		);
	}
} )();
