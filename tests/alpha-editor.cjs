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
	ctx.setDefaultTimeout( 45000 );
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
	const setNumber = async ( name, value ) => {
		const input = field( name );
		await input.fill( value );
		await input.press( 'Tab' );
	};
	const close = () => page.keyboard.press( 'Escape' );
	const expectColor = async ( el, rgb ) => {
		for ( let i = 0; i < 65; i++ ) {
			if (
				( await el.evaluate(
					( n ) => getComputedStyle( n ).color
				) ) === rgb
			)
				return;
			await page.waitForTimeout( 80 );
		}
		assert.equal(
			await el.evaluate( ( n ) => getComputedStyle( n ).color ),
			rgb
		);
	};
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
		await site();
		await btn( 'Add color' ).click();
		await set( 'Custom color name', 'Azure' );
		await set( 'Custom color value', '#125678' );
		await btn( 'Custom color picker' ).last().click();
		await setNumber( 'Custom color value alpha', '50' );
		assert.equal(
			await field( 'Custom color value' ).inputValue(),
			'#12567880'
		);
		await shot( 'alpha-global' );
		await close();
		await btn( 'Custom color dark picker' ).last().click();
		await btn( 'Transparent' ).click();
		assert.equal(
			await field( 'Custom color dark' ).inputValue(),
			'#12567800'
		);
		await close();
		await btn( 'Save site settings' ).click();
		await page
			.getByText( 'Site settings saved', { exact: true } )
			.waitFor();
		revision = await page.evaluate( () => oxilayConfig.design.revision );
		await btn( 'Page Settings' ).click();
		await field( 'Page layout' ).selectOption( 'canvas' );
		await btn( 'Add elements' ).click();
		await btn( 'Heading' ).click();
		await set( 'Text', 'Studio Oxilay' );
		await btn( 'Style' ).click();
		await btn( 'Global colors · Color' ).click();
		await btn( 'Global Azure · Color' ).click();
		const first = frame.getByText( 'Studio Oxilay', { exact: true } );
		await expectColor( first, 'rgba(18, 86, 120, 0.5)' );
		await btn( 'Color picker' ).click();
		await field( 'Color alpha slider' ).press( 'ArrowRight' );
		assert.equal( await field( 'Color alpha' ).inputValue(), '51' );
		await btn( 'Opaque' ).click();
		await expectColor( first, 'rgb(18, 86, 120)' );
		await set( 'Color hex', '#00000080' );
		await field( 'Color format' ).selectOption( 'hsl' );
		await setNumber( 'Color Hue °', '120' );
		await setNumber( 'Color Saturation %', '100' );
		await setNumber( 'Color Lightness %', '50' );
		assert.equal( await field( 'Color' ).inputValue(), '#00ff0080' );
		await shot( 'alpha-hsl' );
		await field( 'Color format' ).selectOption( 'rgb' );
		assert.equal( await field( 'Color Green' ).inputValue(), '255' );
		await setNumber( 'Color Red', '32' );
		assert.equal( await field( 'Color' ).inputValue(), '#20ff0080' );
		await field( 'Color format' ).selectOption( 'hex' );
		assert.equal( await field( 'Color hex' ).inputValue(), '#20ff0080' );
		await set( 'Color hex', '#2468' );
		await setNumber( 'Color alpha', '75' );
		assert.equal( await field( 'Color' ).inputValue(), '#224466bf' );
		await shot( 'alpha-widget' );
		await close();
		await btn( 'Edit Background' ).click();
		await btn( 'Gradient' ).click();
		await btn( 'First gradient picker' ).click();
		await setNumber( 'First gradient color alpha', '25' );
		await close();
		await btn( 'Second gradient picker' ).click();
		await btn( 'Transparent' ).click();
		await close();
		await close();
		await page.keyboard.press( 'Control+c' );
		await btn( 'Add elements' ).click();
		await btn( 'Heading' ).click();
		await set( 'Text', 'Second heading' );
		await btn( 'Style' ).click();
		await page.keyboard.press( 'Control+Shift+v' );
		assert.equal( await field( 'Color' ).inputValue(), '#224466bf' );
		await btn( 'Undo' ).click();
		assert.equal( await field( 'Color' ).inputValue(), '' );
		await btn( 'Redo' ).click();
		assert.equal( await field( 'Color' ).inputValue(), '#224466bf' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await first.waitFor();
		const visitor = await browser.newPage();
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		for ( const view of [ frame, visitor ] ) {
			const headings = view.locator(
				'[data-widget=heading] [data-part=title]'
			);
			assert.equal( await headings.count(), 2 );
			for ( const heading of await headings.all() ) {
				const styles = await heading.evaluate( ( n ) => [
					getComputedStyle( n ).color,
					getComputedStyle( n ).backgroundImage,
				] );
				assert.match( styles[ 0 ], /rgba\(34, 68, 102, 0\.7/ );
				assert.match(
					styles[ 1 ],
					/linear-gradient.*rgba\(99, 84, 199, 0\.25.*rgba\(235, 91, 37, 0\)/
				);
			}
		}
		assert.deepEqual( errors, [] );
		console.log(
			OXILAY_TEST_BROWSER,
			OXILAY_ENGINE,
			'alpha, transparent, palette, gradients, paste style, undo/redo and public page passed'
		);
	} catch ( error ) {
		await shot( 'alpha-failure' );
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
