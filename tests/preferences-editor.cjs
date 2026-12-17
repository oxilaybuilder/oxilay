const { chromium } = require( 'playwright' );
const assert = require( 'node:assert/strict' );
const {
	OXILAY_DESIGN_TEST,
	OXILAY_BROWSER,
	OXILAY_STORAGE_STATE,
	OXILAY_EDITOR_URL,
	OXILAY_ENGINE,
	OXILAY_SHOTS,
} = process.env;
assert.equal(
	OXILAY_DESIGN_TEST,
	'1',
	'Use a test account and an empty published test page.'
);
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	const page = await browser.newPage( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
		colorScheme: 'light',
	} );
	page.setDefaultTimeout( 7000 );
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const field = ( name ) => page.getByLabel( name, { exact: true } );
	const set = async ( name, v ) => {
		await field( name ).fill( v );
		await field( name ).press( 'Tab' );
	};
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		page.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const origin = new URL( OXILAY_EDITOR_URL ).origin;
	await page.route( '**/*', ( r ) =>
		r
			.request()
			.url()
			.startsWith( origin + '/' ) &&
		! ( OXILAY_ENGINE === 'js' && r.request().url().includes( '.wasm' ) )
			? r.continue()
			: r.abort()
	);
	const ready = () =>
		page
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
	let original;
	const mode = async ( name ) => {
		if ( ( await btn( name ).getAttribute( 'aria-pressed' ) ) === 'true' )
			return;
		await btn( name ).click();
		await page.getByText( 'Preference saved', { exact: true } ).waitFor();
		await page.waitForFunction(
			() => ! document.querySelector( '.oxilay-themes button' ).disabled
		);
	};
	const theme = ( name ) =>
		page.locator( '#oxilay-editor[data-theme="' + name + '"]' ).waitFor();
	try {
		await page.goto( OXILAY_EDITOR_URL );
		await ready();
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		original = await page.evaluate( () => oxilayConfig.theme );
		const bg = () =>
			frame
				.locator( 'body' )
				.evaluate( ( t ) => getComputedStyle( t ).backgroundColor );
		const initial = await bg();
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'User Preferences' ).click();
		await mode( 'Dark' );
		await theme( 'dark' );
		await shot( 'preferences' );
		assert.equal( await bg(), initial );
		assert.ok( await btn( 'Save changes' ).isDisabled() );
		await page.reload();
		await ready();
		await theme( 'dark' );
		await shot( 'dark' );
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'User Preferences' ).click();
		await mode( 'Auto' );
		await theme( 'light' );
		await page.emulateMedia( { colorScheme: 'dark' } );
		await theme( 'dark' );
		await mode( 'Light' );
		await theme( 'light' );
		await mode( 'Dark' );
		await btn( 'Add elements' ).click();
		await btn( 'Button' ).click();
		await set( 'Text', 'Explore the studio' );
		await btn( 'Choose icon' ).click();
		await field( 'Search icons' ).fill( 'arrow-right' );
		await btn( 'Solid arrow-right' ).click();
		await btn( 'Edit Icon options' ).click();
		await field( 'Icon position' ).selectOption( 'after' );
		await btn( 'Style' ).click();
		await btn( 'Global colors · Color' ).click();
		await btn( 'Global Primary · Color' ).click();
		await btn( 'Global colors · Color' ).click();
		await shot( 'dark-colors' );
		await btn( 'Unlink and keep value' ).click();
		assert.equal(
			await btn( 'Global colors · Color' ).getAttribute( 'data-linked' ),
			'false'
		);
		await set( 'Color', '#ffffff' );
		await btn( 'Edit Background' ).click();
		await btn( 'Gradient' ).click();
		await field( 'Gradient type' ).selectOption( 'radial' );
		await field( 'First gradient color' ).fill( '#ad410e' );
		await field( 'Second gradient color' ).fill( '#672300' );
		await btn( 'Edit Background' ).click();
		await btn( 'Edit Border' ).click();
		await field( 'Border style' ).selectOption( 'solid' );
		await set( 'Border width Top', '3' );
		await btn( 'Link border width values' ).click();
		await set( 'Border width Left', '6' );
		await set( 'Border radius Top left', '16' );
		await btn( 'Global colors · Border color' ).click();
		await btn( 'Global Accent · Border color' ).click();
		await shot( 'dark-border-group' );
		await btn( 'Edit Box shadow' ).click();
		await field( 'Shadow position' ).selectOption( 'inset' );
		await shot( 'dark-border' );
		await page.keyboard.press( 'Escape' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await ready();
		const visitor = await browser.newPage();
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		const style = ( t ) => {
			const s = getComputedStyle( t );
			return [
				s.borderWidth,
				s.borderRadius,
				s.borderColor,
				s.backgroundImage,
				s.boxShadow,
			];
		};
		const result = await visitor
			.getByText( 'Explore the studio', { exact: true } )
			.evaluate( style );
		assert.equal(
			await visitor.locator( '[data-part=button] svg.oxilay-fa' ).count(),
			1
		);
		assert.deepEqual(
			result,
			await frame
				.getByText( 'Explore the studio', { exact: true } )
				.evaluate( style )
		);
		assert.equal( result[ 0 ], '3px 3px 3px 6px' );
		assert.equal( result[ 1 ], '16px' );
		assert.match( result[ 3 ], /radial-gradient/ );
		assert.match( result[ 4 ], /inset/ );
		assert.deepEqual( errors, [] );
		console.log(
			'Account theme persistence, auto, unlink, radius, border, gradient, shadow and preview parity passed.'
		);
	} catch ( e ) {
		await shot( 'preferences-error' );
		console.log( errors );
		throw e;
	} finally {
		try {
			if ( original ) {
				const ok = await page.evaluate(
					async ( theme ) =>
						(
							await fetch( oxilayConfig.preferencesEndpoint, {
								method: 'POST',
								headers: {
									'Content-Type': 'application/json',
									'X-WP-Nonce': oxilayConfig.nonce,
								},
								body: JSON.stringify( {
									theme,
									document: oxilayConfig.id,
								} ),
							} )
						).ok,
					original
				);
				assert.ok( ok, 'Preference restoration failed.' );
			}
		} finally {
			await browser.close();
		}
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
