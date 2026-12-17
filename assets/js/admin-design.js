/* global oxilayAdminDesign */
( () => {
	const root = document.querySelector( '#ox-design' );
	if ( ! root ) {
		return;
	}
	const { fields, endpoint, nonce } = oxilayAdminDesign;
	const panel = root.querySelector( '#ox-fields' );
	const tabs = root.querySelectorAll( '[data-tab]' );
	const save = root.querySelector( '[data-save]' );
	const discard = root.querySelector( '[data-discard]' );
	const status = root.querySelector( '[data-status]' );
	const question = root.querySelector( 'dialog' );
	const units = [ 'px', '%', 'em', 'rem', 'vw', 'vh', 'ch' ];
	const devices = [ 'desktop', 'tablet', 'mobile' ];
	const builtins = [ 'primary', 'secondary', 'text', 'accent' ];
	const titles = {
		color: 'Global colors',
		font: 'Global fonts',
		size: 'Global sizes',
		typography: 'Typography',
		body: 'Body',
		layout: 'Layout & spacing',
		elements: 'Elements',
	};
	let saved = oxilayAdminDesign.design;
	let values = copy();
	let current = 'color',
		device = 'desktop',
		dirty = false,
		busy = false;
	function copy() {
		const data = structuredClone( saved.values );
		for ( const key of [
			'darkColors',
			'pageSpacing',
			'presets',
			'custom',
		] ) {
			data[ key ] = { ...data[ key ] };
		}
		return data;
	}
	function node( tag, cls, ...children ) {
		const el = document.createElement( tag );
		el.className = cls;
		el.append( ...children );
		return el;
	}
	const row = ( cls, ...children ) => node( 'div', cls, ...children );
	function button( text, click, cls = 'ox-btn' ) {
		const el = node( 'button', cls, text );
		el.type = 'button';
		el.onclick = click;
		return el;
	}
	function change() {
		dirty = true;
		save.disabled = discard.disabled = false;
		status.className = '';
		status.textContent = 'Unsaved changes';
	}
	function input( label, value, onInput, type = 'text' ) {
		const el = node( 'input', '' );
		el.setAttribute( 'aria-label', label );
		el.type = type;
		el.value = value || '';
		el.oninput = () => {
			onInput( el.value );
			change();
		};
		return el;
	}
	function select( label, options, value, onChange, edit = true ) {
		const el = node( 'select', '' );
		el.setAttribute( 'aria-label', label );
		for ( const item of options ) {
			const [ id, name ] = Array.isArray( item ) ? item : [ item, item ];
			el.add( new Option( name, id ) );
		}
		el.value = value;
		el.onchange = () => {
			onChange( el.value );
			if ( edit ) {
				change();
			}
		};
		return el;
	}
	function confirmEdit( title, action ) {
		question.querySelector( 'h2' ).textContent = title;
		question.returnValue = '';
		question.addEventListener(
			'close',
			() => {
				if ( question.returnValue === 'yes' ) {
					action();
				}
			},
			{ once: true }
		);
		question.showModal();
	}
	const { splitHex, panelFor } = window.OxilayColor;
	let dismissColor = () => {};
	function colorField(
		label,
		value,
		commit,
		fallback = () => '',
		required = false
	) {
		const picker = button( '', open, 'ox-chip-base' );
		picker.setAttribute( 'aria-label', label + ' picker' );
		picker.setAttribute( 'aria-haspopup', 'dialog' );
		picker.setAttribute( 'aria-expanded', 'false' );
		const text = input( label, value, ( v ) => {
			commit( v.trim() );
			refresh();
		} );
		text.placeholder = 'Default';
		const percent = button( '', open, 'ox-percent' );
		percent.setAttribute( 'aria-haspopup', 'dialog' );
		percent.setAttribute( 'aria-expanded', 'false' );
		function refresh() {
			const color = text.value.trim() || fallback();
			const [ hex, alpha ] = splitHex( color );
			picker.dataset.color = color || '';
			picker.dataset.empty = String( ! hex );
			picker.style.setProperty( '--chip', hex ? color : 'transparent' );
			percent.textContent = hex
				? Math.round( ( alpha * 100 ) / 255 ) + '%'
				: '—';
			percent.setAttribute(
				'aria-label',
				label + ' opacity ' + percent.textContent
			);
		}
		function apply( next ) {
			text.value = next;
			text.dispatchEvent( new Event( 'input' ) );
		}
		function open( event ) {
			const trigger = event.currentTarget;
			dismissColor();
			const dialog = node( 'dialog', 'ox-spectrum-dialog' );
			const close = ( restore = false ) => {
				if ( ! dialog.isConnected ) {
					return;
				}
				dialog.close();
				dialog.remove();
				trigger.setAttribute( 'aria-expanded', 'false' );
				dismissColor = () => {};
				if ( restore ) {
					trigger.focus( { preventScroll: true } );
				}
			};
			dismissColor = () => close();
			dialog.setAttribute( 'aria-label', label + ' color picker' );
			const exit = button( '×', () => close( true ), 'ox-icon' );
			exit.setAttribute( 'aria-label', 'Close color picker' );
			dialog.append(
				row( 'ox-head', node( 'strong', '', label ), exit ),
				panelFor(
					picker,
					label,
					apply,
					required ? null : () => apply( '' ),
					close
				)
			);
			root.append( dialog );
			trigger.setAttribute( 'aria-expanded', 'true' );
			dialog.oncancel = () => close( true );
			dialog.onpointerdown = ( e ) => {
				if ( e.target === dialog ) {
					close( true );
				}
			};
			dialog.showModal();
			const box = picker.getBoundingClientRect();
			dialog.style.left =
				Math.max(
					6,
					Math.min( box.left, innerWidth - dialog.offsetWidth - 8 )
				) + 'px';
			const top =
				box.bottom + dialog.offsetHeight + 10 < innerHeight
					? box.bottom + 6
					: box.top - dialog.offsetHeight - 6;
			dialog.style.top =
				Math.max(
					6,
					Math.min( top, innerHeight - dialog.offsetHeight - 8 )
				) + 'px';
		}
		refresh();
		const control = row( 'ox-color-input', picker, text, percent );
		if ( label.endsWith( ' light' ) || label.endsWith( ' dark' ) ) {
			control.dataset.caption = label.endsWith( ' light' )
				? 'Light'
				: 'Dark';
		}
		control.refresh = refresh;
		return control;
	}
	function unitField( label, value, commit, allowNumber = false ) {
		const match = /^(-?(?:\d+|\d*\.\d+))([a-z%]*)$/.exec( value || '' );
		if ( value && ! match ) {
			return row(
				'ox-linked',
				node( 'code', '', value ),
				button( 'Reset', () => {
					commit( '' );
					change();
					draw();
				} )
			);
		}
		const choices = allowNumber ? [ [ '', 'Unitless' ], ...units ] : units;
		let unit = match?.[ 2 ] || ( allowNumber ? '' : 'px' );
		const number = input(
			label,
			match?.[ 1 ] || '',
			( v ) => commit( v ? v + unit : '' ),
			'number'
		);
		number.step = 'any';
		number.placeholder = '—';
		const selector = select( label + ' unit', choices, unit, ( v ) => {
			unit = v;
			commit( number.value ? number.value + unit : '' );
		} );
		return row( 'ox-unit', number, selector );
	}
	function styleControl( name, property, value, commit ) {
		if ( property.includes( 'color' ) ) {
			return colorField( name, value, commit );
		}
		if ( property === 'font-family' ) {
			const control = input( name, value, ( v ) =>
				commit( window.OxilayFonts.resolve( v.trim() ) )
			);
			return window.OxilayFonts.suggest( control, value );
		}
		return unitField( name, value, commit, property === 'line-height' );
	}
	function field( label, control ) {
		return row( 'ox-setting', node( 'span', '', label ), control );
	}
	function group( section, heading = section ) {
		if ( heading ) {
			panel.append( node( 'h3', 'ox-group-title', heading ) );
		}
		for ( const [ key, [ category, name, property ] ] of Object.entries(
			fields
		) ) {
			if ( category === section ) {
				panel.append(
					field(
						name,
						styleControl( name, property, values[ key ], ( v ) => {
							values[ key ] = v;
						} )
					)
				);
			}
		}
	}
	function token( key, custom = false ) {
		const entry = custom ? values.custom[ key ] : null;
		const fieldKey = current === 'font' ? 'font-' + key : key;
		const label = custom ? entry.name : fields[ fieldKey ][ 1 ];
		const name = custom
			? input( 'Variable name', label, ( v ) => {
					entry.name = v;
			  } )
			: node( 'strong', '', label );
		const read = () => ( custom ? entry.value : values[ fieldKey ] );
		const write = ( v ) => {
			if ( custom ) {
				entry.value = v;
			} else {
				values[ fieldKey ] = v;
			}
		};
		const line = row( 'ox-token ox-' + current + '-row', name );
		if ( current === 'color' ) {
			const night = colorField(
				label + ' dark',
				values.darkColors[ key ],
				( v ) => {
					if ( v ) {
						values.darkColors[ key ] = v;
					} else {
						delete values.darkColors[ key ];
					}
				},
				read
			);
			night.querySelector( 'input[type=text]' ).placeholder = 'Use light';
			line.append(
				colorField(
					label + ' light',
					read(),
					( v ) => {
						write( v );
						night.refresh();
					},
					undefined,
					true
				),
				night
			);
		} else {
			line.append(
				styleControl(
					label,
					current === 'font' ? 'font-family' : 'width',
					read(),
					write
				)
			);
			if ( current === 'font' ) {
				const preview = node( 'span', 'ox-font-sample', 'Aa Bb' );
				preview.style.fontFamily = window.OxilayFonts.use( read() );
				line.addEventListener( 'change', () => {
					preview.style.fontFamily = window.OxilayFonts.use( read() );
				} );
				line.append( preview );
			}
		}
		if ( custom ) {
			line.append( removeButton( values.custom, key ) );
		}
		panel.append( line );
	}
	function removeButton( collection, key ) {
		const remove = button(
			'',
			() =>
				confirmEdit( 'Remove ' + collection[ key ].name + '?', () => {
					delete collection[ key ];
					delete values.darkColors[ key ];
					change();
					draw();
				} ),
			'ox-icon'
		);
		remove.setAttribute( 'aria-label', 'Remove ' + collection[ key ].name );
		remove.append( node( 'span', 'dashicons dashicons-trash' ) );
		return remove;
	}
	function add() {
		const id =
			( current === 'typography' ? 'p' : 'g' ) +
			Array.from(
				window.crypto.getRandomValues( new Uint8Array( 8 ) ),
				( b ) => b.toString( 16 ).padStart( 2, '0' )
			).join( '' );
		if ( current === 'typography' ) {
			values.presets[ id ] = {
				group: 'typography',
				name: 'New typography',
				styles: { desktop: {} },
			};
		} else {
			values.custom[ id ] = {
				type: current,
				name: 'New ' + current,
				value: {
					color: values.accent,
					font: values[ 'font-primary' ],
					size: '16px',
				}[ current ],
			};
		}
		change();
		draw();
		const last = Array.from(
			panel.querySelectorAll( '[aria-label="Variable name"]' )
		).pop();
		if ( last ) {
			const fold = last.closest( 'details' );
			if ( fold ) {
				fold.open = true;
			}
			last.focus();
			last.select();
		}
	}
	function tokens() {
		if ( current === 'font' ) {
			panel.append(
				node(
					'p',
					'ox-hint',
					'Choose a font or enter a family from your theme. Fonts marked Google load from Google when selected.'
				)
			);
		}
		if ( current === 'color' ) {
			panel.append(
				field(
					'Visitor color mode',
					select(
						'Visitor color mode',
						[
							[ 'light', 'Light' ],
							[ 'dark', 'Dark' ],
							[ 'system', 'System' ],
						],
						values.colorMode,
						( v ) => {
							values.colorMode = v;
						}
					)
				)
			);
			panel.append(
				node(
					'p',
					'ox-hint',
					'An empty dark value inherits the light color.'
				),
				row(
					'ox-token ox-color-row ox-token-head',
					'Name',
					node( 'span', '', 'Light' ),
					node( 'span', '', 'Dark' )
				)
			);
		}
		if ( current !== 'size' ) {
			builtins.forEach( ( key ) => token( key ) );
		}
		const keys = Object.keys( values.custom ).filter(
			( key ) => values.custom[ key ].type === current
		);
		panel.append(
			node( 'h3', 'ox-group-title', 'Custom ' + current + 's' )
		);
		keys.forEach( ( key ) => token( key, true ) );
		if ( ! keys.length ) {
			panel.append(
				node(
					'p',
					'ox-hint',
					'Add a reusable ' +
						current +
						' to make it available in the editor.'
				)
			);
		}
	}
	function devicePicker() {
		return select(
			'Responsive device',
			devices.map( ( key ) => [
				key,
				key.charAt( 0 ).toUpperCase() + key.slice( 1 ),
			] ),
			device,
			( v ) => {
				device = v;
				draw();
			},
			false
		);
	}
	function spacing() {
		group( 'Layout', '' );
		panel.append(
			row(
				'ox-head ox-group-title',
				node( 'h3', '', 'Page spacing' ),
				devicePicker()
			)
		);
		const model = values.pageSpacing;
		for ( const kind of [ 'margin', 'padding' ] ) {
			panel.append(
				node(
					'h3',
					'ox-group-title',
					kind === 'margin' ? 'Margin' : 'Padding'
				)
			);
			const grid = row( 'ox-sides' );
			for ( const side of [ 'top', 'right', 'bottom', 'left' ] ) {
				const key = kind + '-' + side;
				grid.append(
					row(
						'ox-side',
						side,
						unitField(
							kind + ' ' + side,
							model[ device ]?.[ key ],
							( v ) => {
								model[ device ] = {
									...model[ device ],
									[ key ]: v,
								};
							}
						)
					)
				);
			}
			panel.append( grid );
		}
		panel.append(
			node( 'p', 'ox-hint', 'Empty values inherit from larger screens.' )
		);
	}
	function typography() {
		group( 'Typography', 'Default text' );
		panel.append(
			row(
				'ox-head ox-group-title',
				node( 'h3', '', 'Typography presets' ),
				devicePicker()
			)
		);
		for ( const [ id, preset ] of Object.entries( values.presets ) ) {
			if ( preset.group !== 'typography' ) {
				continue;
			}
			const title = node( 'summary', '', preset.name );
			const fold = node( 'details', 'ox-font-fold', title );
			if ( id.length === 17 ) {
				fold.append(
					row(
						'ox-head',
						input( 'Variable name', preset.name, ( v ) => {
							preset.name = title.textContent = v;
						} ),
						removeButton( values.presets, id )
					)
				);
			}
			if ( /^h[1-6]$/.test( id ) ) {
				const toggle = node( 'input', '' );
				toggle.type = 'checkbox';
				toggle.checked = preset.apply;
				toggle.onchange = () => {
					preset.apply = toggle.checked;
					change();
				};
				fold.append(
					node(
						'label',
						'',
						toggle,
						' Apply to all ' + preset.name + ' headings'
					)
				);
			}
			for ( const key of [
				'font-family',
				'font-size',
				'font-weight',
				'line-height',
			] ) {
				const write = ( v ) => {
					const rules = { ...preset.styles?.[ device ] };
					if ( v ) {
						rules[ key ] = v;
					} else {
						delete rules[ key ];
					}
					preset.styles = { ...preset.styles, [ device ]: rules };
				};
				const label = key.replace( '-', ' ' );
				const v = preset.styles?.[ device ]?.[ key ] || '';
				const control =
					key === 'font-weight'
						? select(
								label,
								[
									[ '', 'Default' ],
									'normal',
									'bold',
									'300',
									'400',
									'500',
									'600',
									'700',
									'800',
									'900',
								],
								v,
								write
						  )
						: styleControl( label, key, v, write );
				fold.append( field( label, control ) );
			}
			panel.append( fold );
		}
	}
	function draw() {
		for ( const tab of tabs ) {
			tab.setAttribute(
				'aria-pressed',
				String( tab.dataset.tab === current )
			);
		}
		const heading = row( 'ox-head', node( 'h2', '', titles[ current ] ) );
		panel.replaceChildren( heading );
		if ( [ 'color', 'font', 'size', 'typography' ].includes( current ) ) {
			heading.append( button( '+ Add ' + current, add ) );
		}
		if ( current === 'typography' ) {
			typography();
		} else if ( current === 'layout' ) {
			spacing();
		} else if ( current === 'body' ) {
			group( 'Body', '' );
		} else if ( current === 'elements' ) {
			[ 'Links', 'Buttons', 'Images', 'Form Fields' ].forEach( ( name ) =>
				group( name )
			);
		} else {
			tokens();
		}
	}
	for ( const tab of tabs ) {
		tab.onclick = () => {
			current = tab.dataset.tab;
			draw();
		};
	}
	discard.onclick = () =>
		confirmEdit( 'Discard unsaved site changes?', () => {
			values = copy();
			dirty = false;
			save.disabled = discard.disabled = true;
			status.textContent = '';
			draw();
		} );
	save.onclick = async () => {
		if ( busy || ! dirty ) {
			return;
		}
		busy = true;
		save.disabled = discard.disabled = true;
		root.querySelector( '.ox-design-layout' ).inert = true;
		status.className = '';
		status.textContent = 'Saving…';
		try {
			const response = await window.fetch( endpoint, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': nonce,
				},
				body: JSON.stringify( { revision: saved.revision, values } ),
			} );
			const result = await response.json();
			if ( ! response.ok || ! result.revision || ! result.values ) {
				throw new Error(
					result.code === 'revision'
						? 'Someone else saved site styles. Reload before editing again.'
						: result.message || 'Could not save site styles.'
				);
			}
			saved = result;
			values = copy();
			dirty = false;
			draw();
			status.textContent = 'Site styles saved.';
		} catch ( error ) {
			status.className = 'ox-warn';
			status.textContent = error.message;
		} finally {
			busy = false;
			root.querySelector( '.ox-design-layout' ).inert = false;
			save.disabled = discard.disabled = ! dirty;
		}
	};
	window.addEventListener( 'beforeunload', ( event ) => {
		if ( dirty ) {
			event.preventDefault();
			event.returnValue = '';
		}
	} );
	draw();
} )();
