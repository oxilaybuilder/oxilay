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
	window.Oxilay = Object.freeze( {
		registerControl,
		getControl: ( type ) => controls.get( type ),
		hooks: window.wp.hooks,
	} );
} )();
