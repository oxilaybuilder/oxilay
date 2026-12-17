// Use an isolated WordPress site and an empty published test page. Site settings are restored on exit.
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
assert.equal( OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	const page = await browser.newPage( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
	} );
	const origin = new URL( OXILAY_EDITOR_URL ).origin;
	page.setDefaultTimeout( 7500 );
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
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
	const field = ( name ) => page.getByLabel( name, { exact: true } );
	const set = async ( name, v ) => {
		await field( name ).fill( v );
		await field( name ).press( 'Tab' );
	};
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		page.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const fold = async ( name ) => {
		const el = page.locator(
			'.oxilay-site details[data-group="' + name + '"]'
		);
		if ( ! ( await el.evaluate( ( e ) => e.open ) ) )
			await el.locator( 'summary' ).click();
	};
	const site = async () => {
		await field( 'Oxilay menu' ).click();
		await btn( 'Site Settings' ).click();
	};
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const heading = frame.locator( '#oxilay-root [data-part=title]' ).first();
	const close = () => page.keyboard.press( 'Escape' );
	const ready = () =>
		page
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
	async function check( el, key, expected ) {
		for ( let i = 0; i < 50; i++ ) {
			const value = await el.evaluate(
				( e, k ) => getComputedStyle( e )[ k ],
				key
			);
			if ( value === expected ) return;
			await page.waitForTimeout( 80 );
		}
		assert.equal(
			await el.evaluate( ( e, k ) => getComputedStyle( e )[ k ], key ),
			expected,
			key
		);
	}
	let original, revision;
	async function save() {
		const result = page.waitForResponse(
			( r ) =>
				r.url().includes( 'site-settings' ) &&
				r.request().method() === 'POST'
		);
		await btn( 'Save site settings' ).click();
		const response = await result;
		assert.ok( response.ok(), await response.text() );
		revision = ( await response.json() ).revision;
		await page.waitForFunction(
			( rev ) => oxilayConfig.design.revision === rev,
			revision
		);
	}
	try {
		await page.goto( OXILAY_EDITOR_URL );
		await ready();
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		original = await page.evaluate( () => oxilayConfig.design.values );
		await btn( 'Heading' ).click();
		await set( 'Text', 'Creative studio' );
		await site();
		await shot( 'settings-system' );
		await fold( 'Typography' );
		await btn( 'Edit H2' ).click();
		await set( 'Font size', '39' );
		await field( 'Apply to all H2 headings' ).check();
		await check( heading, 'fontSize', '39px' );
		await shot( 'heading-style' );
		await close();
		await btn( 'Manage global typography' ).click();
		await btn( 'Add typography' ).click();
		await set( 'Style name', 'Editorial Display' );
		await field( 'Font family' ).fill( 'Georgia' );
		await page
			.getByRole( 'option', { name: 'Georgia System', exact: true } )
			.click();
		await field( 'Font weight' ).selectOption( '700' );
		await set( 'Font size', '56' );
		await set( 'Letter spacing', '1.5' );
		await shot( 'preset-edit' );
		await btn( 'Style mobile' ).click();
		await set( 'Font size', '28' );
		await btn( 'Style desktop' ).click();
		await close();
		await fold( 'Global Styles' );
		await field( 'Style group' ).selectOption( 'border' );
		await btn( 'Add style' ).click();
		await set( 'Style name', 'Card border' );
		await field( 'Border style' ).selectOption( 'solid' );
		await set( 'Border width Top', '3' );
		await set( 'Border color', '#eb5b25' );
		await close();
		await save();
		await heading.click();
		await btn( 'Style' ).click();
		await btn( 'Global typography' ).click();
		for ( const n of [ 1, 2, 3, 4, 5, 6 ] )
			assert.equal( await btn( 'Use H' + n ).count(), 1 );
		await btn( 'Use H1' ).click();
		await check( heading, 'fontSize', '48px' );
		await btn( 'Global typography' ).click();
		await btn( 'Use H6' ).scrollIntoViewIfNeeded();
		await shot( 'preset-list' );
		await field( 'Search global typography' ).fill( 'Editorial' );
		await shot( 'preset-picker' );
		await btn( 'Use Editorial Display' ).click();
		await btn( 'Global border' ).click();
		await btn( 'Use Card border' ).click();
		await check( heading, 'borderTopWidth', '3px' );
		await check( heading, 'fontSize', '56px' );
		await shot( 'preset-linked' );
		await btn( 'Mobile' ).click();
		await check( heading, 'fontSize', '28px' );
		await btn( 'Desktop' ).click();
		await btn( 'Edit Typography' ).click();
		await set( 'Font size', '62' );
		await check( heading, 'fontSize', '62px' );
		assert.equal(
			await btn( 'Global typography' ).getAttribute( 'data-linked' ),
			'false'
		);
		await btn( 'Undo' ).click();
		await check( heading, 'fontSize', '56px' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await ready();
		await check( heading, 'fontSize', '56px' );
		const visitor = await browser.newPage();
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		const liveHeading = visitor.getByText( 'Creative studio', {
			exact: true,
		} );
		await check( liveHeading, 'fontFamily', 'Georgia' );
		await check( liveHeading, 'borderTopWidth', '3px' );
		await site();
		await fold( 'Global Typography' );
		await btn( 'Edit Editorial Display' ).click();
		await set( 'Style name', 'New Display' );
		await set( 'Font size', '64' );
		await close();
		await check( heading, 'fontSize', '64px' );
		await visitor.reload();
		await check( liveHeading, 'fontSize', '56px' );
		await save();
		await visitor.reload();
		await check( liveHeading, 'fontSize', '64px' );
		await btn( 'Edit New Display' ).click();
		page.once( 'dialog', ( dialog ) => dialog.accept() );
		await btn( 'Delete style' ).click();
		await save();
		await visitor.reload();
		await check( liveHeading, 'fontSize', '56px' );
		assert.deepEqual( errors, [] );
		console.log(
			'Theme H2, H1–H6 choices, custom responsive styles, border, unlink, undo, rename, preview, save and fallback passed.'
		);
	} catch ( error ) {
		await shot( 'preset-error' );
		console.error( errors );
		throw error;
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
					{ revision, values: original }
				);
				assert.ok( ok, 'Could not restore original site settings' );
			}
		} finally {
			await browser.close();
		}
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
