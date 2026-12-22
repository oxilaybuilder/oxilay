/* Use namespaced font faces so a theme's own version of Inter, for example,
 * keeps working independently of the font selected in Oxilay. */
window.OxilayFonts = ( () => {
	const groups = {
		'Sans serif': [
			'DM Sans',
			'Figtree',
			'Inter',
			'Lato',
			'Manrope',
			'Montserrat',
			'Mulish',
			'Nunito',
			'Nunito Sans',
			'Open Sans',
			'Outfit',
			'Plus Jakarta Sans',
			'Poppins',
			'Quicksand',
			'Raleway',
			'Roboto',
			'Rubik',
			'Sora',
			'Source Sans 3',
			'Space Grotesk',
			'Urbanist',
			'Work Sans',
		],
		Serif: [
			'Bitter',
			'Cormorant Garamond',
			'Crimson Pro',
			'Libre Baskerville',
			'Lora',
			'Merriweather',
			'Playfair Display',
			'Source Serif 4',
		],
		Display: [ 'Anton', 'Barlow Condensed', 'Bebas Neue', 'Oswald' ],
		Handwriting: [ 'Caveat', 'Dancing Script', 'Pacifico' ],
		Monospace: [ 'JetBrains Mono', 'Roboto Mono', 'Space Mono' ],
	};
	const names = new Map();
	const faces = new Map();
	for ( const name of Object.values( groups ).flat() ) {
		const face = 'Oxilay-' + name.toLowerCase().replaceAll( ' ', '-' );
		names.set( face, name );
		faces.set( name.toLowerCase(), face );
	}
	const catalog = window.oxilayFamilies || {};
	for ( const [ key, [ family ] ] of Object.entries( catalog ) ) {
		names.set( key, family );
		if ( ! faces.has( family.toLowerCase() ) ) {
			faces.set( family.toLowerCase(), key );
		}
	}
	const families = Object.values( catalog )
		.map( ( entry ) => entry[ 0 ] )
		.sort( new Intl.Collator( 'en' ).compare );
	function loadFace( value, doc = document ) {
		const face = catalog[ value ];
		if ( ! Array.isArray( face ) ) {
			return value;
		}
		const id = 'oxilay-' + value.toLowerCase() + '-css';
		if ( ! doc.getElementById( id ) ) {
			const link = doc.createElement( 'link' );
			link.id = id;
			link.rel = 'stylesheet';
			link.href =
				'https://fonts.googleapis.com/css2?family=' +
				encodeURIComponent( face[ 0 ] ) +
				face[ 1 ] +
				'&display=swap';
			doc.head.append( link );
		}
		return '"' + face[ 0 ] + '"';
	}
	let worker,
		ready = false,
		find,
		serial = 0;
	const pending = new Map();
	function finish( { id, items, total } ) {
		const job = pending.get( id );
		pending.delete( id );
		if ( job ) {
			job.done( items, total );
		}
	}
	function fallback() {
		worker?.terminate();
		worker = null;
		ready = false;
		find = window.OxilayFontIndex( families );
		for ( const [ id, { query, offset } ] of pending ) {
			fallbackLocal( id, query, offset );
		}
	}
	function warmSearch() {
		if ( ! worker && ! find ) {
			try {
				worker = new Worker( window.oxilaySearchUrl );
				worker.onmessage = ( event ) => {
					if ( event.data.ready ) {
						ready = true;
						find = null;
					} else {
						finish( event.data );
					}
				};
				worker.onerror = ( event ) => {
					event.preventDefault();
					fallback();
				};
				worker.postMessage( { families } );
			} catch {
				fallback();
			}
		}
	}
	function search( query, offset, done ) {
		const id = ++serial;
		pending.set( id, { query, offset, done } );
		warmSearch();
		if ( ready ) {
			worker.postMessage( { id, query, offset } );
		} else {
			// First keystrokes must not wait for the worker script to arrive.
			find ??= window.OxilayFontIndex( families );
			fallbackLocal( id, query, offset );
		}
	}
	function fallbackLocal( id, query, offset ) {
		const items = find( query );
		finish( {
			id,
			items: items.slice( offset, offset + 24 ),
			total: items.length,
		} );
	}
	const label = ( value ) => names.get( value ) || value;
	const resolve = ( name ) => faces.get( name.trim().toLowerCase() ) || name;
	let nextId = 0;

	// One editable combobox per control. The catalog stays local and only the
	// visible batch of results is materialized when a picker opens.
	function picker( source, current, custom ) {
		const create = ( tag, cls ) => {
			const node = document.createElement( tag );
			node.className = cls;
			return node;
		};
		const id = 'ox-font-' + ++nextId;
		const box = create( 'div', 'ox-font-picker' );
		const input = create( 'input', 'ox-font-input' );
		const popup = create( 'div', 'ox-font-menu' );
		const caption = create( 'div', 'ox-font-count' );
		const filters = create( 'div', 'ox-font-filters' );
		let filter = 'All';
		const locals = Object.values( groups ).flat().sort();
		for ( const title of custom
			? [ 'All', 'Local' ]
			: [ 'All', 'Local', 'System' ] ) {
			const btn = create( 'button', 'ox-font-filter' );
			btn.type = 'button';
			btn.textContent = title;
			btn.onclick = () => {
				filter = title;
				input.focus();
				show( dirty ? input.value : '' );
				input.select();
			};
			filters.append( btn );
		}
		const list = create( 'div', 'ox-font-results' );
		const name = source.getAttribute( 'aria-label' ) || 'Font family';
		const shortcuts = custom
			? []
			: Array.from( source.options, ( option ) => ( {
					text: option.text,
					value: option.value,
			  } ) );
		const dropdown = typeof popup.showPopover === 'function';
		let saved = current || '',
			active = -1,
			generation = 0,
			offset = 0,
			total = 0,
			query = '',
			busy = false,
			events,
			dirty = false;
		input.type = 'text';
		input.autocomplete = 'off';
		input.spellcheck = false;
		input.setAttribute( 'role', 'combobox' );
		input.setAttribute( 'aria-label', name );
		input.setAttribute( 'aria-autocomplete', 'list' );
		input.setAttribute( 'aria-expanded', 'false' );
		input.setAttribute( 'aria-controls', id );
		input.title =
			'Search ' +
			families.length.toLocaleString( 'en-US' ) +
			' Google Fonts';
		list.id = id;
		list.setAttribute( 'role', 'listbox' );
		list.setAttribute( 'aria-label', name + ' options' );
		caption.setAttribute( 'role', 'status' );
		if ( dropdown ) {
			popup.setAttribute( 'popover', 'manual' );
		}
		popup.hidden = true;
		popup.append( filters, caption, list );
		box.append( input, popup );
		const options = () => list.children;
		function display() {
			input.value = label( saved );
			input.placeholder = custom ? 'Enter a font family' : 'Default';
			input.style.fontFamily = loadFace( saved );
		}
		function close() {
			generation++;
			input.setCustomValidity( '' );
			events?.abort();
			events = null;
			input.setAttribute( 'aria-expanded', 'false' );
			input.removeAttribute( 'aria-activedescendant' );
			if ( dropdown && popup.matches( ':popover-open' ) ) {
				popup.hidePopover();
			}
			popup.hidden = true;
			list.replaceChildren();
			dirty = false;
			display();
		}
		function commit( face ) {
			if (
				custom &&
				( ! /^[a-zA-Z][a-zA-Z0-9-]*(?: [a-zA-Z0-9-]+)*$/.test( face ) ||
					face.length > 64 )
			) {
				input.setCustomValidity( 'Enter a valid font family.' );
				input.reportValidity();
				return;
			}
			const previous = saved;
			saved = face;
			close();
			if ( saved === previous ) {
				return;
			}
			if ( custom ) {
				source.value = label( saved );
				source.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			} else {
				if (
					! Array.from( source.options ).some(
						( o ) => o.value === saved
					)
				) {
					source.add( new Option( label( saved ), saved ) );
				}
				source.value = saved;
			}
			source.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			box.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		}
		function position() {
			if ( ! input.isConnected ) {
				close();
				return;
			}
			const rect = input.getBoundingClientRect();
			const below = innerHeight - rect.bottom;
			const above = below < 260 && rect.top > below;
			const width = Math.min(
				innerWidth - 16,
				Math.max( rect.width, 265 )
			);
			popup.style.width = width + 'px';
			popup.style.left =
				Math.max( 8, Math.min( rect.left, innerWidth - width - 8 ) ) +
				'px';
			popup.style.top = above ? 'auto' : rect.bottom + 4 + 'px';
			popup.style.bottom = above
				? innerHeight - rect.top + 4 + 'px'
				: 'auto';
			list.style.maxHeight =
				Math.max(
					60,
					Math.min( 268, ( above ? rect.top : below ) - 96 )
				) + 'px';
		}
		function highlight( index, scroll = true ) {
			const items = options();
			if ( ! items.length ) {
				return;
			}
			items[ active ]?.removeAttribute( 'data-active' );
			active = Math.max( 0, Math.min( index, items.length - 1 ) );
			const item = items[ active ];
			item.dataset.active = '';
			input.setAttribute( 'aria-activedescendant', item.id );
			if ( scroll ) {
				if ( item.offsetTop < list.scrollTop ) {
					list.scrollTop = item.offsetTop;
				} else if (
					item.offsetTop + item.offsetHeight >
					list.scrollTop + list.clientHeight
				) {
					list.scrollTop =
						item.offsetTop + item.offsetHeight - list.clientHeight;
				}
			}
		}
		function add( text, face, origin ) {
			const item = create( 'div', 'ox-font-option' );
			item.id = id + '-' + options().length;
			item.setAttribute( 'role', 'option' );
			item.dataset.family = text;
			if ( origin === 'Google' ) {
				item.title =
					'Selecting this family loads fonts from Google in the editor and on pages that use it.';
			}
			item.setAttribute( 'aria-selected', String( face === saved ) );
			item.dataset.face = face;
			item.textContent = text + ' ';
			const hint = create( 'small', 'ox-font-origin' );
			hint.textContent = origin;
			item.append( hint );
			item.onclick = () => commit( face );
			list.append( item );
		}
		function more() {
			if ( busy || offset >= total ) {
				return;
			}
			const request = generation;
			busy = true;
			search( query, offset, ( items, count ) => {
				if (
					request !== generation ||
					! events ||
					! input.isConnected
				) {
					return;
				}
				busy = false;
				offset += items.length;
				total = count;
				for ( const text of items ) {
					const face = resolve( text );
					add( text, face, catalog[ face ] ? 'Google' : 'Local' );
				}
				if ( ! options().length ) {
					caption.textContent = 'No matching fonts';
				} else if ( ! query ) {
					caption.textContent =
						count.toLocaleString( 'en-US' ) + ' Google Fonts · A–Z';
				} else {
					const matches = count + options().length - offset;
					caption.textContent =
						matches.toLocaleString( 'en-US' ) +
						( matches === 1 ? ' match' : ' matches' );
				}
				if (
					custom &&
					query &&
					! faces.has( query.toLowerCase() ) &&
					/^[a-zA-Z][a-zA-Z0-9-]*(?: [a-zA-Z0-9-]+)*$/.test(
						query
					) &&
					query.length <= 64 &&
					offset === items.length
				) {
					add( query, query, 'Custom' );
					if ( ! count ) {
						caption.textContent =
							'Use a font from your theme or device';
					}
				}
				if ( active < 0 && options().length ) {
					const match = Array.from( options() ).findIndex( ( o ) =>
						query
							? o.dataset.family.toLowerCase() ===
							  query.toLowerCase()
							: o.dataset.face === saved
					);
					highlight( Math.max( 0, match ) );
				}
			} );
		}
		function show( term ) {
			generation++;
			active = -1;
			query = term.trim();
			offset = 0;
			total = families.length;
			busy = false;
			list.replaceChildren();
			list.scrollTop = 0;
			input.removeAttribute( 'aria-activedescendant' );
			caption.textContent = 'Searching fonts…';
			for ( const btn of filters.children ) {
				btn.setAttribute(
					'aria-pressed',
					String( btn.textContent === filter )
				);
			}
			if ( filter === 'Local' ) {
				for ( const family of locals ) {
					if (
						family.toLowerCase().includes( query.toLowerCase() )
					) {
						add( family, resolve( family ), 'Local' );
					}
				}
			} else {
				for ( const item of shortcuts ) {
					if ( filter === 'All' && item.value && ! query ) {
						continue;
					}
					if (
						item.text.toLowerCase().includes( query.toLowerCase() )
					) {
						add(
							item.text,
							item.value,
							item.value ? 'System' : ''
						);
					}
				}
			}
			if ( filter === 'All' ) {
				more();
			} else {
				total = 0;
				caption.textContent = options().length
					? options().length +
					  ( filter === 'Local'
							? ' bundled families'
							: ' system options' )
					: 'No matching fonts';
				highlight( 0 );
			}
		}
		function open() {
			if ( events ) {
				return;
			}
			filter = 'All';
			warmSearch();
			events = new AbortController();
			const optionsForEvents = { signal: events.signal };
			const follow = ( e ) => {
				if ( e.target !== list ) {
					position();
				}
			};
			window.addEventListener( 'resize', position, optionsForEvents );
			document.addEventListener( 'scroll', follow, {
				...optionsForEvents,
				capture: true,
			} );
			input.style.fontFamily = '';
			input.setAttribute( 'aria-expanded', 'true' );
			input.placeholder = 'Search fonts…';
			popup.hidden = false;
			if ( dropdown ) {
				popup.showPopover();
			}
			position();
			show( '' );
		}
		input.onfocus = () => {
			open();
			input.select();
		};
		input.onclick = () => {
			if ( ! events ) {
				open();
			}
			if ( ! dirty ) {
				input.select();
			}
		};
		input.oninput = () => {
			input.setCustomValidity( '' );
			open();
			dirty = true;
			show( input.value );
		};
		box.onfocusout = ( e ) => {
			if ( ! events || box.contains( e.relatedTarget ) ) {
				return;
			}
			const value = input.value.trim();
			if (
				dirty &&
				custom &&
				value &&
				/^[a-zA-Z][a-zA-Z0-9-]*(?: [a-zA-Z0-9-]+)*$/.test( value ) &&
				value.length <= 64
			) {
				commit( resolve( value ) );
			} else {
				close();
			}
		};
		popup.onmousedown = ( e ) => {
			if ( e.target !== list ) {
				e.preventDefault();
			}
		};
		filters.onkeydown = ( e ) => {
			if ( e.key === 'Escape' ) {
				e.stopPropagation();
				e.preventDefault();
				input.focus();
				close();
			}
		};
		list.onscroll = () => {
			if (
				list.scrollTop + list.clientHeight >=
				list.scrollHeight - 160
			) {
				more();
			}
		};
		input.onkeydown = ( e ) => {
			if ( e.isComposing ) {
				return;
			}
			if ( e.key === 'Escape' && events ) {
				e.preventDefault();
				e.stopPropagation();
				close();
				input.select();
			} else if ( e.key === 'Enter' ) {
				e.preventDefault();
				e.stopPropagation();
				if ( ! events ) {
					open();
				} else if ( busy && faces.has( query.toLowerCase() ) ) {
					commit( resolve( query ) );
				} else if ( options()[ active ] ) {
					commit( options()[ active ].dataset.face );
				} else if ( dirty && custom && query ) {
					commit( resolve( query ) );
				}
				input.select();
			} else if (
				[ 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp' ].includes(
					e.key
				)
			) {
				e.preventDefault();
				e.stopPropagation();
				if ( ! events ) {
					open();
				} else {
					const step = e.key.startsWith( 'Page' ) ? 7 : 1;
					highlight(
						active + ( e.key.endsWith( 'Down' ) ? step : -step )
					);
				}
			}
		};
		display();
		return box;
	}
	function enhance( select, current ) {
		return picker( select, current, false );
	}
	function suggest( input, value ) {
		return picker( input, value, true );
	}
	return { enhance, suggest, label, resolve, use: loadFace };
} )();
