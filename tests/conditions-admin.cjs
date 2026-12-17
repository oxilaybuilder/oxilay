// Use a disposable template with no staged changes on an isolated site.
const { chromium } = require( 'playwright' ),
	env = process.env,
	assert = require( 'node:assert/strict' );
( async () => {
	assert.equal( env.OXILAY_DESIGN_TEST, '1' );
	const id = Number( env.OXILAY_TEMPLATE_ID );
	assert.ok( id );
	const browser = await chromium.launch( {
		executablePath: env.OXILAY_BROWSER,
	} );
	try {
		const page = await browser.newPage( {
			storageState: env.OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 830 },
		} );
		const errors = [];
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		page.setDefaultTimeout( 10000 );
		const url = new URL( env.OXILAY_EDITOR_URL );
		await page.route( '**/*', ( r ) =>
			r
				.request()
				.url()
				.startsWith( url.origin + '/' )
				? r.continue()
				: r.abort()
		);
		url.search = '?page=oxilay-theme-builder&filter=header';
		await page.goto( url.href );
		const open = page.locator( '[data-conditions="' + id + '"]' );
		const dialog = page.locator( '#ox-conditions' );
		const save = dialog.getByText( 'Save conditions' );
		await open.click();
		await dialog.getByText( '+ Add condition' ).click();
		await dialog
			.locator( 'select[aria-label="Select target"]:visible' )
			.selectOption( { index: 1 } );
		const target = await dialog
			.locator( 'select[aria-label="Select target"]:visible' )
			.inputValue();
		if ( env.OXILAY_SHOTS )
			await page.screenshot( {
				path: env.OXILAY_SHOTS + '/conditions.png',
			} );
		await save.click();
		await dialog.waitFor( { state: 'hidden' } );
		await page.reload();
		await open.click();
		assert.equal(
			await dialog
				.locator( 'select[aria-label="Select target"]:visible' )
				.inputValue(),
			target
		);
		await page.setViewportSize( { width: 375, height: 760 } );
		assert(
			await dialog.evaluate( ( n ) => n.scrollWidth <= n.clientWidth )
		);
		await dialog.getByText( 'Remove' ).last().click();
		await save.click();
		await dialog.waitFor( { state: 'hidden' } );
		assert.deepEqual( errors, [] );
		console.log(
			'Add, save, reload, remove and mobile display conditions passed.'
		);
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
