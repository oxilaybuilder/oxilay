// Run only against an isolated WordPress installation with an empty page.
const assert = require( 'node:assert/strict' );
const playwright = require( 'playwright' );
const env = process.env;
assert.equal( env.OXILAY_DESIGN_TEST, '1' );
( async () => {
	const engine = env.OXILAY_TEST_BROWSER || 'chromium';
	const browser = await playwright[ engine ].launch( {
		executablePath: env.OXILAY_BROWSER,
		headless: env.OXILAY_HEADED !== '1',
	} );
	try {
		const ctx = await browser.newContext( {
			storageState: env.OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 860 },
		} );
		const origin = new URL( env.OXILAY_EDITOR_URL ).origin;
		const errors = [],
			external = [];
		ctx.on( 'page', ( tab ) =>
			tab.on( 'pageerror', ( err ) => errors.push( err.message ) )
		);
		await ctx.route( '**/*', ( route ) => {
			const url = route.request().url();
			if ( url.startsWith( origin + '/' ) ) return route.continue();
			if ( url.includes( 'fonts.googleapis.com' ) ) external.push( url );
			return route.abort();
		} );
		const page = await ctx.newPage();
		page.setDefaultTimeout( 15000 );
		const btn = ( name ) =>
			page.getByRole( 'button', { name, exact: true } );
		const shot = async ( name ) => {
			if ( env.OXILAY_SHOTS )
				await page.screenshot( {
					path: env.OXILAY_SHOTS + '/' + engine + '-' + name + '.png',
				} );
		};
		await page.goto( env.OXILAY_EDITOR_URL );
		await btn( 'Heading' ).click();
		await page
			.getByLabel( 'Text', { exact: true } )
			.fill( 'Design in context' );
		await btn( 'Style' ).click();
		const group = page.locator( '[data-control-group=typography]' ).first();
		await btn( 'Edit Typography' ).click();
		const font = page.getByRole( 'combobox', {
			name: 'Font family',
			exact: true,
		} );
		await font.click();
		const list = page.getByRole( 'listbox', {
			name: 'Font family options',
		} );
		const option = ( name ) =>
			list.getByRole( 'option', { name, exact: true } );
		await option( 'ABeeZee Google' ).waitFor();
		assert.equal(
			await page.locator( '.ox-font-picker:visible' ).count(),
			1
		);
		assert.match(
			await page.locator( '.ox-font-count:visible' ).innerText(),
			/1,961/
		);
		await shot( 'catalog' );
		await page
			.locator( '.ox-font-filters:visible' )
			.getByText( 'Local', { exact: true } )
			.click();
		assert.equal( await list.getByRole( 'option' ).count(), 40 );
		await page
			.locator( '.ox-font-filters:visible' )
			.getByText( 'All', { exact: true } )
			.click();
		await option( 'ABeeZee Google' ).waitFor();
		const n = await list.getByRole( 'option' ).count();
		await list.evaluate( ( el ) => {
			el.scrollTop = el.scrollHeight;
		} );
		await list.getByRole( 'option' ).nth( n ).waitFor();
		await font.fill( 'Yeseva' );
		await option( 'Yeseva One Google' ).waitFor();
		await font.press( 'Escape' );
		await list.waitFor( { state: 'hidden' } );
		assert.equal( await font.inputValue(), '' );
		await font.fill( 'notafontxyz' );
		await page.getByText( 'No matching fonts', { exact: true } ).waitFor();
		await font.fill( 'jakarta' );
		await option( 'Plus Jakarta Sans Local' ).waitFor();
		await shot( 'search' );
		await font.press( 'Enter' );
		assert.equal( await font.inputValue(), 'Plus Jakarta Sans' );
		assert.deepEqual( external, [] );
		const reset = btn( 'Reset Font family' );
		const globe = btn( 'Global fonts · Font family' );
		assert.ok(
			( await reset.boundingBox() ).x > ( await globe.boundingBox() ).x
		);
		await btn( 'Close Typography' ).click();
		const order = await group
			.locator( 'button:visible' )
			.evaluateAll( ( items ) =>
				items.map( ( n ) => [
					n.getAttribute( 'aria-label' ),
					n.getBoundingClientRect().x,
				] )
			);
		console.log( 'actions', order );
		assert.equal( order.at( -1 )[ 0 ], 'Reset Typography group' );
		assert.ok( order.at( -1 )[ 1 ] > order.at( -2 )[ 1 ] );
		await shot( 'actions' );
		await btn( 'Reset Typography group' ).click();
		await btn( 'Edit Typography' ).click();
		assert.equal( await font.inputValue(), '' );
		await btn( 'Close Typography' ).click();
		const opened = [];
		ctx.on( 'page', ( tab ) => opened.push( tab ) );
		const eye = btn( 'Live Preview' );
		const [ preview ] = await Promise.all( [
			ctx.waitForEvent( 'page' ),
			eye.click(),
		] );
		await preview.locator( '#oxilay-root' ).waitFor();
		await preview.evaluate( () => {
			window.original = document;
		} );
		for ( let i = 0; i < 3; i++ ) {
			await page.bringToFront();
			await eye.click();
			await preview.waitForFunction( () => document.hasFocus(), null, {
				timeout: 3500,
			} );
		}
		assert.equal( opened.length, 1 );
		assert.ok(
			await preview.evaluate( () => window.original === document )
		);
		await page.bringToFront();
		assert.ok( await preview.evaluate( () => window.opener === null ) );
		await btn( 'Content' ).click();
		await page
			.getByLabel( 'Text', { exact: true } )
			.fill( 'Without a reload' );
		await preview
			.getByText( 'Without a reload', { exact: true } )
			.waitFor();
		assert.ok( await page.evaluate( () => document.hasFocus() ) );
		await preview.close();
		const [ again ] = await Promise.all( [
			ctx.waitForEvent( 'page' ),
			eye.click(),
		] );
		await again.locator( '#oxilay-root' ).waitFor();
		assert.equal( opened.length, 2 );
		assert.deepEqual( errors, [] );
		console.log( 'PASS', engine, browser.version() );
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
