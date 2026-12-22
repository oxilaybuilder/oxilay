/* global OxilayPresets, oxilayConfig */
// Speculative edits are scoped to the canvas. WordPress still validates every persisted value.
window.OxilayInstant = ( () => {
	const sizes = {
		desktop: '',
		tablet: '(max-width:1024px)',
		mobile: '(max-width:767px)',
	};
	const visibility = {
		desktop: '(min-width:1025px)',
		tablet: '(min-width:768px) and (max-width:1024px)',
		mobile: '(max-width:767px)',
	};
	const allowed = new Set(
		Object.keys(
			Object.assign( {}, ...Object.values( oxilayConfig.controls ) )
		)
	);
	function css( doc, values ) {
		const style = doc.createElement( 'span' ).style;
		for ( const [ key, value ] of Object.entries( values ) ) {
			if (
				! allowed.has( key ) ||
				typeof value !== 'string' ||
				/[{};<>]|url\s*\(|\\/i.test( value ) ||
				value.startsWith( 'media:' )
			) {
				continue;
			}
			style.setProperty(
				key,
				key === 'font-family'
					? window.OxilayFonts.use( value, doc )
					: value
			);
		}
		return style.cssText;
	}
	function wrap( query, rules ) {
		return query && rules ? '@media ' + query + '{' + rules + '}' : rules;
	}
	function target( selector, type, part, state ) {
		let path = selector;
		const modeWidget = type === 'mode-toggle' || type === 'color-mode';
		if ( part !== 'root' ) {
			if ( type === 'tabs' ) {
				path += part === 'title' ? ' > [role=tablist] > ' : ' > ';
			} else {
				path += ' ';
			}
			path += '[data-part="' + CSS.escape( part ) + '"]';
		}
		if ( state === 'hover' ) {
			path += modeWidget
				? ':is(:hover,:where([data-oxilay-toggle],[data-oxilay-choice]):hover *,[data-oxilay-preview="hover"])'
				: ':is(:hover,[data-oxilay-preview="hover"])';
		}
		if ( state === 'active' ) {
			path +=
				':is(:active,' +
				( modeWidget ? '[data-oxilay-on],' : '' ) +
				'[aria-checked=true],[aria-pressed=true],[aria-selected=true],[aria-expanded=true],[data-oxilay-preview="active"])';
			if ( type === 'accordion' && part !== 'root' ) {
				path +=
					',' +
					selector +
					' > details[open] [data-part="' +
					CSS.escape( part ) +
					'"]';
			}
		}
		return path;
	}
	function paintStyle( el, node ) {
		if ( ! el.dataset.oxilayKey ) {
			return;
		}
		const doc = el.ownerDocument;
		let sheet = el.querySelector( ':scope > style[data-oxilay-style]' );
		if ( ! sheet ) {
			sheet = doc.createElement( 'style' );
			sheet.dataset.oxilayStyle = '';
			window.Oxilay.insertOverride( el, sheet );
		}
		const selector =
			'.oxilay-document .oxilay-element[data-oxilay-key="' +
			CSS.escape( el.dataset.oxilayKey ) +
			'"]' +
			( node.type === 'tabs' ? '[data-widget="tabs"]' : '' );
		let result = '';
		const inherited = {};
		for ( const [ size, query ] of Object.entries( sizes ) ) {
			let rules = '';
			const desktop = node.style?.desktop || {};
			const parts = node.style?.[ size ] || {};
			for ( const part of new Set( [
				...Object.keys( desktop ),
				...Object.keys( parts ),
			] ) ) {
				for ( const mode of [ 'normal', 'hover', 'active' ] ) {
					if (
						! desktop[ part ]?.[ mode ] &&
						! parts[ part ]?.[ mode ]
					) {
						continue;
					}
					const values = OxilayPresets.binding(
						node,
						part,
						mode,
						size
					).effective( size );
					const path = target( selector, node.type, part, mode );
					if ( values[ 'hide-device' ] === 'yes' ) {
						result += wrap(
							visibility[ size ],
							path + '{display:none!important}'
						);
					}
					if (
						part === 'root' &&
						mode === 'normal' &&
						node.type === 'container'
					) {
						Object.assign( inherited, values );
						const widthMode = inherited[ 'content-mode' ];
						if ( widthMode ) {
							values.width =
								widthMode === 'custom'
									? inherited[ 'custom-width' ] || '80%'
									: '100%';
							values[ 'max-width' ] = '100%';
							const width =
								inherited[ 'boxed-width' ] ||
								'var(--oxilay-boxed-width,1140px)';
							for ( const edge of [
								'padding-left',
								'padding-right',
							] ) {
								const pad = inherited[ edge ] || '0px';
								values[ edge ] =
									widthMode === 'boxed'
										? 'max(' +
										  pad +
										  ', calc((100% - ' +
										  width +
										  ') / 2))'
										: pad;
							}
						}
					}
					let text = css( doc, values );
					if (
						values[ 'background-image' ]?.startsWith( 'media:' )
					) {
						const originalRules = Array.from(
							sheet.sheet?.cssRules || []
						);
						const group = query
							? originalRules.find(
									( rule ) =>
										rule.conditionText?.replaceAll(
											' ',
											''
										) === query
							  )
							: null;
						const original = Array.from(
							group?.cssRules || originalRules
						).find( ( rule ) => rule.selectorText === path );
						if ( original?.style.backgroundImage ) {
							text +=
								'background-image:' +
								original.style.backgroundImage +
								';';
						}
					}
					if ( text ) {
						rules += path + '{' + text + '}';
					}
				}
			}
			result += wrap( query, rules );
		}
		// Preserve attachment URLs resolved by WordPress until a new media selection is rendered.
		if ( result !== sheet.textContent ) {
			sheet.textContent = result;
		}
	}
	function content( el, node ) {
		const p = node.props;
		const set = ( part, value ) => {
			const text = el.querySelector( '[data-part="' + part + '"]' );
			if ( text && typeof value === 'string' ) {
				( text.querySelector( 'a' ) || text ).textContent = value;
			}
		};
		switch ( node.type ) {
			case 'text': {
				const body = el.querySelector( '[data-part=body]' );
				if ( body ) {
					const template =
						el.ownerDocument.createElement( 'template' );
					template.innerHTML = p.text;
					const clean = ( source ) =>
						Array.from( source.childNodes, ( n ) => {
							if ( n.nodeType === 3 ) {
								return n.textContent;
							}
							const tag =
								/^(P|DIV|BR|B|I|EM|STRONG|U|OL|UL|LI|S|BLOCKQUOTE|H[1-6])$/.test(
									n.nodeName
								)
									? n.nodeName
									: 'span';
							const element =
								el.ownerDocument.createElement( tag );
							element.append( ...clean( n ) );
							return element;
						} );
					body.replaceChildren( ...clean( template.content ) );
				}
				break;
			}
			case 'icon-list':
			case 'social':
				el.querySelectorAll( 'li' ).forEach( ( row, i ) => {
					const item = p.items[ i ];
					if ( ! item ) {
						return;
					}
					const link = row.querySelector( 'a' );
					if ( link ) {
						link.setAttribute( 'aria-label', item.title );
					}
					const text = row.querySelector( '[data-part=title]' );
					if ( text ) {
						text.textContent = item.title;
					}
				} );
				break;
			case 'tabs':
			case 'accordion': {
				const tabs = node.type === 'tabs';
				const labels = el.querySelectorAll(
					tabs
						? ':scope > [role=tablist] > [role=tab]'
						: ':scope > details > summary'
				);
				const bodies = el.querySelectorAll(
					tabs
						? ':scope > [role=tabpanel]'
						: ':scope > details > [data-part=body]'
				);
				p.items.forEach( ( item, i ) => {
					if ( ! labels[ i ] || ! bodies[ i ] ) {
						return;
					}
					labels[ i ].textContent = item.title;
					const container =
						tabs &&
						bodies[ i ].querySelector(
							':scope > [data-oxilay-node]'
						);
					if ( container ) {
						while ( container.previousSibling ) {
							container.previousSibling.remove();
						}
					} else {
						bodies[ i ].replaceChildren();
					}
					for ( const [ line, value ] of item.body
						.split( /\r?\n/ )
						.entries() ) {
						if ( line ) {
							bodies[ i ].insertBefore(
								el.ownerDocument.createElement( 'br' ),
								container || null
							);
						}
						bodies[ i ].insertBefore(
							el.ownerDocument.createTextNode( value ),
							container || null
						);
					}
				} );
				break;
			}
			case 'mode-toggle': {
				const caption = p.label.trim() || 'Dark mode';
				set( 'label', caption );
				el.querySelector( '[data-oxilay-toggle]' )?.setAttribute(
					'aria-label',
					caption
				);
				break;
			}
			case 'color-mode':
				for ( const button of el.querySelectorAll(
					'[data-oxilay-choice]'
				) ) {
					const key = button.dataset.oxilayChoice;
					const caption =
						p[ key ].trim() ||
						{
							light: 'Light',
							dark: 'Dark',
							default: 'Site default',
						}[ key ];
					button.setAttribute( 'aria-label', caption );
					if ( button.hasAttribute( 'title' ) ) {
						button.title = caption;
					}
					const text = button.querySelector( '[data-part=label]' );
					if ( text ) {
						text.textContent = caption;
					}
				}
				break;
			case 'heading':
				set( 'title', p.text );
				break;
			case 'button': {
				const link = el.querySelector( '[data-part=button]' );
				if ( ! link ) {
					break;
				}
				const text = Array.from( link.childNodes ).find(
					( n ) => n.nodeType === 3
				);
				if ( text ) {
					text.nodeValue = p.text;
				} else {
					link.append( p.text );
				}
				link.style.gap = p.icon ? p.iconGap + 'px' : '';
				break;
			}
			case 'spacer': {
				const gap = el.querySelector( ':scope > [aria-hidden=true]' );
				if ( gap ) {
					gap.style.height = Number( p.height ) + 'px';
				}
				break;
			}
			case 'search': {
				const input = el.querySelector( 'input' );
				if ( input ) {
					input.placeholder = p.placeholder;
				}
				set( 'button', p.submit || 'Search' );
				break;
			}
			case 'image-box':
			case 'icon-box':
				set( 'title', p.title );
				set( 'body', p.body );
				break;
			case 'testimonial':
				set( 'body', p.body );
				set( 'role', p.role );
				set( 'name', p.name );
				break;
			case 'image':
				set( 'caption', p.caption );
				break;
			case 'divider':
				set( 'label', p.label );
				break;
			case 'gallery':
				el.style.gap = p.gap + 'px';
				break;
		}
	}
	function widget( element, node, key ) {
		if ( ! element ) {
			return;
		}
		if ( key === 'style' ) {
			paintStyle( element, node );
		}
		if ( key === 'props' ) {
			content( element, node );
		}
	}
	function page( doc, settings, template ) {
		const root = doc.getElementById( 'oxilay-root' );
		if ( ! root ) {
			return;
		}
		const selector = template ? '#oxilay-root' : 'body.page #oxilay-root';
		const title = doc.querySelector(
			'main > .page-header .entry-title,.entry-header .entry-title,.wp-block-post-title'
		);
		if ( title && ! template ) {
			title.textContent = settings.title;
		}
		let style = doc.getElementById( 'oxilay-page-input' );
		if ( ! style ) {
			style = doc.createElement( 'style' );
			style.id = 'oxilay-page-input';
			doc.head.append( style );
		}
		let result = '';
		if ( settings.background ) {
			result +=
				( template ? selector : 'body.page' ) +
				'{' +
				css( doc, { 'background-color': settings.background } ) +
				'}';
		}
		for ( const [ size, query ] of Object.entries( sizes ) ) {
			const appearance = css( doc, settings.appearance?.[ size ] || {} );
			const spacing = css( doc, settings.spacing?.[ size ] || {} );
			result += wrap(
				query,
				( appearance ? selector + '{' + appearance + '}' : '' ) +
					( spacing
						? ( template ? selector : 'body.page' ) +
						  '{' +
						  spacing +
						  '}'
						: '' )
			);
		}
		style.textContent = result;
	}
	function site( doc, key ) {
		const values = oxilayConfig.design.values;
		const selectors = {
			'content-width': '.oxilay-document',
			gap: '.oxilay-document .oxilay-element[data-widget=container]',
			background: '.oxilay-document',
			body: '.oxilay-document',
			'body-color': 'body.oxilay-site,.oxilay-document',
			'body-background': 'body.oxilay-site',
			heading: '.oxilay-document :is(h1,h2,h3,h4,h5,h6)',
			button: '.oxilay-document .oxilay-element [data-part=button]',
			'button-hover':
				'.oxilay-document .oxilay-element [data-part=button]:hover',
			'link-color': '.oxilay-document a:not([data-part=button])',
			'link-hover': '.oxilay-document a:not([data-part=button]):hover',
			image: '.oxilay-document img',
			input: '.oxilay-document :is(input,textarea,select)',
		};
		const id = 'oxilay-input-' + key;
		let sheet = doc.getElementById( id );
		if ( ! sheet ) {
			sheet = doc.createElement( 'style' );
			sheet.id = id;
			doc.head.append( sheet );
		}
		sheet.textContent = '';
		const token = ( name, value, selector = ':root' ) => {
			const index = sheet.sheet.insertRule(
				selector + '{}',
				sheet.sheet.cssRules.length
			);
			sheet.sheet.cssRules[ index ].style.setProperty(
				'--oxilay-' + name,
				window.OxilayFonts.use( value, doc )
			);
		};
		if ( key === 'custom' ) {
			for ( const [ name, item ] of Object.entries( values.custom ) ) {
				token( item.type + '-' + name, item.value );
			}
		} else if ( key === 'darkColors' ) {
			for ( const [ name, value ] of Object.entries(
				values.darkColors
			) ) {
				token(
					( values.custom?.[ name ] ? 'color-' : '' ) + name,
					value,
					':root[data-oxilay-mode="dark"]'
				);
			}
		} else if ( key.startsWith( 'font-' ) || key === 'boxed-width' ) {
			token( key, values[ key ] );
		} else if ( key === 'pageSpacing' ) {
			for ( const [ size, query ] of Object.entries( sizes ) ) {
				sheet.textContent += wrap(
					query,
					'body.oxilay-site{' +
						css( doc, values.pageSpacing[ size ] || {} ) +
						'}'
				);
			}
		} else if ( oxilayConfig.designFields[ key ] ) {
			const selector =
				selectors[ key ] || selectors[ key.split( '-' )[ 0 ] ];
			const property = oxilayConfig.designFields[ key ][ 2 ];
			const text = css( doc, { [ property ]: values[ key ] } );
			if ( selector && text ) {
				sheet.textContent =
					selector +
					'{' +
					( key === 'gap'
						? text.replace( 'row-gap', 'gap' )
						: text ) +
					'}';
			}
		}
	}
	return { widget, page, site };
} )();
