/* global OxilayDesign */
window.OxilayUI = ( () => {
	function el( tag, attrs = {}, ...children ) {
		const node = document.createElement( tag );
		Object.entries( attrs ).forEach( ( [ key, value ] ) => {
			if ( key.startsWith( 'on' ) ) {
				node.addEventListener( key.slice( 2 ), value );
			} else if (
				key.startsWith( 'aria-' ) &&
				typeof value === 'boolean'
			) {
				node.setAttribute( key, String( value ) );
			} else if (
				value !== null &&
				value !== undefined &&
				value !== false
			) {
				node.setAttribute( key, value === true ? '' : value );
			}
		} );
		node.append( ...children );
		return node;
	}
	const aliases = {
		history: 'clock-rotate-left',
		settings: 'sliders',
		page: 'file-lines',
		back: 'chevron-left',
		layers: 'layer-group',
		undo: 'rotate-left',
		redo: 'rotate-right',
		tablet: 'tablet-screen-button',
		mobile: 'mobile-screen-button',
		sidebar: 'table-columns',
		preview: 'eye',
		edit: 'pen',
		search: 'magnifying-glass',
		down: 'chevron-down',
		duplicate: 'clone',
		remove: 'trash-can',
		parent: 'arrow-up',
		screenoptions: 'cube',
	};
	function icon( name, data ) {
		const [ width, pathData ] =
			data ||
			window.OxilayIcons[ aliases[ name ] || name ] ||
			window.OxilayIcons.cube;
		const ns = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS( ns, 'svg' );
		svg.setAttribute( 'viewBox', '0 0 ' + width + ' 512' );
		svg.setAttribute( 'class', 'oxilay-icon' );
		svg.setAttribute( 'aria-hidden', 'true' );
		const path = document.createElementNS( ns, 'path' );
		path.setAttribute( 'd', pathData );
		svg.append( path );
		return svg;
	}
	const label = ( name ) =>
		name.replace( /-/g, ' ' ).replace( /^./, ( c ) => c.toUpperCase() );
	const button = ( name, fn, attrs = {} ) =>
		el(
			'button',
			{
				type: 'button',
				onclick: fn,
				...attrs,
			},
			name
		);
	function select( values, current, change, attrs = {} ) {
		const node = el( 'select', {
			...attrs,
			onchange: ( e ) => change( e.target.value ),
		} );
		for ( const [ value, name ] of Object.entries( values ) ) {
			node.add( new Option( name, value ) );
		}
		node.value = current ?? '';
		return node;
	}
	const options = ( values ) =>
		Object.fromEntries(
			values.map( ( value ) => [ value, label( value ) ] )
		);
	const defaults = ( fields ) =>
		Object.fromEntries(
			Object.entries( fields ).map( ( [ key, f ] ) => [
				key,
				structuredClone( f.default ),
			] )
		);
	const fieldRow = ( name, control ) =>
		el(
			control.matches( 'input,textarea,select' ) ? 'label' : 'div',
			{
				class: 'oxilay-field',
			},
			el( 'span', {}, label( name ) ),
			control
		);
	const register = Oxilay.registerControl;
	function visible( field, props ) {
		return Object.entries( field.condition || {} ).every(
			( [ key, expected ] ) => {
				const negate = key.endsWith( '!' );
				const value = props[ negate ? key.slice( 0, -1 ) : key ];
				return (
					( Array.isArray( expected )
						? expected
						: [ expected ]
					).includes( value ) !== negate
				);
			}
		);
	}
	function contentField( key, field, value, change, config ) {
		const attrs = {
			'aria-label': field.label || label( key ),
		};
		const render = Oxilay.getControl( field.kind );
		if ( ! render ) {
			return el(
				'small',
				{
					role: 'status',
				},
				'Control unavailable: ' + field.kind
			);
		}
		const context = {
			key,
			field,
			value,
			onChange: change,
			config,
			attrs,
			ui: {
				el,
				button,
				select,
				fieldRow,
			},
		};
		let view;
		try {
			view = render( context );
			const filtered = Oxilay.hooks.applyFilters(
				'oxilay.controlView',
				view,
				context
			);
			if ( ! ( filtered instanceof Element ) ) {
				throw Error( 'Expected a control element.' );
			}
			return filtered;
		} catch ( error ) {
			Oxilay.hooks.doAction( 'oxilay.controlError', field.kind, error );
			return view instanceof Element
				? view
				: el(
						'small',
						{
							role: 'alert',
						},
						'Unable to display ' +
							attrs[ 'aria-label' ] +
							'. Check the addon.'
				  );
		}
	}
	for ( const kind of [ 'text', 'textarea', 'url', 'number' ] ) {
		register( kind, ( { attrs, field, value, onChange } ) => {
			let _type;
			if ( kind === 'number' ) {
				_type = 'number';
			} else if ( kind === 'url' ) {
				_type = 'url';
			} else {
				_type = 'text';
			}
			const input =
				kind === 'textarea'
					? el( 'textarea', attrs )
					: el( 'input', {
							...attrs,
							type: _type,
							min: field.min,
							max: field.max,
							step: field.step,
					  } );
			input.value = value ?? '';
			input.onchange = () =>
				onChange(
					kind === 'number' && input.value !== ''
						? input.valueAsNumber
						: input.value
				);
			if ( field.live && kind !== 'url' ) {
				input.oninput = ( e ) => {
					if ( ! e.isComposing && input.validity.valid ) {
						input.onchange();
					}
				};
			}
			return input;
		} );
	}
	register( 'select', ( { field, value, onChange, attrs } ) => {
		const control = select( field.options, value, onChange, attrs );
		return field.property === 'font-family'
			? window.OxilayFonts.enhance( control, value )
			: control;
	} );
	const sets = new Map();
	const styles = {
		solid: 'Solid',
		regular: 'Regular',
		brands: 'Brands',
	};
	function loadIcons( style ) {
		if ( ! Object.hasOwn( styles, style ) ) {
			return Promise.reject( Error( 'Unknown style' ) );
		}
		if ( ! sets.has( style ) ) {
			sets.set(
				style,
				fetch(
					window.oxilayConfig.iconBase +
						style +
						'.json?ver=' +
						window.oxilayConfig.version
				)
					.then( ( response ) => {
						if ( ! response.ok ) {
							throw Error( 'Icons unavailable' );
						}
						return response.json();
					} )
					.catch( ( error ) => {
						sets.delete( style );
						throw error;
					} )
			);
		}
		return sets.get( style );
	}
	function iconLibrary( current, choose ) {
		const modal = el( 'dialog', {
			class: 'oxilay-library',
			'aria-label': 'Icon library',
		} );
		const search = el( 'input', {
			type: 'search',
			placeholder: 'Search icons…',
			'aria-label': 'Search icons',
		} );
		const results = el( 'div', {
			class: 'oxilay-icon-results',
		} );
		const count = el( 'span', {
			'aria-live': 'polite',
		} );
		const more = button( 'Show more', () => draw( false ) );
		const filter = el( 'nav', {} );
		const footer = el(
			'footer',
			{},
			el( 'span', {}, 'Font Awesome Free 6.7.2' ),
			more,
			count
		);
		let style = 'all',
			loaded = [],
			matches = [],
			shown = 0;
		function draw( reset = true ) {
			if ( reset ) {
				results.replaceChildren();
				results.scrollTop = 0;
				shown = 0;
				const words = search.value
					.toLowerCase()
					.trim()
					.split( /[ -]+/ );
				matches = loaded.filter(
					( [ group, name ] ) =>
						( style === 'all' || style === group ) &&
						words.every( ( word ) => name.includes( word ) )
				);
			}
			for ( const [ group, name, data ] of matches.slice(
				shown,
				shown + 90
			) ) {
				const id = 'fa:' + group + ':' + name;
				const desc = styles[ group ] + ' ' + name;
				results.append(
					button(
						el(
							'span',
							{},
							icon( name, data ),
							el( 'small', {}, name )
						),
						() => {
							modal.close();
							choose( id );
						},
						{
							title: desc,
							'aria-label': desc,
							'aria-pressed': id === current,
						}
					)
				);
				shown++;
			}
			count.textContent = shown + ' / ' + matches.length;
			more.hidden = shown >= matches.length;
			if ( ! matches.length ) {
				results.append( el( 'p', {}, 'No matching icons.' ) );
			}
		}
		for ( const [ key, name ] of Object.entries( {
			all: 'All',
			...styles,
		} ) ) {
			filter.append(
				button(
					name,
					() => {
						style = key;
						for ( const item of filter.children ) {
							item.setAttribute(
								'aria-pressed',
								String( item.value === key )
							);
						}
						draw();
					},
					{
						value: key,
						'aria-pressed': style === key,
					}
				)
			);
		}
		search.oninput = () => draw();
		modal.append(
			el(
				'header',
				{},
				el( 'strong', {}, 'Icon library' ),
				button( icon( 'xmark' ), () => modal.close(), {
					'aria-label': 'Close library',
				} )
			),
			el( 'section', {}, search, filter ),
			results,
			footer
		);
		modal.onclose = () => modal.remove();
		document.querySelector( '#oxilay-editor' ).append( modal );
		modal.showModal();
		search.focus();
		results.textContent = 'Loading icons…';
		more.hidden = true;
		Promise.all(
			Object.keys( styles ).map( async ( key ) =>
				Object.entries( await loadIcons( key ) ).map(
					( [ name, data ] ) => [ key, name, data ]
				)
			)
		)
			.then( ( groups ) => {
				loaded = groups.flat();
				draw();
			} )
			.catch( () => {
				results.textContent =
					'Could not load icons. Close and reopen the library to retry.';
			} );
	}
	register( 'icon', ( { value, onChange, field } ) => {
		const fallback = field.resetToDefault ? field.default : '';
		const controlName = fallback ? field.label.toLowerCase() : 'icon';
		const resetLabel = ( fallback ? 'Reset ' : 'Clear ' ) + controlName;
		value = value || fallback;
		const preview = el( 'span', {
			class: 'oxilay-icon-preview',
		} );
		const open = button( preview, () => iconLibrary( value, apply ), {
			class: 'oxilay-icon-open',
			'aria-label': 'Choose ' + controlName,
		} );
		const clear = button(
			icon( fallback ? 'undo' : 'xmark' ),
			() => apply( fallback ),
			{
				'aria-label': resetLabel,
				title: resetLabel,
			}
		);
		function apply( next ) {
			value = next;
			refresh();
			onChange( next );
		}
		function refresh() {
			const id = value;
			clear.hidden = ! id || id === fallback;
			const description = id?.startsWith( 'fa:' )
				? id.split( ':' )[ 2 ]
				: id;
			open.title = description
				? 'Current icon · ' + description
				: 'Choose icon';
			open.setAttribute( 'aria-description', open.title );
			if ( ! id?.startsWith( 'fa:' ) ) {
				preview.replaceChildren(
					el( 'span', { 'aria-hidden': true }, id || icon( 'plus' ) ),
					el( 'small', {}, 'Choose icon' )
				);
				return;
			}
			const [ , style, name ] = id.split( ':' );
			preview.replaceChildren( 'Choose icon' );
			loadIcons( style )
				.then( ( data ) => {
					if ( id === value && data[ name ] ) {
						preview.replaceChildren(
							icon( name, data[ name ] ),
							el( 'small', {}, 'Choose icon' )
						);
					}
				} )
				.catch( () => {
					preview.textContent = 'Choose icon';
				} );
		}
		refresh();
		return el(
			'div',
			{
				class: 'oxilay-icon-control',
			},
			open,
			clear
		);
	} );
	register( 'menu', ( { value, onChange, config, attrs } ) =>
		select(
			{
				0: 'Page links',
				...config.menus,
			},
			value,
			( v ) => onChange( Number( v ) ),
			attrs
		)
	);
	register( 'multiselect', ( { field, value, onChange, attrs } ) => {
		const list = el( 'select', {
			...attrs,
			multiple: true,
		} );
		for ( const [ key, name ] of Object.entries( field.options ) ) {
			list.add( new Option( name, key, false, value.includes( key ) ) );
		}
		list.onchange = () =>
			onChange(
				[ ...list.selectedOptions ].map( ( option ) => option.value )
			);
		const search = el( 'input', {
			type: 'search',
			'aria-label': 'Filter ' + attrs[ 'aria-label' ],
			placeholder: 'Filter options',
		} );
		search.oninput = () => {
			for ( const option of list.options ) {
				option.hidden = ! option.text
					.toLowerCase()
					.includes( search.value.toLowerCase() );
			}
		};
		return el( 'div', {}, search, list );
	} );
	register( 'choose', ( { field, value, onChange, attrs } ) => {
		const group = el( 'div', {
			...attrs,
			role: 'group',
			class: 'oxilay-row',
		} );
		for ( const [ key, name ] of Object.entries( field.options ) ) {
			group.append(
				button(
					name,
					() => {
						for ( const item of group.children ) {
							item.setAttribute(
								'aria-pressed',
								String( item.value === key )
							);
						}
						onChange( key );
					},
					{
						value: key,
						'aria-pressed': String( value === key ),
					}
				)
			);
		}
		return group;
	} );
	register( 'switcher', ( { value, onChange, attrs } ) => {
		const input = el( 'input', {
			...attrs,
			type: 'checkbox',
			onchange: ( e ) => onChange( e.target.checked ),
		} );
		input.checked = Boolean( value );
		return input;
	} );
	register( 'color', ( { value, onChange, attrs } ) =>
		OxilayDesign.colors( attrs[ 'aria-label' ], value, onChange, true )
	);
	for ( const kind of [ 'slider', 'dimensions' ] ) {
		register( kind, ( { field, value, onChange, attrs } ) => {
			const units = field.size_units || [
				'px',
				'%',
				'em',
				'rem',
				'vw',
				'vh',
			];
			const current = {
				...( value || {} ),
				unit: value?.unit || units[ 0 ],
			};
			const box = el( 'div', {
				class: 'oxilay-measures',
				role: 'group',
				...attrs,
			} );
			const keys =
				kind === 'slider'
					? [ 'size' ]
					: [ 'top', 'right', 'bottom', 'left' ];
			for ( const key of keys ) {
				const title = attrs[ 'aria-label' ] + ' ' + key;
				const input = el( 'input', {
					'aria-label': title,
					type: 'number',
					min: field.min,
					max: field.max,
					step: field.step || 'any',
				} );
				input.value = current[ key ] ?? '';
				if ( kind === 'slider' ) {
					const range = el( 'input', {
						type: 'range',
						min: field.min ?? 0,
						max: field.max ?? 100,
						step: field.step ?? 1,
						'aria-label': title + ' slider',
					} );
					range.value = input.value || range.min;
					range.onchange = () => {
						input.value = range.value;
						current[ key ] = Number( range.value );
						onChange( {
							...current,
						} );
					};
					input.oninput = () => {
						range.value = input.value;
					};
					box.append( range );
				}
				input.onchange = () => {
					current[ key ] =
						input.value === '' ? '' : Number( input.value );
					onChange( {
						...current,
					} );
				};
				box.append( el( 'label', {}, key, input ) );
			}
			box.append(
				select(
					Object.fromEntries(
						units.map( ( unit ) => [ unit, unit ] )
					),
					current.unit,
					( unit ) => {
						current.unit = unit;
						onChange( {
							...current,
						} );
					},
					{
						'aria-label': attrs[ 'aria-label' ] + ' unit',
					}
				)
			);
			return box;
		} );
	}
	for ( const kind of [ 'image', 'gallery' ] ) {
		register( kind, ( { value, onChange } ) => {
			const many = kind === 'gallery';
			let ids;
			if ( many ) {
				ids = value;
			} else if ( value ) {
				ids = [ value ];
			} else {
				ids = [];
			}
			const box = el( 'div', {
				class: 'oxilay-media',
			} );
			const choose = button(
				ids.length ? 'Replace ' + kind : 'Choose ' + kind,
				() => {
					const picker = wp.media( {
						title: 'Select images',
						library: {
							type: 'image',
						},
						multiple: many,
					} );
					picker.on( 'open', () =>
						picker
							.state()
							.get( 'selection' )
							.reset(
								ids.map( ( id ) => wp.media.attachment( id ) )
							)
					);
					picker.on( 'select', () => {
						const selected = picker
							.state()
							.get( 'selection' )
							.pluck( 'id' );
						onChange( many ? selected : selected[ 0 ] || 0 );
					} );
					picker.open();
				}
			);
			const thumbs = el( 'div', {
				class: 'oxilay-thumbnails',
			} );
			for ( const id of ids ) {
				const img = el( 'img', {
					alt: 'Media #' + id,
				} );
				thumbs.append( img );
				const attachment = wp.media.attachment( id );
				const show = () => {
					img.src =
						attachment.get( 'sizes' )?.thumbnail?.url ||
						attachment.get( 'url' );
				};
				if ( attachment.get( 'url' ) ) {
					show();
				} else {
					attachment
						.fetch()
						.done( show )
						.fail( () => img.remove() );
				}
			}
			if ( ids.length ) {
				box.append( thumbs );
			}
			box.append(
				el(
					'div',
					{
						class: 'oxilay-row',
					},
					choose,
					...( ids.length
						? [ button( 'Clear', () => onChange( many ? [] : 0 ) ) ]
						: [] )
				)
			);
			return box;
		} );
	}
	const openItems = new Map();
	register( 'items', ( { field, value, onChange, config } ) => {
		const remember = field.repeaterKey;
		const selected = Math.min(
			openItems.get( remember ) ?? 0,
			value.length - 1
		);
		function change( items, index = selected ) {
			if ( remember ) {
				openItems.set( remember, index );
			}
			value = items;
			onChange( items );
		}
		const list = el( 'div', {
			class: 'oxilay-repeater',
		} );
		if (
			field.options.image?.kind === 'image' &&
			field.options.caption?.kind === 'text' &&
			Object.keys( field.options ).length === 2
		) {
			list.append(
				button( 'Add images', () => {
					const picker = wp.media( {
						title: 'Add images',
						library: { type: 'image' },
						multiple: true,
					} );
					picker.on( 'select', () => {
						const selection = picker
							.state()
							.get( 'selection' )
							.toJSON();
						if ( ! selection.length ) {
							return;
						}
						const items = value.filter(
							( item ) => item.image || item.caption
						);
						for ( const media of selection ) {
							items.push( {
								image: media.id,
								caption:
									typeof media.caption === 'string'
										? media.caption
										: '',
							} );
						}
						change( items, items.length - selection.length );
					} );
					picker.open();
				} )
			);
		}
		value.forEach( ( item, i ) => {
			const row = el(
				'details',
				{
					class: 'oxilay-item',
					open: ! remember || selected === i,
				},
				el(
					'summary',
					{},
					el(
						'span',
						{},
						item.title ||
							item.caption ||
							( field.itemName || 'Item' ) + ' ' + ( i + 1 )
					)
				)
			);
			if ( remember ) {
				row.addEventListener( 'toggle', () => {
					if ( ! row.isConnected || ! row.open ) {
						return;
					}
					openItems.set( remember, i );
					for ( const other of list.querySelectorAll(
						':scope > details[open]'
					) ) {
						if ( other !== row ) {
							other.open = false;
						}
					}
				} );
			}
			for ( const [ k, f ] of Object.entries( field.options ) ) {
				if ( visible( f, item ) ) {
					row.append(
						fieldRow(
							f.label || k,
							contentField(
								k,
								{
									...f,
									live: [ 'text', 'textarea' ].includes(
										f.kind
									),
								},
								item[ k ],
								( v ) => {
									// A trailing change after live input must retain item identities for sorting.
									if ( value[ i ][ k ] === v ) {
										return;
									}
									const items = structuredClone( value );
									items[ i ][ k ] = v;
									if ( k === 'title' || k === 'caption' ) {
										row.querySelector(
											'summary span'
										).textContent =
											v || field.itemName || 'Item';
									}
									change( items, i );
								},
								config
							)
						)
					);
				}
			}
			function move( delta ) {
				const items = value.slice();
				items.splice( i + delta, 0, items.splice( i, 1 )[ 0 ] );
				change( items, i + delta );
			}
			row.append(
				el(
					'div',
					{
						class: 'oxilay-row',
					},
					button( icon( 'arrow-up' ), () => move( -1 ), {
						disabled: ! i,
						'aria-label': 'Move item up',
					} ),
					button( icon( 'arrow-down' ), () => move( 1 ), {
						disabled: i + 1 === value.length,
						'aria-label': 'Move item down',
					} ),
					button( 'Copy', () =>
						change(
							[
								...value.slice( 0, i + 1 ),
								{
									...structuredClone( value[ i ] ),
									...( field.isTabs ? { oxCopyTab: i } : {} ),
								},
								...value.slice( i + 1 ),
							],
							i + 1
						)
					),
					button( 'Remove', () =>
						change( value.filter( ( _, j ) => j !== i ) )
					)
				)
			);
			list.append( row );
		} );
		list.append(
			button( 'Add ' + ( field.itemName || 'item' ).toLowerCase(), () =>
				change( [ ...value, defaults( field.options ) ], value.length )
			)
		);
		return list;
	} );
	register( 'rich', ( { attrs, value, onChange: change } ) => {
		const edit = el( 'div', {
			class: 'oxilay-rich',
			contenteditable: true,
			role: 'textbox',
			...attrs,
		} );
		edit.innerHTML = value;
		edit.onpaste = ( e ) => {
			e.preventDefault();
			document.execCommand(
				'insertText',
				false,
				e.clipboardData.getData( 'text/plain' )
			);
		};
		edit.ondrop = ( e ) => e.preventDefault();
		edit.oninput = edit.onblur = () => {
			if ( edit.innerHTML !== value ) {
				value = edit.innerHTML;
				change( value );
			}
		};
		const tools = el( 'div', {
			class: 'oxilay-row',
		} );
		for ( const [ name, cmd ] of [
			[ 'Bold', 'bold' ],
			[ 'Italic', 'italic' ],
			[ 'Underline', 'underline' ],
			[ 'List', 'insertUnorderedList' ],
			[ 'Numbered', 'insertOrderedList' ],
			[ 'Clear', 'removeFormat' ],
		] ) {
			tools.append(
				button(
					name,
					() => {
						edit.focus();
						document.execCommand( cmd );
					},
					{
						onmousedown: ( e ) => e.preventDefault(),
					}
				)
			);
		}
		return el( 'div', {}, tools, edit );
	} );
	const samples = {
		tracks: 'e.g. 1fr 2fr or 120px auto',
		length: 'e.g. 16px or 50%',
		color: 'e.g. #2244cc',
		number: 'e.g. 1.5',
		integer: 'e.g. 2',
		shadow: '0 4px 12px #0003',
		transform: 'e.g. scale(1.1)',
		time: 'e.g. 200ms',
	};
	register(
		'css-value',
		( { field, value, onChange: change, attrs, config } ) => {
			const key = field.property;
			const kind = Object.values( config.controls )
				.map( ( group ) => group[ key ] )
				.find( Boolean );
			if ( ! kind ) {
				return el( 'small', {}, 'Unknown CSS property: ' + key );
			}
			if ( kind === 'edges' && window.OxilayDesign ) {
				return OxilayDesign.field(
					key,
					value,
					change,
					attrs[ 'aria-label' ]
				);
			}
			if ( [ 'length', 'line-height', 'time' ].includes( kind ) ) {
				return OxilayDesign.measure(
					key,
					attrs[ 'aria-label' ],
					value,
					change
				);
			}
			let input;
			if ( kind.includes( '|' ) ) {
				input = select(
					{
						'': 'Inherit',
						...Object.fromEntries(
							kind
								.split( '|' )
								.map( ( option ) => [
									option,
									label( option.replace( /^oxilay-/, '' ) ),
								] )
						),
					},
					value,
					change
				);
			} else {
				const numeric = kind === 'number' || kind === 'integer';
				let _step;
				if ( numeric ) {
					if ( kind === 'integer' ) {
						_step = 1;
					} else {
						_step = 'any';
					}
				} else {
					_step = undefined;
				}
				let _min;
				if ( kind === 'integer' ) {
					_min = -999999;
				} else if ( kind === 'number' ) {
					_min = 0;
				} else {
					_min = undefined;
				}
				let _max;
				if ( kind === 'integer' ) {
					_max = 999999;
				} else if ( key === 'opacity' ) {
					_max = 1;
				} else {
					_max = undefined;
				}
				input = el( 'input', {
					type: numeric ? 'number' : 'text',
					placeholder: numeric ? '—' : samples[ kind ],
					step: _step,
					min: _min,
					max: _max,
				} );
				input.value = value ?? '';
				input.onchange = () => {
					if ( ! input.reportValidity() ) {
						return;
					}
					const v = input.value.trim();
					const pattern = config.patterns[ kind ];
					const end = pattern.lastIndexOf( '/' );
					const valid = new RegExp(
						pattern.slice( 1, end ),
						pattern.slice( end + 1 ).replace( 'D', '' )
					);
					if (
						v &&
						( ! valid.test( v ) || ! CSS.supports( key, v ) )
					) {
						input.setCustomValidity(
							'Use a supported value, ' + samples[ kind ] + '.'
						);
						input.reportValidity();
						return;
					}
					input.setCustomValidity( '' );
					input.value = v;
					change( v );
				};
				input.oninput = () => input.setCustomValidity( '' );
			}
			input.setAttribute( 'aria-label', attrs[ 'aria-label' ] );
			return key === 'font-family'
				? window.OxilayFonts.enhance( input, value )
				: input;
		}
	);
	function styleField( key, value, change ) {
		const kind = Object.values( window.oxilayConfig.controls )
			.map( ( group ) => group[ key ] )
			.find( Boolean );
		if ( [ 'length', 'line-height', 'time', 'edges' ].includes( kind ) ) {
			return OxilayDesign.field( key, value, change );
		}
		const field = {
			kind: 'css-value',
			property: key,
		};
		const view = contentField(
			key,
			field,
			value,
			change,
			window.oxilayConfig
		);
		const reset = button(
			icon( 'undo' ),
			() => {
				const input = view.matches( 'select,input' )
					? view
					: view.querySelector( 'select,input' );
				if ( input ) {
					input.value = '';
					input.setCustomValidity( '' );
				}
				change( '' );
			},
			{
				title: 'Reset ' + label( key ),
				'aria-label': 'Reset ' + key,
			}
		);
		return el(
			'div',
			{
				class: 'oxilay-style-field',
			},
			fieldRow( key, view ),
			reset
		);
	}
	function confirmAction( message ) {
		// Keep destructive operations synchronous, including during session recovery.
		// eslint-disable-next-line no-alert
		return window.confirm( message );
	}
	return {
		el,
		icon,
		label,
		button,
		select,
		options,
		defaults,
		fieldRow,
		contentField,
		styleField,
		visible,
		confirmAction,
	};
} )();
