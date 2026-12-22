( () => {
	const controls = new Map();
	function registerControl( type, render ) {
		if (
			! /^[a-z][a-z0-9_-]*$/.test( type ) ||
			typeof render !== 'function' ||
			controls.has( type )
		) {
			throw new TypeError(
				'Invalid or duplicate Oxilay control: ' + type
			);
		}
		controls.set( type, render );
	}
	function mountStyles( root ) {
		root.querySelectorAll(
			'[data-oxilay-base-css], [data-oxilay-user-css]'
		).forEach( ( node ) => {
			for ( const key of [ 'oxilayUserCss', 'oxilayBaseCss' ] ) {
				if ( ! node.dataset[ key ] ) {
					continue;
				}
				const style = node.ownerDocument.createElement( 'style' );
				if ( key === 'oxilayUserCss' ) {
					style.dataset.oxilayStyle = '';
				} else {
					style.dataset.oxilayBase = '';
				}
				style.textContent = node.dataset[ key ];
				delete node.dataset[ key ];
				node.prepend( style );
			}
		} );
	}
	// Keep explicit overrides later in the cascade than generated defaults.
	function insertOverride( node, sheet ) {
		const base = node.querySelector( ':scope > style[data-oxilay-base]' );
		if ( base ) {
			base.after( sheet );
		} else {
			node.prepend( sheet );
		}
	}
	const preview = document.querySelector( '.oxilay-document#oxilay-root' );
	if ( preview ) {
		mountStyles( preview );
	}
	window.Oxilay = Object.freeze( {
		mountStyles,
		insertOverride,
		registerControl,
		getControl: ( type ) => controls.get( type ),
		hooks: window.wp.hooks,
	} );
} )();
