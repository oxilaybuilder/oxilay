const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const catalog = require( '../assets/google-fonts/catalog.json' );
global.window = { oxilayFamilies: catalog };
require( '../assets/js/font-search.js' );
require( '../assets/js/fonts.js' );
test( 'Full family catalog, deterministic search and CSS2 variants', () => {
	const families = Object.values( catalog ).map( ( [ family ] ) => family );
	assert.ok( families.length >= 1961 );
	const search = window.OxilayFontIndex( families );
	assert.equal( search( 'abeezee' )[ 0 ], 'ABeeZee' );
	assert.equal( search( 'roboto-mono' )[ 0 ], 'Roboto Mono' );
	assert.equal( search( 'not a real typeface' ).length, 0 );
	assert.equal( window.OxilayFonts.resolve( 'Inter' ), 'Oxilay-inter' );
	for ( const [ key, [ family, suffix ] ] of Object.entries( catalog ) ) {
		assert.match( key, /^OxGF-[a-zA-Z0-9-]+$/ );
		assert.match( suffix, /^:(ital,)?wght@[0-9,;]+$/ );
		assert.equal( window.OxilayFonts.label( key ), family );
		assert.equal(
			window.OxilayFonts.label( window.OxilayFonts.resolve( family ) ),
			family
		);
	}
} );
