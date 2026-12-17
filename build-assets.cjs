// Run from npm or the release packager. Keep output beside its source for relative URLs and translations.
const fs = require( 'node:fs/promises' );
const path = require( 'node:path' );
const { Script } = require( 'node:vm' );
const postcss = require( 'postcss' );
const { minify } = require( 'terser' );
const { plugins } = require( './postcss.config.cjs' );

async function compile( file, source ) {
	if ( file.endsWith( '.css' ) ) {
		const result = await postcss( plugins ).process( source, {
			from: file,
			map: false,
		} );
		const warnings = result.warnings();
		if ( warnings.length ) {
			throw new Error( warnings.join( '\n' ) );
		}
		postcss.parse( result.css, { from: file } );
		return result.css;
	}

	const result = await minify( source, {
		compress: { passes: 2 },
		mangle: true,
		format: { comments: /^!|@license|@preserve/i },
	} );
	// The browser loads classic scripts, including the dual-use search worker.
	new Script( result.code, { filename: file } );
	return result.code;
}

async function build() {
	const check = process.argv.includes( '--check' );
	for ( const ext of [ 'css', 'js' ] ) {
		const dir = path.join( __dirname, 'assets', ext );
		const names = ( await fs.readdir( dir ) ).sort();
		const suffix = '.' + ext;
		const min = '.min' + suffix;
		let before = 0,
			after = 0,
			count = 0;
		for ( const name of names ) {
			if (
				name.endsWith( min ) &&
				! names.includes( name.slice( 0, -min.length ) + suffix )
			) {
				throw new Error( 'Orphaned build output: ' + name );
			}
			if ( ! name.endsWith( suffix ) || name.endsWith( min ) ) continue;
			const file = path.join( dir, name );
			const dest = file.slice( 0, -suffix.length ) + min;
			const input = await fs.readFile( file, 'utf8' );
			const output = await compile( file, input );
			if ( ! output.trim() )
				throw new Error( 'Empty output for ' + name );
			if ( check ) {
				if ( output !== ( await fs.readFile( dest, 'utf8' ) ) ) {
					throw new Error(
						'Stale output for ' +
							name +
							'. Run npm run build:assets.'
					);
				}
			} else {
				await fs.writeFile( dest, output );
			}
			before += Buffer.byteLength( input );
			after += Buffer.byteLength( output );
			count++;
		}
		console.log( ext, count, 'files', before, '->', after, 'bytes' );
	}
}
build().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
