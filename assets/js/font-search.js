// The same ranking runs in a worker or locally when workers are unavailable.
( () => {
	const normalize = ( value ) =>
		value.toLowerCase().replace( /[^a-z0-9]/g, '' );
	function index( families ) {
		const keys = families.map( normalize );
		return ( query ) => {
			const term = normalize( query ),
				prefix = [],
				other = [];
			keys.forEach( ( key, i ) => {
				if ( key.startsWith( term ) ) {
					prefix.push( families[ i ] );
				} else if ( key.includes( term ) ) {
					other.push( families[ i ] );
				}
			} );
			return prefix.concat( other );
		};
	}
	if ( typeof window !== 'undefined' ) {
		window.OxilayFontIndex = index;
	} else {
		let find;
		self.onmessage = ( { data } ) => {
			if ( data.families ) {
				find = index( data.families );
				self.postMessage( { ready: true } );
				return;
			}
			const results = find( data.query );
			self.postMessage( {
				id: data.id,
				total: results.length,
				items: results.slice( data.offset, data.offset + 24 ),
			} );
		};
	}
} )();
