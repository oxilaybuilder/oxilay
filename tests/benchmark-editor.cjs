// Isolated fixture only. Inject documents at the read boundary and reject every write.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_DESIGN_TEST,
	OXILAY_BROWSER,
	OXILAY_STORAGE_STATE,
	OXILAY_EDITOR_URL: url,
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const sizes =
			process.env.OXILAY_STRESS === '1' ? [ 5000 ] : [ 100, 500, 1000 ];
		for ( const count of sizes )
			for ( const wasm of [ true, false ] ) {
				const page = await browser.newPage( {
					storageState: OXILAY_STORAGE_STATE,
					viewport: { width: 1440, height: 860 },
				} );
				page.setDefaultTimeout( count > 1000 ? 90000 : 20000 );
				await page.route( '**/*', async ( route ) => {
					const request = route.request();
					if (
						! request
							.url()
							.startsWith( new URL( url ).origin + '/' ) ||
						( ! wasm && request.url().includes( '.wasm' ) )
					)
						return route.abort();
					if ( ! request.url().includes( 'oxilay/v1/document/' ) )
						return route.continue();
					if ( request.method() !== 'GET' ) return route.abort();
					const response = await route.fetch();
					const data = await response.json();
					data.document.blocks = Array.from(
						{ length: count },
						( _, i ) => ( {
							id: 'w' + i,
							type: 'heading',
							props: { text: 'Service ' + i, level: 'h2' },
							style: {},
							className: '',
							cssId: '',
						} )
					);
					return route.fulfill( { response, json: data } );
				} );
				await page.goto( url );
				await page
					.locator(
						'#oxilay-editor[data-engine="' +
							( wasm ? 'wasm' : 'js' ) +
							'"]'
					)
					.waitFor();
				const panel = await page
					.getByRole( 'button', { name: 'Structure', exact: true } )
					.evaluate( async ( button ) => {
						const frame = () =>
							new Promise( ( resolve ) =>
								requestAnimationFrame( resolve )
							);
						await frame();
						const start = performance.now();
						button.click();
						await frame();
						await frame();
						const elapsed = performance.now() - start;
						const tree = document.querySelector( '.oxilay-tree' );
						return {
							openMs: Math.round( elapsed ),
							rows: tree.querySelectorAll( '[data-node]' ).length,
							panelNodes: tree.querySelectorAll( '*' ).length,
						};
					} );
				await page.locator( '[data-node=w1]' ).click();
				const result = await page.evaluate( async () => {
					const root = document
						.querySelector( '.oxilay-stage iframe' )
						.contentDocument.querySelector( '#oxilay-root' );
					const frame = () =>
						new Promise( ( r ) => requestAnimationFrame( r ) );
					const times = [];
					const syncTimes = [];

					const stats = ( values ) => {
						values.sort( ( a, b ) => a - b );
						return {
							medianMs: +values[ 9 ].toFixed( 1 ),
							p95Ms: +values[ 18 ].toFixed( 1 ),
						};
					};
					for ( let i = 0; i < 22; i++ ) {
						await frame();
						const start = performance.now();
						document.body.dispatchEvent(
							new KeyboardEvent( 'keydown', {
								bubbles: true,
								altKey: true,
								key: i % 2 ? 'ArrowDown' : 'ArrowUp',
							} )
						);
						if (
							root.firstElementChild.dataset.oxilayNode !==
							( i % 2 ? 'w0' : 'w1' )
						)
							throw Error( 'Canvas did not move' );
						if ( i >= 2 )
							syncTimes.push( performance.now() - start );
						if (
							document.querySelector( '.oxilay-tree [data-node]' )
								?.dataset.node !== ( i % 2 ? 'w0' : 'w1' )
						)
							throw Error( 'Structure did not move' );
						await frame();
						await frame();
						if ( i >= 2 ) times.push( performance.now() - start );
					}
					return {
						...stats( times ),
						syncMs: stats( syncTimes ).medianMs,
						canvasRows: root.children.length,
					};
				} );
				assert.equal( result.canvasRows, count );
				if ( count > 250 )
					assert.ok(
						panel.rows < 80,
						'Expected bounded Structure rows'
					);
				console.log(
					JSON.stringify( {
						count,
						engine: wasm ? 'WASM' : 'JS',
						...panel,
						...result,
					} )
				);
				await page.close();
			}
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
