/* global OxilayUI, oxilayConfig */
window.OxilayDesign = ( () => {
	const { el, button, label, select, icon, contentField } = OxilayUI;
	const config = oxilayConfig;
	const kinds = Object.assign( {}, ...Object.values( config.controls ) );
	const folds = new Map();
	const sides = [ 'top', 'right', 'bottom', 'left' ];
	const units = [ 'px', '%', 'em', 'rem', 'vw', 'vh', 'ch' ];
	const palette = [ 'primary', 'secondary', 'text', 'accent' ];
	const paletteOptions = {
		default: 'Site default',
		light: 'Light',
		dark: 'Dark',
	};
	const paletteIcons = {
		default: 'circle-half-stroke',
		light: 'sun',
		dark: 'moon',
	};
	function activeColor( id, light ) {
		const values = config.design.values;
		const mode = config.palettePreview || values.colorMode;
		const dark =
			mode === 'dark' ||
			( mode === 'system' &&
				matchMedia( '(prefers-color-scheme: dark)' ).matches );
		return dark ? values.darkColors?.[ id ] || light : light;
	}
	function previewChoices( change ) {
		const group = choices(
			paletteOptions,
			config.palettePreview || 'default',
			change,
			'Preview colors'
		);
		for ( const option of group.children ) {
			option.setAttribute(
				'aria-label',
				'Preview ' + paletteOptions[ option.value ].toLowerCase()
			);
			option.prepend( icon( paletteIcons[ option.value ] ) );
		}
		group.classList.add( 'oxilay-mode-options' );
		return group;
	}
	function colorPair(
		id,
		name,
		title,
		action,
		light,
		commit,
		update,
		isCustom = false
	) {
		let dark = config.design.values.darkColors?.[ id ] || '';
		const restore = button(
			icon( 'undo' ),
			() => {
				setDark( '' );
				night.querySelector( '[type=text]' ).focus();
			},
			{
				class: 'oxilay-reset',
				title: 'Use light value',
				'aria-label': 'Reset ' + name + ' dark',
			}
		);
		const day = colors(
			isCustom ? 'Custom color value' : name,
			light,
			( next ) => {
				light = next;
				commit( next );
				refresh();
			},
			false,
			{
				hexOnly: isCustom,
				required: isCustom,
				pickerLabel: isCustom ? 'Custom color picker' : null,
			}
		);
		const night = colors( name + ' dark', dark, setDark, false, {
			hexOnly: true,
		} );
		function setDark( value ) {
			dark = value;
			const entries = {
				...config.design.values.darkColors,
			};
			if ( value ) {
				entries[ id ] = value;
			} else {
				delete entries[ id ];
			}
			update(
				'darkColors',
				Object.keys( entries ).length ? entries : []
			);
			refresh();
		}
		function refresh() {
			restore.hidden = ! dark;
			const text = night.querySelector( '[type=text]' );
			text.value = dark;
			text.placeholder = light;
			text.setCustomValidity( '' );
			paintSwatch(
				night.querySelector( 'button' ),
				dark || light,
				! dark
			);
		}
		refresh();
		return el(
			'div',
			{
				class: 'oxilay-color-pair',
			},
			el(
				'div',
				{
					class: 'oxilay-pair-name',
				},
				title,
				action,
				restore
			),
			day,
			night
		);
	}
	function colorLibrary( update, preview ) {
		const values = config.design.values;
		const mode = select(
			{
				light: 'Light',
				dark: 'Dark',
				system: 'System',
			},
			values.colorMode || 'light',
			( value ) => update( 'colorMode', value ),
			{
				'aria-label': 'Site color mode',
			}
		);
		const heading = ( key ) =>
			el(
				'span',
				{},
				icon( paletteIcons[ key ] ),
				paletteOptions[ key ]
			);
		return el(
			'div',
			{
				class: 'oxilay-color-library',
			},
			OxilayUI.fieldRow( 'Site color mode', mode ),
			el(
				'span',
				{
					class: 'oxilay-caption',
				},
				'Preview only'
			),
			previewChoices( preview ),
			el(
				'p',
				{},
				'System follows the visitor’s device. Empty Dark values use Light.'
			),
			el(
				'div',
				{
					class: 'oxilay-pair-head',
				},
				heading( 'light' ),
				heading( 'dark' )
			),
			...palette.map( ( id ) => {
				const name = label( id );
				const reset = button( icon( 'undo' ), () => update( id, '' ), {
					class: 'oxilay-reset',
					title: 'Reset Light',
					'aria-label': 'Reset ' + name,
				} );
				return colorPair(
					id,
					name,
					el( 'span', {}, name ),
					reset,
					values[ id ],
					( next ) => update( id, next ),
					update
				);
			} ),
			customList(
				'color',
				( entries ) => update( 'custom', entries ),
				update
			)
		);
	}
	const custom = ( type ) =>
		Object.entries( config.design.values.custom || {} ).filter(
			( [ , entry ] ) => entry.type === type
		);
	const reference = ( id, entry ) =>
		'var(--oxilay-' + entry.type + '-' + id + ',' + entry.value + ')';
	const resolve = ( value ) => {
		const match =
			/^var\(--oxilay-(color|font|size)-(g[a-f0-9]{16}),([^)]+)\)$/.exec(
				value
			);
		if ( ! match ) {
			return null;
		}
		const [ , type, id, fallback ] = match;
		const item = config.design.values.custom?.[ id ];
		const light = item?.value || fallback;
		return {
			type,
			id,
			name: item?.name || 'Unlinked',
			value: type === 'color' ? activeColor( id, light ) : light,
		};
	};
	function customList( type, update, updateDesign ) {
		const list = el( 'div', {
			class: 'oxilay-global-list',
		} );
		const add = button(
			'Add ' + type,
			() => {
				const id =
					'g' +
					Array.from(
						crypto.getRandomValues( new Uint8Array( 8 ) ),
						( b ) => b.toString( 16 ).padStart( 2, '0' )
					).join( '' );
				const name =
					'New ' + type + ' ' + ( custom( type ).length + 1 );
				const entry = {
					type,
					name,
					value: {
						color: '#eb5b25',
						font: 'system-ui',
						size: '16px',
					}[ type ],
				};
				update( {
					...config.design.values.custom,
					[ id ]: entry,
				} );
				const node = append( id, entry );
				node.focus();
				node.select();
			},
			{
				class: 'oxilay-add-global',
			}
		);
		add.prepend( icon( 'plus' ) );
		function append( id, entry ) {
			const edit = ( key, value ) =>
				update( {
					...config.design.values.custom,
					[ id ]: {
						...config.design.values.custom[ id ],
						[ key ]: value,
					},
				} );
			const name = el( 'input', {
				'aria-label': 'Custom ' + type + ' name',
				maxlength: 48,
				required: true,
			} );
			name.value = entry.name;
			name.onchange = () => {
				name.value =
					name.value.trim() || config.design.values.custom[ id ].name;
				edit( 'name', name.value );
			};
			const remove = button(
				icon( 'remove' ),
				() => {
					const next = {
						...config.design.values.custom,
					};
					delete next[ id ];
					update( Object.keys( next ).length ? next : [] );
					row.remove();
				},
				{
					'aria-label': 'Remove custom ' + type,
					title: 'Remove custom ' + type,
				}
			);
			const commit = ( value ) => edit( 'value', value );
			let row;
			if ( type === 'color' ) {
				row = colorPair(
					id,
					'Custom color',
					name,
					remove,
					entry.value,
					commit,
					updateDesign,
					true
				);
				list.append( row );
				return name;
			}
			const input =
				type === 'size'
					? sizeInput( 'Custom size value', false )
					: el( 'input', {
							'aria-label': 'Custom font value',
							maxlength: 64,
							required: true,
							placeholder: 'Font family',
					  } );
			const symbol = el(
				'span',
				{
					class: 'oxilay-token-symbol',
				},
				icon( type === 'size' ? 'ruler' : 'font' )
			);
			if ( type === 'font' ) {
				input.oninput = () => input.setCustomValidity( '' );
				input.onchange = () => {
					const v = input.value.trim();
					if (
						! /^[a-zA-Z][a-zA-Z0-9-]*(?: [a-zA-Z0-9-]+)*$/.test( v )
					) {
						input.setCustomValidity( 'Enter a valid font family.' );
						input.reportValidity();
						return;
					}
					const face = window.OxilayFonts.resolve( v );
					input.value = window.OxilayFonts.label( face );
					input.style.fontFamily = face;
					commit( face );
				};
			}
			let editor =
				type === 'font'
					? window.OxilayFonts.suggest( input, entry.value )
					: input;
			if ( type === 'size' ) {
				const size = parseSize( entry.value );
				const unit = unitMenu( 'Custom size', units, size.unit, () =>
					input.onchange()
				);
				input.required = true;
				input.value = size.number;
				input.placeholder = '16';
				bindSize( input, units, ( number, suffix ) => {
					if ( suffix ) {
						unit.value = suffix;
					}
					edit( 'value', number + unit.value );
				} );
				editor = el(
					'div',
					{
						class: 'oxilay-token-size',
					},
					input,
					unit
				);
			}
			row = el(
				'div',
				{
					class: 'oxilay-global-item',
				},
				symbol,
				el( 'div', {}, name, editor ),
				remove
			);
			list.append( row );
			return name;
		}
		for ( const [ id, entry ] of custom( type ) ) {
			append( id, entry );
		}
		const box = el(
			'div',
			{
				class: 'oxilay-custom',
			},
			list,
			add
		);
		if ( type === 'font' ) {
			box.append(
				el(
					'small',
					{},
					'Search the catalog or enter a family from your theme. Fonts marked Google load from Google when selected.'
				)
			);
		}
		return box;
	}

	// Child pickers (e.g. a global font inside Typography) sit above their group.
	const panels = [];
	const topPanel = () => panels[ panels.length - 1 ];
	function dismiss() {
		while ( panels.length ) {
			topPanel().close();
		}
	}
	function popover( trigger, title, contents ) {
		const wasOpen = trigger.getAttribute( 'aria-expanded' ) === 'true';
		while ( panels.length && ! topPanel().panel.contains( trigger ) ) {
			topPanel().close();
		}
		if ( wasOpen || ! trigger.isConnected ) {
			return;
		}
		const app = document.querySelector( '#oxilay-editor' );
		const controller = new AbortController();
		const events = {
			signal: controller.signal,
			capture: true,
		};
		const close = ( restore = false ) => {
			if ( controller.signal.aborted ) {
				return;
			}
			while ( topPanel()?.panel !== panel && panels.length ) {
				topPanel().close();
			}
			controller.abort();
			panels.pop();
			trigger.setAttribute( 'aria-expanded', 'false' );
			if ( panel.contains( trigger.ownerDocument.activeElement ) ) {
				trigger.ownerDocument.activeElement.blur();
			}
			panel.remove();
			if ( restore && trigger.isConnected ) {
				trigger.focus( {
					preventScroll: true,
				} );
			}
		};
		const panel = el(
			'div',
			{
				class: 'oxilay-popover',
				role: 'dialog',
				'aria-label': title,
			},
			el(
				'header',
				{},
				el( 'strong', {}, title ),
				button( icon( 'xmark' ), () => close( true ), {
					'aria-label': 'Close ' + title,
				} )
			),
			contents( close )
		);
		trigger.setAttribute( 'aria-expanded', 'true' );
		app.append( panel );
		panels.push( {
			panel,
			close,
			trigger,
		} );
		const anchor = trigger.closest( '.oxilay-popover,aside' ) || trigger;
		// Keep left-aligned text visible when a wide popover would cover it.
		const frame = app.querySelector( '.oxilay-stage iframe:not([hidden])' );
		const selected =
			frame?.contentDocument?.querySelector( '.oxilay-selected' );
		let alignEnd = false;
		if ( selected && anchor.matches( 'aside' ) ) {
			const range = selected.ownerDocument.createRange();
			const text =
				selected.querySelector(
					'[data-part=title],[data-part=body],[data-part=button]'
				) || selected;
			range.selectNodeContents( text );
			const rect = range.getBoundingClientRect();
			const center =
				frame.getBoundingClientRect().left + rect.left + rect.width / 2;
			alignEnd =
				center < anchor.getBoundingClientRect().right + 330 &&
				innerWidth > 960;
		}
		function position() {
			const pos = trigger.getBoundingClientRect();
			const bounds = anchor.getBoundingClientRect();
			const limit = innerWidth - panel.offsetWidth - 6;
			let left = bounds.right + 6;
			if ( alignEnd ) {
				left = limit;
			} else if ( anchor.matches( '.oxilay-popover' ) && left > limit ) {
				left = bounds.left - panel.offsetWidth - 6;
			}
			panel.style.left = Math.max( 6, Math.min( left, limit ) ) + 'px';
			panel.style.top =
				Math.max(
					6,
					Math.min(
						pos.top - 15,
						innerHeight - panel.offsetHeight - 6
					)
				) + 'px';
		}
		position();
		const observer = new ResizeObserver( position );
		observer.observe( panel );
		controller.signal.addEventListener( 'abort', () =>
			observer.disconnect()
		);
		document.addEventListener(
			'pointerdown',
			( e ) => {
				if (
					e.target.closest( '.media-modal,.media-modal-backdrop' )
				) {
					return;
				}
				if (
					panel.contains( e.target ) ||
					trigger.contains( e.target )
				) {
					return;
				}
				const index = panels.findIndex( ( p ) => p.panel === panel );
				if (
					panels
						.slice( index + 1 )
						.some( ( p ) => p.panel.contains( e.target ) )
				) {
					return;
				}
				close();
			},
			events
		);
		document.addEventListener(
			'keydown',
			( e ) => {
				if (
					topPanel()?.panel !== panel ||
					document.querySelector( '.media-modal' )
				) {
					return;
				}
				if (
					e.key === 'Escape' &&
					e.target.matches( '.ox-font-input[aria-expanded=true]' )
				) {
					return;
				}
				if ( e.key === 'Escape' ) {
					e.preventDefault();
					e.stopPropagation();
					close( true );
				} else if ( e.key === 'Tab' ) {
					const focusable = [
						...panel.querySelectorAll(
							'input,select,button,textarea,[tabindex="0"]'
						),
					].filter(
						( n ) => ! n.disabled && n.getClientRects().length
					);
					if (
						! e.shiftKey &&
						trigger.ownerDocument.activeElement ===
							focusable.at( -1 )
					) {
						e.preventDefault();
						focusable[ 0 ].focus();
					} else if (
						e.shiftKey &&
						trigger.ownerDocument.activeElement === focusable[ 0 ]
					) {
						e.preventDefault();
						focusable.at( -1 ).focus();
					}
				}
			},
			events
		);
		window.addEventListener( 'resize', () => close(), events );
		const scroll = trigger.closest( '.oxilay-popover,.oxilay-scroll' );
		const atOpen = scroll?.scrollTop;
		scroll?.addEventListener(
			'scroll',
			() => {
				if ( scroll.scrollTop !== atOpen ) {
					close();
				}
			},
			events
		);
		(
			panel.querySelector( 'input[type=search]' ) ||
			panel.querySelector( 'header button' )
		).focus( {
			preventScroll: true,
		} );
	}
	function groupControl( name, controls, id, resetGroup, edited ) {
		const body = el(
			'div',
			{
				class: 'oxilay-fold-body oxilay-popup-fields',
				'data-group': name,
			},
			...controls
		);
		const edit = button(
			icon( 'edit' ),
			() => popover( edit, name, () => body ),
			{
				class: 'oxilay-edit-effect',
				title: 'Edit ' + name,
				'aria-label': 'Edit ' + name,
				'aria-expanded': false,
				'aria-haspopup': 'dialog',
			}
		);
		const count = el( 'small', {
			class: 'oxilay-group-value',
		} );
		const row = el(
			'div',
			{
				class: 'oxilay-group-row',
				'data-control-group': id,
			},
			el( 'span', {}, name ),
			count,
			edit
		);
		row.addEventListener( 'click', ( event ) => {
			if ( ! event.target.closest( 'button' ) ) {
				edit.click();
			}
		} );
		const reset = button( icon( 'undo' ), resetGroup || ( () => {} ), {
			class: 'oxilay-reset',
			title: 'Reset ' + name,
			'aria-label': 'Reset ' + name + ' group',
		} );
		if ( resetGroup ) {
			row.append( reset );
		}
		function sync() {
			const keys = edited?.() || [];
			count.textContent = keys.length ? keys.length + ' set' : '';
			count.title = keys.map( label ).join( ', ' );
			reset.hidden = ! keys.length;
			edit.dataset.linked = String( Boolean( keys.length ) );
		}
		for ( const event of [ 'click', 'input', 'change', 'oxilay-pick' ] ) {
			body.addEventListener( event, sync );
		}
		sync();
		return {
			row,
			body,
			edit,
		};
	}
	function globals( type ) {
		const builtins =
			type === 'size'
				? []
				: palette.map( ( key ) => {
						const id = type === 'font' ? 'font-' + key : key;
						return {
							id,
							name: label( key ),
							value: config.design.values[ id ],
							ref: 'var(--oxilay-' + id + ')',
						};
				  } );
		const all = builtins.concat(
			custom( type ).map( ( [ id, entry ] ) => ( {
				...entry,
				id,
				ref: reference( id, entry ),
			} ) )
		);
		if ( type !== 'color' ) {
			return all;
		}
		return all.map( ( item ) => ( {
			...item,
			light: item.value,
			dark: config.design.values.darkColors?.[ item.id ],
			value: activeColor( item.id, item.value ),
		} ) );
	}
	function linkedValue( type, value ) {
		if ( typeof value !== 'string' || ! value.startsWith( 'var(' ) ) {
			return;
		}
		return (
			resolve( value ) ||
			globals( type ).find( ( entry ) => entry.ref === value )
		);
	}
	function globalButton( type, name, value, change ) {
		const title = 'Global ' + type + 's';
		const trigger = button(
			icon( 'globe' ),
			() => popover( trigger, title, content ),
			{
				class: 'oxilay-global-trigger',
				'aria-label': title + ' · ' + name,
				'aria-haspopup': 'dialog',
				'aria-expanded': false,
			}
		);
		function sync( next ) {
			value = next;
			const linked = linkedValue( type, value );
			trigger.dataset.linked = String( Boolean( linked ) );
			trigger.title = linked
				? title +
				  ' · ' +
				  linked.name +
				  ' (' +
				  window.OxilayFonts.label( linked.value ) +
				  ')'
				: title;
		}
		function content( close ) {
			const search = el( 'input', {
				type: 'search',
				placeholder: 'Search ' + type + 's…',
				'aria-label': 'Search global ' + type + 's',
			} );
			const linked = linkedValue( type, value );
			const list = el( 'div', {
				class: 'oxilay-global-options',
			} );
			const all = globals( type );
			function pick( v ) {
				close( true );
				sync( v );
				change( v );
				trigger.dispatchEvent(
					new CustomEvent( 'oxilay-pick', {
						bubbles: true,
					} )
				);
			}
			function filter() {
				const query = search.value.trim().toLowerCase();
				list.replaceChildren();
				for ( const item of all ) {
					if (
						! (
							item.name +
							' ' +
							window.OxilayFonts.label( item.value )
						)
							.toLowerCase()
							.includes( query )
					) {
						continue;
					}
					const preview = el( 'span', {
						class: 'oxilay-token-preview',
					} );
					if ( type === 'color' ) {
						preview.style.backgroundColor = item.value;
						if ( item.dark ) {
							preview.style.backgroundImage =
								'linear-gradient(135deg,' +
								item.light +
								' 50%,' +
								item.dark +
								' 50%)';
							preview.title =
								'Light ' + item.light + ' · Dark ' + item.dark;
						}
					} else if ( type === 'font' ) {
						preview.textContent = 'Aa';
						preview.style.fontFamily = item.value;
					} else {
						preview.append( icon( 'ruler' ) );
					}
					const row = button( preview, () => pick( item.ref ), {
						'aria-label': 'Global ' + item.name + ' · ' + name,
						'aria-pressed': linked?.id === item.id,
					} );
					row.append(
						el(
							'span',
							{},
							item.name,
							el(
								'small',
								{},
								window.OxilayFonts.label( item.value )
							)
						)
					);
					if ( linked?.id === item.id ) {
						row.append( icon( 'check' ) );
					}
					list.append( row );
				}
				if ( ! list.children.length ) {
					list.append(
						el(
							'p',
							{},
							all.length
								? 'No matches.'
								: 'Create sizes in Site Settings → Global Sizes.'
						)
					);
				}
			}
			search.oninput = filter;
			filter();
			const body = el(
				'div',
				{
					class: 'oxilay-global-picker',
				},
				search,
				list
			);
			if ( linked ) {
				body.append(
					button(
						'Unlink and keep value',
						() => pick( linked.value ),
						{
							class: 'oxilay-unlink',
						}
					)
				);
			}
			return body;
		}
		sync( value );
		return {
			trigger,
			sync,
		};
	}
	function section( title, controls, open = true, scope = '' ) {
		const id = scope + '-' + title;
		const panel = el(
			'details',
			{
				class: 'oxilay-fold',
				'data-group': title,
				open: folds.get( id ) ?? open,
			},
			el( 'summary', {}, icon( 'down' ), title ),
			el(
				'div',
				{
					class: 'oxilay-fold-body',
				},
				...controls
			)
		);
		// A conditional field can rebuild the inspector before the queued toggle event.
		const remember = () => {
			if ( panel.isConnected ) {
				folds.set( id, panel.open );
			}
		};
		panel.ontoggle = remember;
		panel.addEventListener( 'change', remember, true );
		return panel;
	}
	function choices( values, current, change, name ) {
		const group = el( 'div', {
			class: 'oxilay-choices',
			role: 'group',
			'aria-label': name,
		} );
		for ( const [ value, display ] of Object.entries( values ) ) {
			const title = label( value );
			const glyphs = {
				'Text align': {
					left: 'align-left',
					right: 'align-right',
					center: 'align-center',
					justify: 'align-justify',
				},
				'Flex direction': {
					row: 'arrow-right',
					column: 'arrow-down',
					'row-reverse': 'arrow-left',
					'column-reverse': 'arrow-up',
				},
			};
			const glyph = glyphs[ name ]?.[ value ];
			group.append(
				button(
					glyph ? icon( glyph ) : display,
					() => {
						for ( const control of group.children ) {
							control.setAttribute(
								'aria-pressed',
								String( control.value === value )
							);
						}
						change( value );
					},
					{
						value,
						title,
						'aria-label': title,
						'aria-pressed': current === value,
					}
				)
			);
		}
		return group;
	}

	const { splitHex, withAlpha, panelFor } = window.OxilayColor;
	function paintSwatch( picker, value, inherited = false ) {
		const [ hex, alpha ] = splitHex( value );
		if ( ! hex ) {
			picker.dataset.state = 'default';
		} else if ( alpha === 0 ) {
			picker.dataset.state = 'transparent';
		} else {
			picker.dataset.state = 'color';
		}
		picker.style.setProperty( '--swatch', hex ? value : 'transparent' );
		picker.dataset.color = value || '';
		if ( inherited ) {
			picker.title = 'Inherits Light · ' + value;
		} else if ( ! hex ) {
			picker.title = 'Default color';
		} else {
			picker.title = value;
		}
		picker.setAttribute( 'aria-description', picker.title );
	}
	function colorEditor( trigger, name, commit, reset ) {
		popover( trigger, 'Color picker', ( close ) =>
			panelFor( trigger, name, commit, reset, close )
		);
	}
	function colors( name, value, change, allowGlobals, options = {} ) {
		const control = el( 'div', {
			class: 'oxilay-colors',
		} );
		const text = el( 'input', {
			type: 'text',
			'aria-label': name,
			placeholder: 'Default',
		} );
		const picker = button(
			'',
			() =>
				colorEditor(
					picker,
					name,
					apply,
					options.required ? null : () => apply( '' )
				),
			{
				class: 'oxilay-swatch',
				'aria-label': options.pickerLabel || name + ' picker',
				'aria-expanded': false,
				'aria-haspopup': 'dialog',
			}
		);
		text.required = Boolean( options.required );
		const menu =
			allowGlobals && globalButton( 'color', name, value, apply );
		function refresh( next ) {
			const linked = linkedValue( 'color', next );
			const hex = linked?.value || next;
			if ( menu ) {
				menu.sync( next );
			}
			text.title = linked ? 'Linked to ' + linked.name : '';
			text.value = hex;
			paintSwatch( picker, hex );
			text.setCustomValidity( '' );
		}
		function apply( next ) {
			refresh( next );
			change( next );
		}
		text.oninput = () => {
			text.setCustomValidity( '' );
			if (
				/^#(?:[a-f0-9]{6}|[a-f0-9]{8})$/i.test( text.value ) ||
				( ! options.hexOnly &&
					/^(transparent|inherit)$/i.test( text.value ) )
			) {
				text.onchange();
			}
		};
		text.onchange = () => {
			const v = text.value.trim();
			if (
				( options.required && ! v ) ||
				( v &&
					! /^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test( v ) &&
					( options.hexOnly ||
						! /^(transparent|inherit)$/i.test( v ) ) )
			) {
				text.setCustomValidity(
					options.hexOnly
						? 'Enter a hex color.'
						: 'Enter a hex color, transparent or inherit.'
				);
				text.reportValidity();
				return;
			}
			apply( v );
		};
		control.append( picker, text, ...( menu ? [ menu.trigger ] : [] ) );
		refresh( value );
		return control;
	}
	const numeric = /^-?(?:\d+|\d*\.\d+)$/;
	function parseSize( value ) {
		const input = String( value ?? '' );
		const match = input.match(
			/^(-?(?:\d+|\d*\.\d+))(px|%|rem|em|vw|vh|ch|ms|s)?$/
		);
		return match
			? {
					number: match[ 1 ],
					unit: match[ 2 ],
			  }
			: {
					number: input,
			  };
	}
	function unitMenu( name, options, initial, change ) {
		const unitOptions = Object.fromEntries(
			options.map( ( u ) => [ u, u || '—' ] )
		);
		return select(
			unitOptions,
			options.includes( initial ) ? initial : options[ 0 ],
			change,
			{
				class: 'oxilay-unit',
				'aria-label': name + ' unit',
				title: 'Unit for ' + name,
			}
		);
	}
	function sizeInput( name, negative ) {
		return el( 'input', {
			type: 'number',
			step: 'any',
			min: negative ? undefined : 0,
			inputmode: 'decimal',
			placeholder: '—',
			'aria-label': name,
		} );
	}
	// Keep units out of the native number field, even on paste. Validate against
	// the decimal grammar accepted by WordPress before committing a value.
	function bindSize( input, allowedUnits, commit ) {
		input.oninput = () => {
			input.setCustomValidity( '' );
			if (
				input.validity.valid &&
				( ! input.value || numeric.test( input.value ) )
			) {
				update();
			}
		};
		function update( suffix ) {
			input.setCustomValidity( '' );
			if ( input.value && ! numeric.test( input.value ) ) {
				input.setCustomValidity( 'Enter a decimal number.' );
			}
			if ( input.reportValidity() ) {
				commit(
					input.value.replace(
						/^(-?)\./,
						( _, sign ) => sign + '0.'
					),
					suffix
				);
			}
		}
		input.onchange = () => update();
		input.onpaste = ( e ) => {
			const size = parseSize(
				e.clipboardData?.getData( 'text/plain' ).trim()
			);
			if ( ! size.unit || ! allowedUnits.includes( size.unit ) ) {
				return;
			}
			e.preventDefault();
			input.value = size.number;
			update( size.unit );
			input.dispatchEvent(
				new CustomEvent( 'oxilay-pick', {
					bubbles: true,
				} )
			);
		};
	}
	function measure( key, name, value, change ) {
		value = resolve( value )?.value || value;
		const time = kinds[ key ] === 'time',
			line = key === 'line-height';
		const options = time
			? [ 'ms', 's' ]
			: [
					...( line ? [ '' ] : [] ),
					...units.filter( ( u ) => CSS.supports( key, '1' + u ) ),
			  ];
		const keywords = [ 'auto', 'none' ].filter( ( v ) =>
			CSS.supports( key, v )
		);
		const stroke = key === '-webkit-text-stroke-width';
		const range = el( 'input', {
			type: 'range',
			'aria-label': name + ' slider',
		} );
		const input = sizeInput( name, CSS.supports( key, '-1px' ) );
		const unit = unitMenu(
			name,
			[ ...options, ...keywords ],
			parseSize( value ).unit,
			( u ) => {
				if ( keywords.includes( u ) ) {
					apply( u );
				} else if ( input.disabled ) {
					apply( '' );
				} else if ( input.value ) {
					input.onchange();
				} else {
					refresh( '' );
				}
			}
		);
		function refresh( v ) {
			const size = parseSize( v );
			const keyword = keywords.includes( v );
			if ( keyword ) {
				unit.value = v;
			} else if ( v ) {
				unit.value = size.unit || ( line ? '' : unit.value );
			}
			input.disabled = range.disabled = keyword;
			if (
				keyword ||
				input.ownerDocument.activeElement !== input ||
				input.value !== String( size.number )
			) {
				input.value = keyword ? '' : size.number;
			}
			const small = [ 'rem', 'em', 's', '' ].includes( unit.value );
			if ( stroke ) {
				range.max = 10;
			} else if ( small ) {
				range.max = 5;
			} else if ( time ) {
				range.max = 2000;
			} else if ( unit.value === '%' ) {
				range.max = 100;
			} else if ( /width|height/.test( key ) ) {
				range.max = 1600;
			} else {
				range.max = 160;
			}
			range.min = CSS.supports( key, '-1' + unit.value ) ? -100 : 0;
			if ( stroke ) {
				range.step = 0.1;
			} else if ( small ) {
				range.step = 0.05;
			} else {
				range.step = 1;
			}
			range.value = parseFloat( v ) || 0;
			input.setCustomValidity( '' );
		}
		function apply( v ) {
			if ( v && ! CSS.supports( key, v ) ) {
				input.setCustomValidity( 'Use a valid size for ' + name + '.' );
				input.reportValidity();
				return;
			}
			refresh( v );
			change( v );
		}
		range.oninput = () => {
			input.value = range.value;
			range.onchange();
		};
		range.onchange = () => apply( range.value + unit.value );
		bindSize( input, options, ( number, suffix ) =>
			apply( number ? number + ( suffix ?? unit.value ) : '' )
		);
		refresh( value );
		return el(
			'div',
			{
				class: 'oxilay-length',
			},
			range,
			input,
			unit
		);
	}

	// Keep each original CSS token, including mixed units and global references,
	// until that side is edited or the user explicitly changes the shared unit.
	function dimensions( key, name, values, linked, commit ) {
		const isSpacing = key === 'padding' || key === 'margin';
		const prop = isSpacing ? key + '-top' : key;
		const options = units.filter( ( u ) => CSS.supports( prop, '1' + u ) );
		const names =
			key === 'border-radius'
				? [ 'Top left', 'Top right', 'Bottom right', 'Bottom left' ]
				: sides.map( label );
		const row = el( 'div', {
			class: 'oxilay-sides',
		} );
		const plain = ( v ) => resolve( v )?.value || v;
		const unitChoices = key === 'margin' ? [ ...options, 'auto' ] : options;
		const unitOf = ( v ) =>
			plain( v ) === 'auto' ? 'auto' : parseSize( plain( v ) ).unit;
		let mixed = new Set( values.map( unitOf ).filter( Boolean ) ).size > 1;
		const unit = unitMenu( name, unitChoices, 'px', ( u ) => {
			mixed = ! u;
			if ( mixed ) {
				linked = false;
				refresh();
				return;
			}
			const changes = [];
			values.forEach( ( v, i ) => {
				const number = parseSize( plain( v ) ).number;
				if ( u === 'auto' || v === 'auto' || numeric.test( number ) ) {
					if ( u === 'auto' ) {
						values[ i ] = 'auto';
					} else if ( v === 'auto' ) {
						values[ i ] = '';
					} else {
						values[ i ] = number + u;
					}
					changes.push( i );
				}
				selectors[ i ].value = u;
			} );
			refresh();
			if ( changes.length ) {
				commit( values, linked, changes );
			}
		} );
		unit.add( new Option( 'Mix', '' ) );
		function refresh() {
			const used = new Set( values.map( unitOf ).filter( Boolean ) );
			if (
				used.size > 1 ||
				( used.has( 'auto' ) && values.some( ( v ) => ! v ) )
			) {
				mixed = true;
			}
			const common = used.values().next().value || unit.value || 'px';
			unit.value = mixed ? '' : common;
			fields.forEach( ( input, i ) => {
				const v = plain( values[ i ] );
				const side = selectors[ i ];
				side.hidden = ! mixed;
				side.value = unitOf( v ) || ( mixed ? side.value : common );
				if ( ! v && side.value === 'auto' ) {
					side.value = 'px';
				}
				input.disabled = v === 'auto';
				input.value = input.disabled ? '' : parseSize( v ).number;
				input.setCustomValidity( '' );
			} );
			link.setAttribute( 'aria-pressed', String( linked ) );
		}
		function apply( i, v ) {
			const indices = linked ? [ 0, 1, 2, 3 ] : [ i ];
			for ( const n of indices ) {
				values[ n ] = v;
			}
			refresh();
			commit( values, linked, indices );
		}
		const selectors = [];
		const fields = names.map( ( title, i ) => {
			const fieldName =
				name + ' ' + ( isSpacing ? title.toLowerCase() : title );
			const input = sizeInput( fieldName, key === 'margin' );
			const side = unitMenu(
				fieldName,
				unitChoices,
				unitOf( values[ i ] ) || 'px',
				( u ) => {
					if ( u === 'auto' ) {
						apply( i, 'auto' );
					} else if ( input.disabled ) {
						apply( i, '' );
					} else if ( input.value ) {
						input.onchange();
					}
				}
			);
			selectors.push( side );
			bindSize( input, options, ( number, suffix ) => {
				const u = suffix || unit.value || side.value;
				apply( i, number ? number + ( u === 'auto' ? 'px' : u ) : '' );
			} );
			row.append(
				el(
					'div',
					{
						class: 'oxilay-side',
					},
					input,
					side,
					el( 'span', {}, title )
				)
			);
			return input;
		} );
		const link = button(
			icon( 'link' ),
			() => {
				linked = ! linked;
				if ( linked ) {
					if ( ! isSpacing ) {
						values.fill( values[ 0 ] );
						commit( values, true, [ 0, 1, 2, 3 ] );
					}
					mixed = false;
				}
				refresh();
			},
			{
				title: 'Link values',
				'aria-label':
					'Link ' +
					name.toLowerCase() +
					( isSpacing ? ' sides' : ' values' ),
			}
		);
		row.append( link );
		refresh();
		return {
			row,
			unit,
			fill( v ) {
				values.fill( v );
				mixed = false;
				unit.value = 'px';
				refresh();
			},
		};
	}
	function spacing( type, values, change ) {
		const name = label( type );
		const keys = sides.map( ( side ) => type + '-' + side );
		const data = keys.map( ( key ) => values[ key ] || '' );
		const dim = dimensions(
			type,
			name,
			data,
			false,
			( next, linked, indices ) => {
				menu.sync(
					next.every( ( v ) => v === next[ 0 ] ) ? next[ 0 ] : ''
				);
				change(
					Object.fromEntries(
						indices.map( ( i ) => [ keys[ i ], next[ i ] ] )
					)
				);
			}
		);
		function all( v ) {
			dim.fill( v );
			menu.sync( v );
			change( Object.fromEntries( keys.map( ( key ) => [ key, v ] ) ) );
		}
		const reset = button( icon( 'undo' ), () => all( '' ), {
			'aria-label': 'Reset ' + type,
			class: 'oxilay-reset',
		} );
		const menu = globalButton(
			'size',
			name,
			data.every( ( v ) => v === data[ 0 ] ) ? data[ 0 ] : '',
			all
		);
		return el(
			'div',
			{
				class: 'oxilay-control',
			},
			el(
				'div',
				{
					class: 'oxilay-caption',
				},
				name,
				dim.unit,
				reset,
				menu.trigger
			),
			dim.row
		);
	}
	function edges( key, name, value, change, menu ) {
		const parts = value ? value.split( ' ' ) : [];
		const [ a = '', b = a, c = a, d = b ] = parts;
		return dimensions(
			key,
			name,
			[ a, b, c, d ],
			parts.length < 2,
			( values, linked ) => {
				const next = linked
					? values[ 0 ]
					: values.map( ( v ) => v || '0' ).join( ' ' );
				menu?.sync( next );
				change( next );
			}
		);
	}
	function background( value, change ) {
		const wrap = el( 'div', {
			class: 'oxilay-background',
		} );
		const details = el( 'div', {
			class: 'oxilay-bg-options',
		} );
		const match = value.match(
			/^linear-gradient\((\d+)deg,(#[a-f\d]{6}(?:[a-f\d]{2})?),(#[a-f\d]{6}(?:[a-f\d]{2})?)\)$/i
		);
		const radial = value.match(
			/^radial-gradient\(circle,(#[a-f\d]{6}(?:[a-f\d]{2})?),(#[a-f\d]{6}(?:[a-f\d]{2})?)\)$/i
		);
		let imageId = value.startsWith( 'media:' )
			? Number( value.slice( 6 ) )
			: 0;
		const angle = el( 'input', {
			type: 'range',
			min: 0,
			max: 360,
			'aria-label': 'Gradient angle',
		} );
		angle.value = match?.[ 1 ] || '135';
		const stops = [
			match?.[ 2 ] || radial?.[ 1 ] || '#6354c7',
			match?.[ 3 ] || radial?.[ 2 ] || '#eb5b25',
		];
		const rows = stops.map( ( stop, i ) => {
			const name = i ? 'Second gradient' : 'First gradient';
			return colors(
				name + ' color',
				stop,
				( next ) => {
					stops[ i ] = withAlpha( ...splitHex( next ) );
					gradient();
				},
				false,
				{ required: true, hexOnly: true, pickerLabel: name + ' picker' }
			);
		} );
		const gradientType = select(
			{
				linear: 'Linear',
				radial: 'Radial',
			},
			radial ? 'radial' : 'linear',
			() => gradient(),
			{
				'aria-label': 'Gradient type',
			}
		);
		const gradient = () => {
			angle.hidden = gradientType.value === 'radial';
			const prefix = angle.hidden
				? 'radial-gradient(circle,'
				: 'linear-gradient(' + angle.value + 'deg,';
			change( prefix + stops.join( ',' ) + ')' );
		};
		angle.oninput = angle.onchange = gradient;
		function show( mode, commit = true ) {
			wrap.dataset.mode = mode;
			details.replaceChildren();
			if ( mode === 'gradient' ) {
				angle.hidden = gradientType.value === 'radial';
				details.append( gradientType, ...rows, angle );
				if ( commit ) {
					gradient();
				}
			} else if ( mode === 'image' ) {
				details.append(
					contentField(
						'Background image',
						{
							kind: 'image',
						},
						imageId,
						( id ) => {
							imageId = id;
							show( 'image' );
						},
						config
					)
				);
				if ( commit ) {
					change( imageId ? 'media:' + imageId : '' );
				}
			} else if ( commit ) {
				change( 'none' );
			}
		}
		let mode;
		if ( match || radial ) {
			mode = 'gradient';
		} else if ( imageId ) {
			mode = 'image';
		} else {
			mode = 'none';
		}
		wrap.append(
			choices(
				{
					none: 'None',
					image: 'Image',
					gradient: 'Gradient',
				},
				mode,
				show,
				'Background type'
			),
			details
		);
		show( mode, false );
		return wrap;
	}
	function slider( key, name, value, change ) {
		const [ min, max, step ] =
			key === 'opacity' ? [ 0, 1, 0.01 ] : [ 0, 5, 0.05 ];
		const range = el( 'input', {
			type: 'range',
			min,
			max,
			step,
			'aria-label': name + ' slider',
		} );
		const input = el( 'input', {
			type: 'number',
			min,
			step: 'any',
			'aria-label': name,
			placeholder: '—',
			...( key === 'opacity'
				? {
						max,
				  }
				: {} ),
		} );
		input.value = value;
		range.value = value || 1;
		range.oninput = () => {
			input.value = range.value;
			range.onchange();
		};
		range.onchange = () => change( range.value );
		input.oninput = () => {
			if ( input.validity.valid ) {
				input.onchange();
			}
		};
		input.onchange = () => {
			if ( ! input.reportValidity() ) {
				return;
			}
			range.value = input.value || 1;
			change( input.value ? String( Number( input.value ) ) : '' );
		};
		return el(
			'div',
			{
				class: 'oxilay-scale',
			},
			range,
			input
		);
	}
	function filters( value, change ) {
		const panel = el( 'div', {
			class: 'oxilay-effect oxilay-filter',
		} );
		const parts = [
			[ 'blur', 'Blur', 'px', 10, 0, 0.1 ],
			[ 'brightness', 'Brightness', '%', 200, 100 ],
			[ 'contrast', 'Contrast', '%', 200, 100 ],
			[ 'saturate', 'Saturation', '%', 200, 100 ],
			[ 'hue-rotate', 'Hue', 'deg', 360, 0 ],
		];
		const current = new Map();
		const commit = () =>
			change(
				parts
					.map(
						( [ key, , unit ] ) =>
							key + '(' + current.get( key ) + unit + ')'
					)
					.join( ' ' )
			);
		for ( const [ key, title, unit, max, base, step = 1 ] of parts ) {
			const initial = parseFloat( value.split( key + '(' )[ 1 ] );
			const range = el( 'input', {
				type: 'range',
				min: 0,
				max,
				step,
				'aria-label': title + ' slider',
			} );
			const input = el( 'input', {
				type: 'number',
				min: 0,
				max,
				step,
				'aria-label': title,
			} );
			range.value = Number.isFinite( initial ) ? initial : base;
			input.value = range.value;
			current.set( key, Number( range.value ) );
			input.oninput = () => {
				if ( input.value && input.validity.valid ) {
					range.value = input.value;
					range.onchange();
				}
			};
			range.oninput = () => {
				input.value = range.value;
				range.onchange();
			};
			range.onchange = () => {
				current.set( key, Number( range.value ) );
				commit();
			};
			input.onchange = () => {
				if ( ! input.reportValidity() ) {
					return;
				}
				range.value = input.value || base;
				input.value = range.value;
				range.onchange();
			};
			panel.append(
				el(
					'label',
					{},
					title + ' (' + ( unit === 'deg' ? '°' : unit ) + ')',
					range,
					input
				)
			);
		}
		const clear = button( 'Disable filters', () => {
			[ ...panel.querySelectorAll( 'label' ) ].forEach( ( row, i ) => {
				for ( const input of row.querySelectorAll( 'input' ) ) {
					input.value = parts[ i ][ 4 ];
				}
				current.set( parts[ i ][ 0 ], parts[ i ][ 4 ] );
			} );
			change( 'none' );
		} );
		panel.append( clear );
		return panel;
	}

	// Equal tracks and a restricted CSS track list both use the same saved property.
	function tracks( key, name, value, change ) {
		const equal = value.match( /^repeat\((\d+),minmax\(0,1fr\)\)$/ );
		const box = el( 'div', {
			class: 'oxilay-tracks',
		} );
		const count = el( 'input', {
			type: 'number',
			min: 1,
			max: 24,
			step: 1,
			placeholder: 'Auto',
			'aria-label': name,
		} );
		count.value = equal?.[ 1 ] || '';
		const customTracks = contentField(
			key,
			{
				kind: 'css-value',
				property: key,
				label: 'Custom ' + name,
			},
			equal ? '' : value,
			change,
			config
		);
		const apply = () => {
			if ( ! count.reportValidity() ) {
				return;
			}
			change(
				count.value
					? 'repeat(' + count.valueAsNumber + ',minmax(0,1fr))'
					: ''
			);
		};
		count.oninput = () => {
			if ( count.validity.valid ) {
				apply();
			}
		};
		count.onchange = apply;
		function mode( type, commit ) {
			count.hidden = type === 'custom';
			customTracks.hidden = ! count.hidden;
			if ( commit ) {
				if ( count.hidden ) {
					customTracks.onchange();
				} else {
					apply();
				}
			}
		}
		const initial = ! equal && value ? 'custom' : 'equal';
		box.append(
			select(
				{
					equal: 'Equal',
					custom: 'Custom',
				},
				initial,
				( v ) => mode( v, true ),
				{
					'aria-label': name + ' sizing',
				}
			),
			count,
			customTracks
		);
		mode( initial, false );
		return box;
	}
	function effect( key, name, value, change ) {
		if ( key === 'filter' ) {
			return filters( value, change );
		}
		const box = el( 'div', {
			class: 'oxilay-effect',
		} );
		const shadow = key.endsWith( 'shadow' );
		const raw = contentField(
			key,
			{
				kind: 'css-value',
				property: key,
				label: name,
			},
			value,
			( v ) => {
				change( v );
				render( v );
			},
			config
		);
		const controls = el( 'div', {} );
		function render( v ) {
			controls.replaceChildren();
			const offsets = v.replace( /^inset /, '' ).split( ' ' );
			const position = select(
				{
					outside: 'Outline',
					inset: 'Inset',
				},
				v.startsWith( 'inset ' ) ? 'inset' : 'outside',
				apply,
				{
					'aria-label': 'Shadow position',
				}
			);
			const values = {},
				translations = {};
			const inputs = shadow
				? [
						[ 'Horizontal', -100, 100, 0 ],
						[ 'Vertical', -100, 100, 4 ],
						[ 'Blur', 0, 150, 12 ],
						[ 'Spread', -100, 100, 0 ],
				  ]
				: [
						[ 'Rotate', -180, 180, 0 ],
						[ 'Scale', 0, 3, 1 ],
						[ 'Translate X', -200, 200, 0 ],
						[ 'Translate Y', -200, 200, 0 ],
				  ];
			if ( key === 'text-shadow' ) {
				inputs.pop();
			}
			let shade = offsets.at( -1 );
			if ( ! splitHex( shade )[ 0 ] ) {
				shade = '#00000033';
			}
			function apply() {
				const lengths = [
					values.Horizontal,
					values.Vertical,
					values.Blur,
				];
				if ( key === 'box-shadow' ) {
					lengths.push( values.Spread );
				}
				raw.value = shadow
					? ( position.value === 'inset' ? 'inset ' : '' ) +
					  lengths.join( 'px ' ) +
					  'px ' +
					  shade
					: 'rotate(' +
					  values.Rotate +
					  'deg) scale(' +
					  values.Scale +
					  ') translateX(' +
					  values[ 'Translate X' ] +
					  translations[ 'Translate X' ] +
					  ') translateY(' +
					  values[ 'Translate Y' ] +
					  translations[ 'Translate Y' ] +
					  ')';
				raw.setCustomValidity( '' );
				change( raw.value );
			}
			inputs.forEach( ( [ title, min, max, fallback ], i ) => {
				const transformName = title.replace( ' ', '' );
				const match = shadow
					? offsets[ i ]
					: v.split(
							transformName[ 0 ].toLowerCase() +
								transformName.slice( 1 ) +
								'('
					  )[ 1 ];
				const rangeInput = el( 'input', {
					type: 'range',
					min,
					max,
					step: transformName === 'Scale' ? 0.01 : 1,
					'aria-label': name + ' ' + title,
				} );
				rangeInput.value = Number.isFinite( parseFloat( match ) )
					? parseFloat( match )
					: fallback;
				values[ title ] = Number( rangeInput.value );
				const input = el( 'input', {
					type: 'number',
					min,
					max,
					step: rangeInput.step,
					'aria-label': name + ' ' + title + ' value',
				} );
				input.value = rangeInput.value;
				rangeInput.oninput = () => {
					values[ title ] = Number( rangeInput.value );
					input.value = rangeInput.value;
					apply();
				};
				rangeInput.onchange = apply;
				input.oninput = () => {
					if ( input.value && input.validity.valid ) {
						rangeInput.value = input.value;
						values[ title ] = Number( rangeInput.value );
						apply();
					}
				};
				input.onchange = () => {
					if ( ! input.reportValidity() ) {
						return;
					}
					rangeInput.value = input.value || fallback;
					rangeInput.oninput();
					apply();
				};
				let suffix;
				if ( shadow ) {
					suffix = 'px';
				} else if ( transformName === 'Rotate' ) {
					suffix = '°';
				} else {
					suffix = '';
				}
				const line = el(
					'div',
					{
						class: 'oxilay-effect-size',
					},
					el( 'span', {}, title ),
					rangeInput,
					input
				);
				if ( transformName.startsWith( 'Translate' ) ) {
					translations[ title ] = match
						?.split( ')' )[ 0 ]
						.endsWith( '%' )
						? '%'
						: 'px';
					line.append(
						unitMenu(
							title,
							[ 'px', '%' ],
							translations[ title ],
							( u ) => {
								translations[ title ] = u;
								apply();
							}
						)
					);
				} else {
					line.append( el( 'small', {}, suffix ) );
				}
				controls.append( line );
			} );
			if ( shadow ) {
				controls.append(
					colors(
						'Shadow color',
						shade,
						( next ) => {
							shade = next;
							apply();
						},
						false,
						{ required: true, hexOnly: true }
					)
				);
				if ( key === 'box-shadow' ) {
					controls.append( el( 'label', {}, 'Position', position ) );
				}
			}
		}
		render( value );
		box.append( controls, raw );
		return box;
	}
	const symbols = {
		'text-align': {
			left: 'Left',
			center: 'Center',
			right: 'Right',
			justify: 'Justify',
		},
		'flex-direction': {
			row: '→',
			column: '↓',
			'row-reverse': '←',
			'column-reverse': '↑',
		},
		'flex-wrap': {
			nowrap: 'No wrap',
			wrap: 'Wrap',
			'wrap-reverse': 'Reverse',
		},
		'justify-content': {
			'flex-start': 'Start',
			center: 'Center',
			'flex-end': 'End',
			'space-between': 'Between',
			'space-around': 'Around',
			'space-evenly': 'Evenly',
			stretch: 'Stretch',
		},
		'align-items': {
			stretch: 'Stretch',
			'flex-start': 'Start',
			center: 'Center',
			'flex-end': 'End',
			baseline: 'Base',
		},
	};
	const names = {
		'-webkit-text-stroke-width': 'Stroke width',
		'-webkit-text-stroke-color': 'Stroke color',
		'grid-template-columns': 'Columns',
		'grid-template-rows': 'Rows',
		'grid-auto-flow': 'Auto flow',
		filter: 'CSS Filters',
	};
	function field(
		key,
		initial,
		change,
		name = names[ key ] || label( key ),
		allowGlobals = true,
		fallback = ''
	) {
		const kind = kinds[ key ];
		const box = el( 'div', {
			class: 'oxilay-control',
			'data-property': key,
		} );
		const caption = el(
			'div',
			{
				class: 'oxilay-caption',
			},
			name
		);
		const reset = button(
			icon( 'undo' ),
			() => {
				render( fallback );
				change( '' );
			},
			{
				class: 'oxilay-reset',
				title: 'Reset ' + name,
				'aria-label': 'Reset ' + name,
			}
		);
		caption.append( reset );
		function render( value ) {
			let view;
			caption.querySelector( '.oxilay-unit' )?.remove();
			if ( kind === 'color' ) {
				view = colors( name, value, change, allowGlobals );
			} else if ( kind === 'tracks' ) {
				view = tracks( key, name, value, change );
			} else if (
				kind?.endsWith( 'shadow' ) ||
				kind === 'transform' ||
				kind === 'filter'
			) {
				box.dataset.controlGroup =
					key === 'filter' ? 'css-filter' : key;
				const trigger = button(
					icon( 'edit' ),
					() =>
						popover( trigger, name, () =>
							effect( key, name, value, ( next ) => {
								value = next;
								trigger.dataset.linked = String(
									Boolean( next )
								);
								change( next );
								box.dispatchEvent(
									new CustomEvent( 'oxilay-pick', {
										bubbles: true,
									} )
								);
							} )
						),
					{
						class: 'oxilay-edit-effect',
						title: 'Edit ' + name,
						'aria-label': 'Edit ' + name,
						'aria-haspopup': 'dialog',
						'aria-expanded': false,
						'data-linked': String( Boolean( value ) ),
					}
				);
				caption.querySelector( '.oxilay-edit-effect' )?.remove();
				caption.insertBefore( trigger, reset );
				box.replaceChildren( caption );
				return;
			} else if ( kind === 'background' ) {
				view = background( value, change );
			} else if ( kind === 'time' || kind === 'line-height' ) {
				view = measure( key, name, value, change );
			} else if ( key === 'opacity' ) {
				view = slider( key, name, value, change );
			} else if ( symbols[ key ] ) {
				view = choices( symbols[ key ], value, change, name );
			} else if (
				kind === 'length' ||
				kind === 'edges' ||
				key === 'font-family'
			) {
				const type = key === 'font-family' ? 'font' : 'size';
				const menu =
					allowGlobals &&
					globalButton( type, name, value, ( v ) => {
						render( v );
						change( v );
						box.dispatchEvent(
							new CustomEvent( 'oxilay-pick', {
								bubbles: true,
							} )
						);
					} );
				caption.querySelector( '.oxilay-global-trigger' )?.remove();
				if ( menu ) {
					caption.insertBefore( menu.trigger, reset );
				}
				const local = linkedValue( type, value )?.value || value;
				function apply( v ) {
					if ( menu ) {
						menu.sync( '' );
					}
					change( v );
				}
				if ( kind === 'edges' ) {
					const dim = edges( key, name, value, change, menu || null );
					caption.insertBefore( dim.unit, menu?.trigger || reset );
					view = dim.row;
				} else if ( type === 'size' ) {
					view = measure( key, name, local, apply );
				} else {
					const families = {
						'': 'Default',
					};
					for ( const family of kind.split( '|' ) ) {
						families[ family ] = label( family );
					}
					view = window.OxilayFonts.enhance(
						select( families, local, apply, {
							'aria-label': name,
						} ),
						local
					);
				}
			} else {
				view = contentField(
					key,
					{
						kind: 'css-value',
						property: key,
						label: name,
					},
					value,
					change,
					config
				);
			}
			box.replaceChildren( caption, view );
			if ( key === 'border-style' ) {
				const sync = () => {
					box.dataset.style = view.value;
				};
				view.addEventListener( 'change', sync );
				sync();
			}
		}
		render( initial || fallback || '' );
		return box;
	}
	return {
		section,
		field,
		measure,
		choices,
		spacing,
		colors,
		customList,
		colorLibrary,
		previewChoices,
		paletteIcons,
		groupControl,
		popover,
		closePopover: dismiss,
	};
} )();
