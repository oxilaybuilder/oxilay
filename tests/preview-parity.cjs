// Use a published test page with builder content and no staged changes.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );

async function geometry( locator ) {
	return locator.evaluate( async ( root ) => {
		const doc = root.ownerDocument;
		await doc.fonts.ready;
		// Nested containers slide into view when the selected tab first renders.
		// Compare their final boxes while keeping unrelated theme animations running.
		const panels = root.querySelectorAll(
			'[role="tabpanel"]:not([hidden])'
		);
		await Promise.all(
			[ ...panels ].flatMap( ( panel ) =>
				panel
					.getAnimations()
					.filter( ( a ) => a.animationName === 'oxilay-slide' )
					.map( ( a ) => a.finished )
			)
		);
		const measure = ( element ) => {
			const { x, y, width, height } = element.getBoundingClientRect();
			return [ x, y, width, height ].map( Math.round );
		};
		return {
			elements: [ ...root.querySelectorAll( '[data-oxilay-node]' ) ].map(
				( node ) => [ node.dataset.oxilayNode, measure( node ) ]
			),
			root: measure( root ),
			header: doc.querySelector( 'header' )
				? measure( doc.querySelector( 'header' ) )
				: null,
			title:
				doc.querySelector( '.entry-title,.wp-block-post-title' )
					?.textContent ?? null,
		};
	} );
}

async function run() {
	const { OXILAY_EDITOR_URL, OXILAY_STORAGE_STATE, OXILAY_BROWSER } =
		process.env;
	assert.ok(
		OXILAY_EDITOR_URL && OXILAY_STORAGE_STATE,
		'Provide OXILAY_EDITOR_URL and OXILAY_STORAGE_STATE.'
	);
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const editor = await browser.newPage( {
			storageState: OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 700 },
		} );
		const visitor = await browser.newPage();
		const fallback = process.env.OXILAY_ENGINE === 'js';
		if ( fallback ) {
			await editor.route( '**/*.wasm*', ( route ) => route.abort() );
		}
		await editor.goto( OXILAY_EDITOR_URL );
		await editor
			.locator(
				'#oxilay-editor[data-engine="' +
					( fallback ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
		await editor.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await editor
			.getByRole( 'button', { name: 'Canvas Preview', exact: true } )
			.click();
		const url = await editor.evaluate( () => window.oxilayConfig.canvas );
		for ( const [ device, width ] of [
			[ 'Desktop', 1366 ],
			[ 'Tablet', 820 ],
			[ 'Mobile', 390 ],
		] ) {
			await editor
				.getByRole( 'button', { name: device, exact: true } )
				.click();
			await visitor.setViewportSize( { width, height: 700 } );
			await visitor.goto( url );
			const canvas = editor
				.frameLocator( '.oxilay-stage iframe:visible' )
				.locator( '#oxilay-root' );
			const id = await canvas.getAttribute( 'data-document' );
			const expected = await geometry(
				visitor.locator( '[data-document="' + id + '"]' ).first()
			);
			assert.ok(
				expected.elements.length,
				'The published fixture must contain at least one widget.'
			);
			assert.deepEqual( await geometry( canvas ), expected, device );
			console.log( device + ': widget, title and theme geometry match.' );
		}
	} finally {
		await browser.close();
	}
}
run().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
