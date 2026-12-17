const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const root = path.resolve( __dirname, '../assets/google-fonts' );
global.window = {};
require( '../assets/js/fonts.js' );
const fonts = window.OxilayFonts;

test( 'Every local Google Font has a unique label, a license and matching WOFF2 files', () => {
	const css = fs.readFileSync( path.join( root, 'fonts.css' ), 'utf8' );
	const declarations = [
		...css.matchAll(
			/@font-face\{font-family:([^;]+);[^}]+src:url\(([^)]+)\)/g
		),
	];
	const names = new Set();
	for ( const [ , family, file ] of declarations ) {
		const label = fonts.label( family );
		assert.notEqual( label, family );
		assert.equal( fonts.resolve( label.toUpperCase() ), family );
		assert.match( file, /^[a-z0-9-]+\/[a-z0-9-]+\.woff2$/ );
		assert.equal(
			file.split( '/' )[ 0 ],
			family.slice( 'Oxilay-'.length )
		);
		const bytes = fs.readFileSync( path.join( root, file ) );
		assert.equal( bytes.toString( 'ascii', 0, 4 ), 'wOF2' );
		assert.equal( bytes.readUInt32BE( 8 ), bytes.length );
		assert.ok(
			fs.existsSync(
				path.join( root, path.dirname( file ), 'LICENSE.txt' )
			)
		);
		names.add( label );
	}
	assert.equal( names.size, 40 );
	assert.equal(
		declarations.length,
		( css.match( /@font-face/g ) || [] ).length
	);
} );

test( 'Preserve system, theme and global references', () => {
	for ( const name of [
		'Georgia',
		'system-ui',
		'My Theme Sans',
		'var(--oxilay-font-primary)',
		'',
	] ) {
		assert.equal( fonts.resolve( name ), name );
		assert.equal( fonts.label( name ), name );
	}
	assert.equal(
		fonts.resolve( '  plus Jakarta sans  ' ),
		'Oxilay-plus-jakarta-sans'
	);
} );
