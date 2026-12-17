/* A private WordPress POST opens the page once. Only the editor owns the tab
 * reference. Widget updates reuse the server-rendered shell from the canvas. */
window.OxilayLivePreview = class OxilayLivePreview {
	constructor( id, notify ) {
		this.id = String( id );
		this.notify = notify;
		this.session = null;
	}

	get active() {
		if ( this.session?.tab.closed ) {
			this.session = null;
		}
		return Boolean( this.session );
	}

	open( submit ) {
		if ( this.active ) {
			const { tab: existing, doc, name: target } = this.session;
			try {
				if (
					( doc && existing.document === doc ) ||
					( ! doc && this.session.queue )
				) {
					// A named target activates the existing tab in browsers that ignore
					// focus() on a disowned popup. Never navigate or repost its contents.
					// WebKit can create a new browsing context for an existing name after
					// opener was cleared. Use its WindowProxy directly on those engines.
					const webkit =
						/AppleWebKit/.test( navigator.userAgent ) &&
						! /Chrome|Chromium/.test( navigator.userAgent );
					if ( ! webkit && existing.name === target ) {
						const activated = window.open( '', target );
						if ( activated && activated !== existing ) {
							activated.close();
						}
					}
					existing.focus();
					existing.opener = null;
					return;
				}
			} catch {
				// The user navigated elsewhere. Leave that tab alone.
			}
			this.session = null;
		}
		const name =
			'oxilay-preview-' +
			Array.from( crypto.getRandomValues( new Uint32Array( 4 ) ) ).join(
				'-'
			);
		const tab = window.open( '', name );
		if ( ! tab ) {
			this.notify(
				'Allow pop-ups for this site to open Live Preview.',
				true
			);
			return;
		}
		const session = { name, tab, queue: [], doc: null };
		this.session = session;
		try {
			tab.opener = null;
			tab.document.title = 'Live Preview · Oxilay';
			submit( tab.document );
			tab.focus();
		} catch ( error ) {
			tab.close();
			this.session = null;
			this.notify( error.message, true );
			return;
		}

		// Buffer edits made during the initial POST, including when the editor
		// becomes a background tab. Stop checking as soon as the page is ready.
		const start = Date.now();
		const connect = () => {
			if ( this.session !== session || tab.closed ) {
				return;
			}
			try {
				const doc = tab.document;
				if (
					doc.URL === 'about:blank' ||
					doc.readyState === 'loading'
				) {
					if ( Date.now() - start < 45000 ) {
						return setTimeout( connect, 100 );
					}
					throw Error( 'Live Preview timed out.' );
				}
				const root = doc.getElementById( 'oxilay-root' );
				if ( root?.dataset.document !== this.id ) {
					throw Error(
						'Live Preview could not find the editable content.'
					);
				}
				session.doc = doc;
				const updates = session.queue;
				session.queue = null;
				for ( const update of updates ) {
					this.apply( update );
				}
			} catch ( error ) {
				session.queue = null;
				this.notify( error.message, true );
			}
		};
		connect();
	}

	apply( update ) {
		if ( ! this.active ) {
			return;
		}
		const session = this.session;
		if ( session.queue ) {
			session.queue.push( update );
			return;
		}
		const doc = session.doc;
		// Never send draft content into a page the visitor navigated to.
		if ( ! doc || doc.defaultView !== session.tab ) {
			return;
		}
		try {
			if ( session.tab.document !== doc ) {
				return;
			}
			const root = doc.getElementById( 'oxilay-root' );
			if ( root?.dataset.document === this.id ) {
				update( root );
			}
		} catch ( error ) {
			if ( error.name !== 'SecurityError' ) {
				this.notify( 'Live Preview: ' + error.message, true );
			}
		}
	}

	syncPage( source ) {
		if ( ! this.active || ( ! this.session.doc && ! this.session.queue ) ) {
			return;
		}
		// Capture the new theme layout before any editor stylesheet, outlines or
		// insertion controls are installed. No scripts from the iframe are rerun.
		const body = source.body.cloneNode( true );
		body.querySelectorAll( 'script' ).forEach( ( node ) => node.remove() );
		const styles = 'style, link[rel="stylesheet"]';
		const sheets = [ ...source.head.querySelectorAll( styles ) ].map(
			( node ) => node.cloneNode( true )
		);
		const title = source.title;
		this.apply( ( root ) => {
			const doc = root.ownerDocument;
			const win = doc.defaultView;
			const { scrollX, scrollY } = win;
			doc.title = title;
			const old = [ ...doc.head.querySelectorAll( styles ) ];
			// Keep matching external stylesheets loaded while replacing inline rules.
			let index = 0;
			for ( const sheet of sheets ) {
				const match = old.findIndex(
					( node, i ) => i >= index && node.isEqualNode( sheet )
				);
				if ( match < 0 ) {
					doc.head.insertBefore(
						doc.importNode( sheet, true ),
						old[ index ] || null
					);
				} else {
					while ( index < match ) {
						old[ index++ ].remove();
					}
					index++;
				}
			}
			for ( ; index < old.length; index++ ) {
				old[ index ].remove();
			}
			for ( const attr of [ ...doc.body.attributes ] ) {
				if ( ! body.hasAttribute( attr.name ) ) {
					doc.body.removeAttribute( attr.name );
				}
			}
			for ( const attr of body.attributes ) {
				doc.body.setAttribute( attr.name, attr.value );
			}
			// Keep the original body and its frontend widget observer alive.
			doc.body.replaceChildren(
				...doc.importNode( body, true ).childNodes
			);
			win.scrollTo( scrollX, scrollY );
		} );
	}
};
