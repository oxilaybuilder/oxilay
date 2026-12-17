// This test publishes a large layout. Use an empty disposable page.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_EDITOR_URL: url,
	OXILAY_STORAGE_STATE,
	OXILAY_BROWSER,
	OXILAY_ENGINE,
	OXILAY_DESIGN_TEST,
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const page = await browser.newPage( {
			storageState: OXILAY_STORAGE_STATE,
			viewport: { width: 1440, height: 860 },
		} );
		page.setDefaultTimeout( 45000 );
		if ( OXILAY_ENGINE === 'js' ) {
			await page.addInitScript( () => {
				Object.defineProperty( Element.prototype, 'moveBefore', {
					value: undefined,
				} );
			} );
		}
		const errors = [];
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		let seed = true;
		const heading = ( id ) => ( {
			id,
			type: 'heading',
			name: id,
			props: { text: id, level: 'h2' },
			style: {},
			cssId: '',
			className: '',
		} );
		const container = ( id, children ) => ( {
			...heading( id ),
			type: 'container',
			props: {},
			children,
		} );
		await page.route( '**/*', async ( route ) => {
			const req = route.request();
			if (
				! req.url().startsWith( new URL( url ).origin + '/' ) ||
				( OXILAY_ENGINE === 'js' && req.url().includes( '.wasm' ) )
			)
				return route.abort();
			if (
				! seed ||
				req.method() !== 'GET' ||
				! req.url().includes( 'oxilay/v1/document/' )
			)
				return route.continue();
			seed = false;
			const response = await route.fetch(),
				data = await response.json();
			assert.equal( data.document.blocks.length, 0 );
			data.document.blocks = [
				container( 'group', [
					heading( 'first' ),
					container( 'child', [ heading( 'nested' ) ] ),
				] ),
				...Array.from( { length: 550 }, ( _, i ) =>
					heading( 'row' + i )
				),
			];
			await route.fulfill( { response, json: data } );
		} );
		const row = ( id ) => page.locator( '[data-node="' + id + '"]' );
		const btn = ( name ) =>
			page.getByRole( 'button', { name, exact: true } );
		const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
		const root = frame.locator( '#oxilay-root' );
		const tree = page.locator( '.oxilay-tree' );
		const open = async () => {
			await page
				.locator(
					'#oxilay-editor[data-engine="' +
						( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
						'"]'
				)
				.waitFor();
			await btn( 'Structure' ).click();
			await row( 'group' ).waitFor();
			assert.ok( ( await tree.locator( '[data-node]' ).count() ) < 80 );
		};
		const order = async () =>
			root
				.locator( ':scope > [data-oxilay-node]' )
				.evaluateAll( ( nodes ) =>
					nodes.map( ( n ) => n.dataset.oxilayNode )
				);
		await page.goto( url );
		await open();
		await row( 'group' ).press( 'ArrowLeft' );
		assert.equal( await row( 'nested' ).count(), 0 );
		await row( 'group' ).press( 'ArrowRight' );
		await row( 'nested' ).waitFor();
		await row( 'group' ).click();
		await page.keyboard.press( 'Alt+ArrowDown' );
		assert.deepEqual( ( await order() ).slice( 0, 2 ), [
			'row0',
			'group',
		] );
		assert.deepEqual(
			await tree
				.locator( '[data-node]' )
				.evaluateAll( ( nodes ) =>
					nodes.slice( 0, 5 ).map( ( n ) => n.dataset.node )
				),
			[ 'row0', 'group', 'first', 'child', 'nested' ]
		);
		await page.keyboard.press( 'Alt+ArrowUp' );
		assert.equal(
			await page.evaluate( () => document.activeElement.dataset.node ),
			'group'
		);
		assert.equal( ( await order() )[ 0 ], 'group' );
		await row( 'first' ).press( 'End' );
		await row( 'row549' ).waitFor();
		assert.equal(
			await page.evaluate( () => document.activeElement.dataset.node ),
			'row549'
		);
		await row( 'row549' ).click();
		await page.keyboard.press( 'Alt+ArrowUp' );
		assert.deepEqual( ( await order() ).slice( -2 ), [
			'row549',
			'row548',
		] );
		await btn( 'Undo' ).click();
		await btn( 'Redo' ).click();
		await row( 'row549' ).press( 'Home' );
		await row( 'group' ).waitFor();
		await row( 'row0' ).dragTo( row( 'child' ) );
		await root
			.locator( '[data-oxilay-node="child"] > [data-oxilay-node="row0"]' )
			.waitFor();
		await page.locator( '.oxilay-scroll' ).evaluate( ( n ) => {
			n.scrollTop = n.scrollHeight / 2;
		} );
		await row( 'row275' ).waitFor();
		assert.ok( ( await tree.locator( '[data-node]' ).count() ) < 80 );
		await row( 'row275' ).click();
		await page.keyboard.press( 'F2' );
		const name = page.getByRole( 'textbox', { name: 'Element name' } );
		await name.fill( 'Middle heading' );
		await name.press( 'Enter' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await open();
		assert.equal( ( await order() ).length, 550 );
		assert.deepEqual( ( await order() ).slice( -2 ), [
			'row549',
			'row548',
		] );
		await root
			.locator( '[data-oxilay-node="child"] > [data-oxilay-node="row0"]' )
			.waitFor();
		await page.locator( '.oxilay-scroll' ).evaluate( ( n ) => {
			n.scrollTop = n.scrollHeight / 2;
		} );
		await row( 'row275' ).waitFor();
		assert.equal( await row( 'row275' ).textContent(), 'Middle heading' );
		assert.deepEqual( errors, [] );
		console.log(
			'Large Structure: nested fold, sibling move, keyboard, scroll, drag, rename, undo/redo, save and reopen passed.'
		);
	} finally {
		await browser.close();
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
