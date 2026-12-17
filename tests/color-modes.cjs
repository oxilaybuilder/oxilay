// Use a disposable, published, empty page on an isolated WordPress installation.
const assert = require( 'node:assert/strict' );
const {
	OXILAY_DESIGN_TEST,
	OXILAY_BROWSER,
	OXILAY_STORAGE_STATE,
	OXILAY_EDITOR_URL,
	OXILAY_ENGINE,
	OXILAY_SHOTS,
	OXILAY_TEST_BROWSER = 'chromium',
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
( async () => {
	const driver = require( 'playwright' )[ OXILAY_TEST_BROWSER ];
	const browser = await driver.launch(
		OXILAY_TEST_BROWSER === 'chromium'
			? { executablePath: OXILAY_BROWSER }
			: {}
	);
	const ctx = await browser.newContext( {
		storageState: OXILAY_STORAGE_STATE,
		colorScheme: 'light',
		viewport: { width: 1440, height: 900 },
	} );
	ctx.setDefaultTimeout( 10000 );
	const origin = new URL( OXILAY_EDITOR_URL ).origin;
	await ctx.route( '**/*', ( r ) =>
		r
			.request()
			.url()
			.startsWith( origin + '/' ) &&
		! ( OXILAY_ENGINE === 'js' && r.request().url().includes( '.wasm' ) )
			? r.continue()
			: r.abort()
	);
	const errors = [];
	ctx.on( 'page', ( tab ) =>
		tab.on( 'pageerror', ( e ) => errors.push( e.message ) )
	);
	const page = await ctx.newPage();
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const field = ( name ) => page.getByLabel( name, { exact: true } ).last();
	const set = async ( name, v ) => {
		const input = page.getByRole( 'textbox', { name, exact: true } ).last();
		await input.fill( v );
		await input.press( 'Tab' );
	};
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const site = async () => {
		await field( 'Oxilay menu' ).click();
		await btn( 'Site Settings' ).click();
	};
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		page.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const day = [ 'rgb(17, 48, 72)', 'rgb(229, 243, 248)' ];
	const night = [ 'rgb(146, 229, 221)', 'rgb(17, 31, 49)' ];
	async function check( surface, expected ) {
		let result;
		for ( let i = 0; i < 50; i++ ) {
			try {
				result = await surface
					.locator( '.oxilay-document:has([data-widget=heading])' )
					.first()
					.evaluate(
						( root ) => [
							getComputedStyle(
								root.querySelector(
									'[data-widget=heading] [data-part=title]'
								)
							).color,
							getComputedStyle( root ).backgroundColor,
							getComputedStyle( document.body ).backgroundColor,
						],
						null,
						{ timeout: 600 }
					);
			} catch {
				result = null;
			}
			if (
				expected.every( ( v, i ) => v === result?.[ i ] ) &&
				result[ 2 ] === expected[ 1 ]
			)
				return;
			await page.waitForTimeout( 100 );
		}
		assert.deepEqual( result, [ ...expected, expected[ 1 ] ] );
	}
	let original, revision;
	try {
		await page.goto( OXILAY_EDITOR_URL );
		await page
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		const theme = await page
			.locator( '#oxilay-editor' )
			.getAttribute( 'data-theme' );
		original = await page.evaluate( () => oxilayConfig.design.values );
		await site();
		await field( 'Site color mode' ).selectOption( 'system' );
		await set( 'Primary', '#113048' );
		await set( 'Primary dark', '#92e5dd' );
		await set( 'Text', '#234862' );
		await set( 'Text dark', '#d3ebff' );
		await btn( 'Add color' ).click();
		await set( 'Custom color name', 'Surface' );
		await set( 'Custom color value', '#e5f3f8' );
		await set( 'Custom color dark', '#111f31' );
		await page
			.locator( '.oxilay-site summary' )
			.filter( { hasText: /^Background$/ } )
			.click();
		await btn( 'Global colors · Canvas background' ).click();
		await btn( 'Global Surface · Canvas background' ).click();
		await btn( 'Save site settings' ).click();
		await page
			.getByText( 'Site settings saved', { exact: true } )
			.waitFor();
		revision = await page.evaluate( () => oxilayConfig.design.revision );
		await page.reload();
		await btn( 'Page Settings' ).click();
		await field( 'Page layout' ).selectOption( 'canvas' );
		await btn( 'Style' ).click();
		await btn( 'Global colors · Page background' ).click();
		await btn( 'Global Surface · Page background' ).click();
		await btn( 'Advanced' ).click();
		await btn( 'Edit Spacing' ).click();
		await btn( 'Link padding sides' ).click();
		await field( 'Padding top' ).fill( '84' );
		await field( 'Padding top' ).press( 'Tab' );
		await page.keyboard.press( 'Escape' );
		await btn( 'Add elements' ).click();
		await btn( 'Heading' ).click();
		await set( 'Text', 'Studio Oxilay' );
		await btn( 'Style' ).click();
		await btn( 'Global colors · Color' ).click();
		await btn( 'Global Primary · Color' ).click();
		await btn( 'Edit Typography' ).click();
		await field( 'Font size' ).fill( '60' );
		await field( 'Font size' ).press( 'Tab' );
		await page.keyboard.press( 'Escape' );
		await check( frame, day );
		await btn( 'Preview colors' ).click();
		await btn( 'Preview dark' ).click();
		await check( frame, night );
		assert.equal( await field( 'Color' ).inputValue(), '#92e5dd' );
		await btn( 'Add elements' ).click();
		await field( 'Search elements' ).fill( 'Color Mode' );
		await btn( 'Color Mode Switch' ).click();
		await btn( 'Style' ).click();
		await btn( 'Global colors · Color' ).click();
		await btn( 'Global Text · Color' ).click();
		await btn( 'Advanced' ).click();
		await btn( 'Edit Spacing' ).click();
		await field( 'Margin top' ).fill( '28' );
		await field( 'Margin top' ).press( 'Tab' );
		await page.keyboard.press( 'Escape' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		const [ live ] = await Promise.all( [
			ctx.waitForEvent( 'page' ),
			btn( 'Live Preview' ).click(),
		] );
		await check( live, night );
		await live.evaluate( () => ( window.initial = document ) );
		await page.bringToFront();
		await site();
		assert.equal( await field( 'Site color mode' ).inputValue(), 'system' );
		assert.equal(
			await field( 'Custom color dark' ).inputValue(),
			'#111f31'
		);
		await page
			.locator( '.oxilay-scroll' )
			.evaluate(
				( node ) =>
					( node.scrollTop =
						node.querySelector( '.oxilay-settings-category' )
							.offsetTop - node.offsetTop )
			);
		await shot( 'palette-dark' );
		await btn( 'Preview light' ).click();
		await check( frame, day );
		await check( live, day );
		assert.equal(
			await page.locator( '#oxilay-editor' ).getAttribute( 'data-theme' ),
			theme
		);
		assert.equal( await btn( 'Save site settings' ).isDisabled(), true );
		await shot( 'palette-light' );
		await btn( 'Preview dark' ).click();
		await btn( 'Reset Primary dark' ).click();
		await check( frame, [ day[ 0 ], night[ 1 ] ] );
		await check( live, [ day[ 0 ], night[ 1 ] ] );
		assert.ok( await live.evaluate( () => document === window.initial ) );
		assert.equal(
			await live.evaluate(
				() => document.documentElement.dataset.oxilayModeKey
			),
			undefined
		);
		const visitors = await browser.newContext( { colorScheme: 'light' } );
		const visitor = await visitors.newPage();
		await visitor.emulateMedia( { colorScheme: 'dark' } );
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		await check( visitor, night );
		await visitor.emulateMedia( { colorScheme: 'light' } );
		await check( visitor, day );
		const choice = ( name ) =>
			visitor.locator( '[data-oxilay-choice="' + name + '"]' );
		await choice( 'dark' ).click();
		await check( visitor, night );
		const second = await visitors.newPage();
		await second.goto( visitor.url() );
		await check( second, night );
		await visitor.reload();
		await check( visitor, night );
		assert.equal(
			await choice( 'dark' ).getAttribute( 'aria-pressed' ),
			'true'
		);
		await choice( 'default' ).click();
		await check( visitor, day );
		await check( second, day );
		await visitor.emulateMedia( { colorScheme: 'dark' } );
		await check( visitor, night );
		await choice( 'light' ).click();
		await check( visitor, day );
		await btn( 'Discard' ).click();
		await check( frame, night );
		await btn( 'Preview site default' ).click();
		await check( frame, day );
		await field( 'Site color mode' ).selectOption( 'dark' );
		await check( frame, night );
		await field( 'Site color mode' ).selectOption( 'light' );
		await check( frame, day );
		await field( 'Site color mode' ).selectOption( 'dark' );
		await check( frame, night );
		await btn( 'Remove custom color' ).last().click();
		await check( frame, [ night[ 0 ], day[ 1 ] ] );
		await btn( 'Discard' ).click();
		await check( frame, day );
		await page.reload();
		await check( frame, day );
		assert.deepEqual( errors, [] );
		console.log(
			OXILAY_TEST_BROWSER,
			OXILAY_ENGINE,
			'dual palettes, custom fallback, preview sync, isolation, persistence and page reload passed.'
		);
	} catch ( error ) {
		await shot( 'palette-failure' );
		console.error( errors );
		throw error;
	} finally {
		try {
			if ( revision )
				assert.ok(
					await page.evaluate(
						async ( body ) =>
							(
								await fetch( oxilayConfig.designEndpoint, {
									method: 'POST',
									headers: {
										'Content-Type': 'application/json',
										'X-WP-Nonce': oxilayConfig.nonce,
									},
									body: JSON.stringify( body ),
								} )
							).ok,
						{ revision, values: original }
					),
					'Could not restore site settings'
				);
		} finally {
			await browser.close();
		}
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
