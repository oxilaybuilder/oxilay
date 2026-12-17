// Simulate a page read only on a disposable local site. No layout is saved.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const env = process.env;
assert.equal( env.OXILAY_DESIGN_TEST, '1' );
const url = new URL( env.OXILAY_EDITOR_URL );
assert.equal( url.hostname, '127.0.0.1' );
( async () => {
	const browser = await chromium.launch( {
		executablePath: env.OXILAY_BROWSER,
	} );
	try {
		const page = await browser.newPage( {
			storageState: env.OXILAY_STORAGE_STATE,
		} );
		const size = ( value ) => ( {
			root: {
				normal: { width: value, height: value, 'min-height': '0px' },
			},
		} );
		await page.route( '**/*', async ( route ) => {
			const request = route.request();
			if ( ! request.url().startsWith( url.origin + '/' ) )
				return route.abort();
			if ( ! request.url().includes( 'oxilay/v1/document/' ) )
				return route.continue();
			if ( request.method() !== 'GET' ) return route.abort();
			const response = await route.fetch();
			const data = await response.json();
			data.document.blocks = [
				{
					id: 'mark',
					type: 'container',
					props: {},
					children: [],
					style: { desktop: size( '12px' ), mobile: size( '200px' ) },
				},
			];
			return route.fulfill( { response, json: data } );
		} );
		await page.goto( url.href );
		const mark = page
			.frameLocator( '.oxilay-stage iframe:visible' )
			.locator( '[data-oxilay-node="mark"]' );
		await mark.waitFor();
		for ( const [ name, width ] of [
			[ 'Desktop', 12 ],
			[ 'Mobile', 200 ],
			[ 'Tablet', 12 ],
		] ) {
			await page.getByRole( 'button', { name, exact: true } ).click();
			await mark.evaluate(
				( node ) =>
					new Promise( ( done ) =>
						node.ownerDocument.defaultView.requestAnimationFrame(
							() => done( true )
						)
					)
			);
			assert.deepEqual(
				await mark.evaluate( ( el ) => [
					el.offsetWidth,
					el.offsetHeight,
					el.querySelectorAll( '.oxilay-insert' ).length,
				] ),
				[ width, width, width === 200 ? 1 : 0 ]
			);
		}
		console.log(
			'Decorative size, device inheritance and mobile insertion passed.'
		);
	} finally {
		await browser.close();
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
