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
	const openSection = async ( name ) => {
		const group = page.locator(
			'.oxilay-site details[data-group="' + name + '"]'
		);
		if ( ! ( await group.evaluate( ( node ) => node.open ) ) )
			await group.locator( 'summary' ).first().click();
		await group.evaluate( ( node ) =>
			node.scrollIntoView( { block: 'start' } )
		);
	};
	const number = async ( name, value ) => {
		const input = page.getByRole( 'spinbutton', { name, exact: true } );
		await input.fill( value );
		await input.press( 'Tab' );
	};
	const light = [ 'rgb(19, 43, 64)', 'rgb(235, 244, 250)' ];
	const dark = [ 'rgb(210, 238, 255)', 'rgb(15, 32, 50)' ];
	async function verify(
		view,
		palette,
		top = '34px',
		left = '34px',
		margin = '9px'
	) {
		const expected = [ ...palette, palette[ 0 ], top, left, margin ];
		let actual;
		for ( let i = 0; i < 50; i++ ) {
			try {
				actual = await view.locator( 'body.oxilay-site' ).evaluate(
					( body ) => {
						const css = getComputedStyle( body );
						const p = body.querySelector(
							'[data-widget="text"] p'
						);
						return [
							css.color,
							css.backgroundColor,
							p && getComputedStyle( p ).color,
							css.paddingTop,
							css.paddingLeft,
							css.marginTop,
						];
					},
					null,
					{ timeout: 750 }
				);
			} catch {
				actual = null;
			}
			if ( expected.every( ( v, i ) => actual?.[ i ] === v ) ) return;
			await page.waitForTimeout( 100 );
		}
		assert.deepEqual( actual, expected );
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
		original = await page.evaluate( () => oxilayConfig.design.values );
		await btn( 'Light/Dark Button' ).waitFor();
		await btn( 'Page Settings' ).click();
		await field( 'Page layout' ).selectOption(
			process.env.OXILAY_LAYOUT || 'canvas'
		);
		await btn( 'Add elements' ).click();
		await btn( 'Heading' ).click();
		await set( 'Text', 'Light and dark' );
		await btn( 'Add elements' ).click();
		await btn( 'Text Editor' ).click();
		await btn( 'Add elements' ).click();
		await field( 'Search elements' ).fill( 'dark' );
		await btn( 'Light/Dark Button' ).click();
		await frame.getByRole( 'switch', { name: 'Dark mode' } ).waitFor();
		await site();
		await field( 'Site color mode' ).selectOption( 'system' );
		await set( 'Text', '#132b40' );
		await set( 'Text dark', '#d2eeff' );
		await set( 'Secondary', '#ebf4fa' );
		await set( 'Secondary dark', '#0f2032' );
		await openSection( 'Body' );
		const swatch = page.locator(
			'[data-setting="body-color"] .oxilay-swatch'
		);
		assert.equal( await swatch.getAttribute( 'data-state' ), 'default' );
		assert.equal(
			await page
				.locator(
					'[data-group="Typography"] [data-setting="body-color"]'
				)
				.count(),
			0
		);
		await set( 'Body text color', '#ffffff' );
		assert.equal( await swatch.getAttribute( 'data-state' ), 'color' );
		await set( 'Body text color', 'transparent' );
		assert.equal(
			await swatch.getAttribute( 'data-state' ),
			'transparent'
		);
		await btn( 'Reset Body text color' ).click();
		assert.equal( await swatch.getAttribute( 'data-state' ), 'default' );
		await shot( 'body-default' );
		for ( const [ name, token ] of [
			[ 'Body text color', 'Text' ],
			[ 'Body background color', 'Secondary' ],
		] ) {
			await btn( 'Global colors · ' + name ).click();
			await btn( 'Global ' + token + ' · ' + name ).click();
		}
		await openSection( 'Page Spacing' );
		await number( 'Margin top', '9' );
		await btn( 'Link padding sides' ).click();
		await number( 'Padding top', '34' );
		await verify( frame, light );
		await btn( 'Edit tablet' ).click();
		await number( 'Padding left', '20' );
		await verify( frame, light, '34px', '20px' );
		await btn( 'Edit mobile' ).click();
		await number( 'Padding top', '12' );
		await verify( frame, light, '12px', '20px' );
		await btn( 'Edit desktop' ).click();
		await verify( frame, light );
		await openSection( 'Page Spacing' );
		await shot( 'page-spacing' );
		const previous = await page.evaluate(
			() => oxilayConfig.design.revision
		);
		await btn( 'Save site settings' ).click();
		await page.waitForFunction(
			( old ) => oxilayConfig.design.revision !== old,
			previous
		);
		revision = await page.evaluate( () => oxilayConfig.design.revision );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await verify( frame, light );
		await site();
		await openSection( 'Body' );
		await shot( 'global-body' );
		await btn( 'Preview colors' ).click();
		await page
			.getByRole( 'dialog', { name: 'Preview colors' } )
			.getByRole( 'button', { name: 'Preview dark' } )
			.click();
		await verify( frame, dark );
		await shot( 'global-body-dark' );
		const visitor = await browser.newPage( { colorScheme: 'light' } );
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		await verify( visitor, light );
		const toggle = visitor.getByRole( 'switch', { name: 'Dark mode' } );
		await toggle.press( 'Space' );
		await verify( visitor, dark );
		assert.equal( await toggle.getAttribute( 'aria-checked' ), 'true' );
		await visitor.reload();
		await verify( visitor, dark );
		await toggle.click();
		await verify( visitor, light );
		await visitor.setViewportSize( { width: 767, height: 860 } );
		await verify( visitor, light, '12px', '20px' );
		await btn( 'Page Settings' ).click();
		await btn( 'Style' ).click();
		await set( 'Page background', '#fafafa' );
		await btn( 'Advanced' ).click();
		await btn( 'Edit Spacing' ).click();
		await number( 'Padding top', '7' );
		await page.keyboard.press( 'Escape' );
		await verify( frame, [ dark[ 0 ], 'rgb(250, 250, 250)' ], '7px' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await visitor.reload();
		await verify(
			visitor,
			[ light[ 0 ], 'rgb(250, 250, 250)' ],
			'7px',
			'20px'
		);
		await site();
		await openSection( 'Body' );
		await shot( 'body-override' );
		await btn( 'Review page colors' ).click();
		assert.equal(
			await field( 'Page background' ).inputValue(),
			'#fafafa'
		);
		await btn( 'Reset Page background' ).click();
		await site();
		await openSection( 'Page Spacing' );
		await btn( 'Review page spacing' ).click();
		await btn( 'Edit Spacing' ).click();
		await btn( 'Reset padding' ).click();
		await page.keyboard.press( 'Escape' );
		await verify( frame, dark );
		assert.deepEqual( errors, [] );
		console.log(
			OXILAY_TEST_BROWSER,
			OXILAY_ENGINE,
			'Body colors, swatches, Light/Dark Button, global spacing, responsive cascade and page overrides passed.'
		);
	} catch ( error ) {
		await shot( 'body-failure' );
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
