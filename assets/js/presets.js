/* global oxilayConfig, OxilayUI, OxilayDesign */
window.OxilayPresets = ( () => {
	const cfg = oxilayConfig;
	const { el, button, icon, select, fieldRow, contentField, label } =
		OxilayUI;
	const { popover, section, field, spacing } = OxilayDesign;
	const groups = cfg.presetGroups;
	const devices = [ 'desktop', 'tablet', 'mobile' ];
	const collection = () => cfg.design.values.presets;
	const title = ( key ) =>
		key === 'css-filter' ? 'CSS Filters' : label( key );
	const newId = () =>
		'p' +
		Array.from( crypto.getRandomValues( new Uint8Array( 8 ) ), ( n ) =>
			n.toString( 16 ).padStart( 2, '0' )
		).join( '' );
	const heading = ( id ) => /^h[1-6]$/.test( id );
	const custom = ( id ) => /^p[a-f0-9]{16}$/.test( id );
	const devicesOf = ( styles, size ) =>
		Object.assign(
			{},
			...devices
				.slice( 0, devices.indexOf( size ) + 1 )
				.map( ( d ) => styles?.[ d ] )
		);
	const summary = ( p ) => {
		const values = devicesOf( p.styles, 'desktop' );
		if ( p.group !== 'typography' ) {
			return (
				Object.keys( values ).map( label ).join( ', ' ) ||
				title( p.group )
			);
		}
		const family = values[ 'font-family' ] || '';
		const token = family.match( /^var\(--oxilay-font-([^,)]+)/ )?.[ 1 ];
		return (
			[
				window.OxilayFonts.label(
					token
						? cfg.design.values[ 'font-' + token ] ||
								cfg.design.values.custom?.[ token ]?.value
						: family
				),
				values[ 'font-size' ],
				values[ 'font-weight' ],
			]
				.filter( Boolean )
				.join( ' · ' ) || 'Typography'
		);
	};
	function sample( p ) {
		const mark = el(
			'span',
			{
				class: 'oxilay-token-preview',
			},
			p.group === 'typography' ? 'Aa' : icon( 'sliders' )
		);
		const values = devicesOf( p.styles, 'desktop' );
		for ( const prop of [
			'font-family',
			'font-weight',
			'font-style',
			'text-transform',
		] ) {
			if ( values[ prop ] ) {
				mark.style.setProperty( prop, values[ prop ] );
			}
		}
		return mark;
	}

	// Keep a reference per widget part and state. Edits detach just the affected
	// group, copying all breakpoint values in the same reversible command.
	function binding( node, target, state, device, commit, manage ) {
		const properties = ( size ) =>
			node.style?.[ size ]?.[ target ]?.[ state ] || {};
		const reference = ( group ) => properties( 'desktop' )[ '@' + group ];
		const resolve = ( group ) => {
			const ref = reference( group );
			if ( ! ref ) {
				return null;
			}
			const item = collection()[ ref.id ];
			return item?.group === group
				? item
				: {
						name: 'Deleted style',
						group,
						styles: ref.fallback,
				  };
		};
		function effective( size ) {
			const merged = {};
			for ( const group of Object.keys( groups ) ) {
				const p = resolve( group );
				if ( p ) {
					Object.assign( merged, devicesOf( p.styles, size ) );
				}
			}
			return Object.assign( merged, properties( size ) );
		}
		function write( {
			updates = {},
			size = device,
			group,
			id,
			keep = false,
		} ) {
			const style = structuredClone( node.style || {} );
			const rules = ( d ) => {
				style[ d ] ??= {};
				style[ d ][ target ] ??= {};
				return ( style[ d ][ target ][ state ] ??= {} );
			};
			for ( const [ key, keys ] of Object.entries( groups ) ) {
				const linked = resolve( key );
				const touched = Object.keys( updates ).some( ( prop ) =>
					keys.includes( prop )
				);
				// Flex and Grid share gap and alignment. Keep only one active source.
				const overlaps =
					id &&
					keys.some( ( prop ) => groups[ group ].includes( prop ) );
				if (
					key !== group &&
					! ( linked && ( touched || overlaps ) )
				) {
					continue;
				}
				const retain = key !== group || keep;
				for ( const d of devices ) {
					const current = style[ d ]?.[ target ]?.[ state ];
					if ( current ) {
						for ( const prop of keys ) {
							delete current[ prop ];
						}
					}
					const copy = retain && linked?.styles?.[ d ];
					if ( copy ) {
						for ( const [ prop, value ] of Object.entries(
							copy
						) ) {
							if ( ! id || ! groups[ group ].includes( prop ) ) {
								rules( d )[ prop ] = value;
							}
						}
					}
				}
				delete rules( 'desktop' )[ '@' + key ];
			}
			if ( id ) {
				rules( 'desktop' )[ '@' + group ] = {
					id,
					fallback: structuredClone( collection()[ id ].styles ),
				};
			}
			for ( const [ key, value ] of Object.entries( updates ) ) {
				if ( value ) {
					rules( size )[ key ] = value;
				} else {
					delete rules( size )[ key ];
				}
			}
			commit( style, Boolean( group ) );
		}
		function attach( row, group ) {
			const name =
				group === 'typography'
					? 'Global typography'
					: 'Global ' + title( group ).toLowerCase();
			const bar = row.querySelector( '.oxilay-caption' ) || row;
			const trigger = button(
				icon( 'globe' ),
				() => popover( trigger, name, menu ),
				{
					class: 'oxilay-global-trigger oxilay-group-global',
					'aria-label': name,
					'aria-expanded': false,
					'aria-haspopup': 'dialog',
				}
			);
			const badge = el( 'small', {
				class: 'oxilay-preset-badge',
			} );
			function sync() {
				const p = resolve( group );
				trigger.title = p ? name + ' · ' + p.name : name;
				trigger.dataset.linked = String( !! p );
				badge.textContent = p?.name || '';
				badge.hidden = ! p;
				const count = bar.querySelector( '.oxilay-group-value' );
				if ( count ) {
					count.hidden = Boolean( p );
				}
			}
			function menu( close ) {
				const search = el( 'input', {
					type: 'search',
					'aria-label': 'Search ' + name.toLowerCase(),
					placeholder: 'Search styles…',
				} );
				const list = el( 'div', {
					class: 'oxilay-global-options',
				} );
				const box = el(
					'div',
					{
						class: 'oxilay-global-picker',
					},
					search,
					list
				);
				function draw() {
					list.replaceChildren();
					for ( const [ id, item ] of Object.entries(
						collection()
					) ) {
						if (
							item.group !== group ||
							! item.name
								.toLowerCase()
								.includes( search.value.trim().toLowerCase() )
						) {
							continue;
						}
						const b = button(
							sample( item ),
							() => {
								close();
								write( {
									group,
									id,
								} );
							},
							{
								'aria-label': 'Use ' + item.name,
								'aria-pressed': id === reference( group )?.id,
							}
						);
						b.append(
							el(
								'span',
								{},
								item.name,
								el( 'small', {}, summary( item ) )
							)
						);
						if ( id === reference( group )?.id ) {
							b.append( icon( 'check' ) );
						}
						list.append( b );
					}
					if ( ! list.children.length ) {
						list.append(
							el(
								'p',
								{},
								search.value
									? 'No matches.'
									: 'No saved styles in this group.'
							)
						);
					}
				}
				search.oninput = draw;
				draw();
				if ( reference( group ) ) {
					box.append(
						button(
							'Unlink and keep style',
							() => {
								close();
								write( {
									group,
									keep: true,
								} );
							},
							{
								class: 'oxilay-unlink',
							}
						)
					);
				}
				if ( cfg.designEndpoint ) {
					box.append(
						button(
							'Manage global styles',
							() => {
								close();
								manage( group );
							},
							{
								class: 'oxilay-unlink',
							}
						)
					);
				}
				return box;
			}
			bar.insertBefore(
				badge,
				bar.querySelector( '.oxilay-edit-effect' )
			);
			bar.insertBefore( trigger, bar.querySelector( '.oxilay-reset' ) );
			sync();
			return sync;
		}
		return {
			write,
			attach,
			effective,
			reference,
		};
	}
	function sections( update, themeRows, initialDevice, onDevice ) {
		function store( id, item ) {
			const next = {
				...collection(),
			};
			if ( item ) {
				next[ id ] = item;
			} else {
				delete next[ id ];
			}
			update( 'presets', next );
		}
		function entry( id ) {
			const item = collection()[ id ];
			const details = el( 'span', {
				class: 'oxilay-preset-description',
			} );
			const row = el( 'div', {
				class: 'oxilay-preset-entry',
			} );
			const edit = button(
				icon( 'edit' ),
				() => popover( edit, collection()[ id ].name, editor ),
				{
					class: 'oxilay-edit-effect',
					'aria-expanded': false,
					'aria-haspopup': 'dialog',
				}
			);
			function sync() {
				const p = collection()[ id ];
				details.replaceChildren(
					el( 'strong', {}, p.name ),
					el( 'small', {}, summary( p ) )
				);
				edit.title = 'Edit ' + p.name;
				edit.setAttribute( 'aria-label', 'Edit ' + p.name );
				row.replaceChildren( sample( p ), details, edit );
			}
			function editor( close ) {
				const box = el( 'div', {
					class: 'oxilay-preset-editor',
				} );
				const p = () => collection()[ id ];
				let size = initialDevice;
				function patch( delta ) {
					store( id, {
						...p(),
						...delta,
					} );
					sync();
				}
				if ( custom( id ) ) {
					const name = el( 'input', {
						'aria-label': 'Style name',
						maxlength: 48,
					} );
					name.value = p().name;
					name.onchange = () => {
						name.value = name.value.trim() || p().name;
						patch( {
							name: name.value,
						} );
						box
							.closest( '.oxilay-popover' )
							.querySelector( 'header strong' ).textContent =
							name.value;
					};
					box.append( fieldRow( 'Name', name ) );
				}
				if ( heading( id ) ) {
					const groupTitle =
						'Apply to all ' + item.name + ' headings';
					box.append(
						fieldRow(
							groupTitle,
							contentField(
								groupTitle,
								{
									kind: 'switcher',
								},
								p().apply,
								( v ) =>
									patch( {
										apply: v,
									} ),
								cfg
							)
						)
					);
				}
				const nav = el( 'div', {
					class: 'oxilay-device-bar',
				} );
				const body = el( 'div', {
					class: 'oxilay-fold-body oxilay-popup-fields',
					'data-group': title( item.group ),
				} );
				const change = ( updates ) => {
					const styles = {
						...p().styles,
					};
					const values = {
						...styles[ size ],
					};
					for ( const [ key, value ] of Object.entries( updates ) ) {
						if ( value ) {
							values[ key ] = value;
						} else {
							delete values[ key ];
						}
					}
					if ( Object.keys( values ).length ) {
						styles[ size ] = values;
					} else {
						delete styles[ size ];
					}
					patch( {
						styles,
					} );
				};
				function render() {
					nav.replaceChildren();
					for ( const d of devices ) {
						nav.append(
							button(
								icon( d ),
								() => {
									size = initialDevice = d;
									onDevice( d );
									render();
								},
								{
									'aria-label': 'Style ' + d,
									'aria-pressed': size === d,
									title: label( d ),
								}
							)
						);
					}
					const data = p().styles[ size ] || {};
					const fallback =
						size === 'desktop'
							? {}
							: devicesOf(
									p().styles,
									size === 'tablet' ? 'desktop' : 'tablet'
							  );
					const fields =
						p().group === 'spacing'
							? [ 'margin', 'padding' ].map( ( key ) =>
									spacing( key, data, change )
							  )
							: groups[ p().group ].map( ( key ) =>
									field(
										key,
										data[ key ],
										( v ) =>
											change( {
												[ key ]: v,
											} ),
										undefined,
										true,
										fallback[ key ]
									)
							  );
					body.replaceChildren( ...fields );
				}
				render();
				box.append( nav, body );
				if ( custom( id ) ) {
					const remove = button(
						'Delete style',
						() => {
							if (
								! OxilayUI.confirmAction(
									'Delete this style? Linked widgets will use their saved fallback.'
								)
							) {
								return;
							}
							close();
							row.remove();
							store( id, null );
						},
						{
							class: 'oxilay-delete',
						}
					);
					box.append( remove );
				}
				return box;
			}
			row.onclick = ( e ) => {
				if ( ! e.target.closest( 'button' ) ) {
					edit.click();
				}
			};
			sync();
			return {
				row,
				edit,
			};
		}
		const only = ( check ) =>
			Object.keys( collection() )
				.filter( check )
				.map( ( id ) => entry( id ).row );
		function library( typo ) {
			const list = el(
				'div',
				{
					class: 'oxilay-preset-list',
				},
				...only(
					( id ) =>
						! heading( id ) &&
						( collection()[ id ].group === 'typography' ) === typo
				)
			);
			const options = Object.keys( groups ).filter(
				( k ) => k !== 'typography'
			);
			const type = select(
				Object.fromEntries( options.map( ( k ) => [ k, title( k ) ] ) ),
				options[ 0 ],
				() => {},
				{
					'aria-label': 'Style group',
				}
			);
			const add = button(
				typo ? 'Add typography' : 'Add style',
				() => {
					const group = typo ? 'typography' : type.value;
					const id = newId();
					const count =
						Object.keys( collection() ).filter(
							( k ) =>
								custom( k ) && collection()[ k ].group === group
						).length + 1;
					store( id, {
						name: title( group ) + ' ' + count,
						group,
						styles: {
							desktop: typo
								? {
										'font-size': '16px',
								  }
								: {},
						},
					} );
					const created = entry( id );
					list.append( created.row );
					created.edit.scrollIntoView( {
						block: 'nearest',
					} );
					created.edit.click();
				},
				{
					class: 'oxilay-add-global',
				}
			);
			add.prepend( icon( 'plus' ) );
			return section(
				typo ? 'Global Typography' : 'Global Styles',
				typo
					? [ list, add ]
					: [ list, fieldRow( 'Style group', type ), add ],
				false,
				'site'
			);
		}
		const fonts = library( true );
		const manage = button(
			'Manage global typography',
			() => {
				fonts.open = true;
				fonts.querySelector( 'summary' ).focus( {
					preventScroll: true,
				} );
				fonts.scrollIntoView( {
					block: 'start',
				} );
			},
			{
				class: 'oxilay-add-global',
			}
		);
		const headings = el(
			'div',
			{
				class: 'oxilay-preset-list',
			},
			...only( heading )
		);
		const typography = section(
			'Typography',
			[
				el( 'h3', {}, 'Body & links' ),
				...themeRows,
				el( 'h3', {}, 'Heading styles' ),
				headings,
				el(
					'p',
					{},
					'Use the pencil to set each heading or enable it as the default across Oxilay.'
				),
				manage,
			],
			false,
			'site'
		);
		return {
			fonts,
			other: library( false ),
			typography,
		};
	}
	return {
		binding,
		sections,
	};
} )();
