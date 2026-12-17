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
	'Use a private test site and an empty published page.'
);
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	const page = await browser.newPage( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
	} );
	const origin = new URL( OXILAY_EDITOR_URL ).origin;
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	page.setDefaultTimeout( 6500 );
	await page.route( '**/*', ( r ) =>
		r
			.request()
			.url()
			.startsWith( origin + '/' ) &&
		! ( OXILAY_ENGINE === 'js' && r.request().url().includes( '.wasm' ) )
			? r.continue()
			: r.abort()
	);
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const label = ( name ) => page.getByLabel( name, { exact: true } );
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		page.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const edit = async ( ctrl, v ) => {
		await ctrl.fill( v );
		await ctrl.press( 'Tab' );
	};
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const panel = ( name ) =>
		page.locator( 'summary' ).filter( { hasText: name } ).first().click();
	let previous, revision;
	async function saveSite() {
		await btn( 'Save site settings' ).click();
		await page
			.getByText( 'Site settings saved', { exact: true } )
			.waitFor();
		revision = await page.evaluate( () => oxilayConfig.design.revision );
	}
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
		previous = await page.evaluate( () => oxilayConfig.design.values );
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'Site Settings' ).click();
		for ( const [ kind, name, value ] of [
			[ 'color', 'Ocean', '#126e81' ],
			[ 'font', 'Editorial', 'Georgia' ],
			[ 'size', 'Hero', '58' ],
		] ) {
			if ( kind !== 'color' )
				await panel(
					'Global ' + ( kind === 'size' ? 'Sizes' : 'Fonts' )
				);
			await btn( 'Add ' + kind ).click();
			await edit( label( 'Custom ' + kind + ' name' ).last(), name );
			if ( kind === 'size' )
				assert.equal(
					await label( 'Custom size value' )
						.last()
						.getAttribute( 'type' ),
					'number'
				);
			await edit( label( 'Custom ' + kind + ' value' ).last(), value );
			if ( kind === 'color' ) await shot( 'globals' );
		}
		await saveSite();
		await page.reload();
		await btn( 'Heading' ).click();
		await edit( label( 'Text' ), 'Design with purpose' );
		await btn( 'Style' ).click();
		assert.equal( await btn( 'Global Ocean · Color' ).count(), 0 );
		await btn( 'Global colors · Color' ).click();
		await shot( 'palette' );
		await label( 'Search global colors' ).fill( 'ocean' );
		await btn( 'Global Ocean · Color' ).click();
		await btn( 'Edit Typography' ).click();
		await btn( 'Global fonts · Font family' ).click();
		await btn( 'Global Editorial · Font family' ).click();
		await btn( 'Global sizes · Font size' ).click();
		await btn( 'Global Hero · Font size' ).click();
		await frame
			.getByText( 'Design with purpose', { exact: true } )
			.waitFor();
		await page.waitForTimeout( 350 );
		await shot( 'properties' );
		await btn( 'Reset Typography group' ).click();
		await btn( 'Edit Typography' ).click();
		assert.equal( await label( 'Font family' ).inputValue(), '' );
		await btn( 'Undo' ).click();
		await btn( 'Edit Typography' ).click();
		assert.equal( await label( 'Font family' ).inputValue(), 'Georgia' );
		assert.equal(
			await btn( 'Global fonts · Font family' ).getAttribute(
				'data-linked'
			),
			'true'
		);
		await btn( 'Add elements' ).click();
		await label( 'Search elements' ).fill( 'icon' );
		await btn( 'Icon' ).click();
		await btn( 'Choose icon' ).click();
		await btn( 'Brands' ).click();
		await btn( 'Brands 500px' ).waitFor();
		await shot( 'library' );
		await label( 'Search icons' ).fill( 'figma' );
		await btn( 'Brands figma' ).click();
		await frame
			.locator( '#oxilay-root [data-widget=icon] svg.oxilay-fa' )
			.waitFor();
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await frame
			.locator( '#oxilay-root [data-widget=icon] svg.oxilay-fa' )
			.waitFor();
		const visitor = await browser.newPage();
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		const heading = visitor.getByText( 'Design with purpose', {
			exact: true,
		} );
		const computed = () =>
			heading.evaluate( ( t ) => {
				const css = getComputedStyle( t );
				return [ css.color, css.fontSize, css.fontFamily ];
			} );
		assert.deepEqual( await computed(), [
			'rgb(18, 110, 129)',
			'58px',
			'Georgia',
		] );
		assert.equal(
			await visitor
				.locator( '[data-widget=icon] svg.oxilay-fa path' )
				.count(),
			1
		);
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'Site Settings' ).click();
		await edit( label( 'Custom color name' ).last(), 'Sea' );
		await edit( label( 'Custom color value' ).last(), '#825020' );
		await saveSite();
		await visitor.reload();
		assert.equal( ( await computed() )[ 0 ], 'rgb(130, 80, 32)' );
		await btn( 'Remove custom color' ).last().click();
		await saveSite();
		await visitor.reload();
		assert.equal( ( await computed() )[ 0 ], 'rgb(18, 110, 129)' );
		assert.deepEqual( errors, [] );
		console.log(
			'Global colors, fonts, sizes, renaming, deletion fallback, icon library and public render passed.'
		);
	} catch ( e ) {
		await shot( 'error' );
		console.log( errors );
		throw e;
	} finally {
		try {
			if ( revision ) {
				const ok = await page.evaluate(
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
					{ revision, values: previous }
				);
				assert.ok( ok, 'Could not restore test settings.' );
			}
		} finally {
			await browser.close();
		}
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
