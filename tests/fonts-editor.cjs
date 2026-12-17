// Use an isolated test site. This publishes a heading and restores the original site settings.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const { OXILAY_EDITOR_URL, OXILAY_STORAGE_STATE, OXILAY_BROWSER } = process.env;
assert.equal( process.env.OXILAY_DESIGN_TEST, '1' );

( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	const page = await browser.newPage( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 900 },
	} );
	const admin = new URL( OXILAY_EDITOR_URL );
	admin.search = '?page=oxilay-site-settings';
	const button = ( name ) =>
		page.getByRole( 'button', { name, exact: true } );
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const title = frame.locator( '#oxilay-root [data-part=title]' ).first();
	const externalFonts = [];
	const errors = [];
	const checkPage = async ( tab ) => {
		tab.setDefaultTimeout( 15000 );
		tab.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await tab.route( '**/*', ( route ) => {
			const url = new URL( route.request().url() );
			if ( url.origin === admin.origin ) {
				return route.continue();
			}
			if ( /fonts\.(googleapis|gstatic)\.com/.test( url.hostname ) ) {
				externalFonts.push( url.href );
			}
			return route.abort();
		} );
	};
	async function checkFont( el, family ) {
		await el.waitFor();
		for ( let i = 0; i < 50; i++ ) {
			const ready = await el.evaluate( async ( node, face ) => {
				const styles = getComputedStyle( node );
				if ( styles.fontFamily !== face ) return false;
				const fonts = await node.ownerDocument.fonts.load(
					styles.fontWeight + ' 20px ' + face,
					'Oxilay'
				);
				return (
					fonts.length > 0 &&
					fonts.every( ( f ) => f.status === 'loaded' )
				);
			}, family );
			if ( ready ) return;
			await page.waitForTimeout( 100 );
		}
		assert.fail( 'Font did not load: ' + family );
	}
	let previous, revision;
	try {
		await checkPage( page );
		await page.goto( OXILAY_EDITOR_URL );
		await frame.locator( '#oxilay-root' ).waitFor( { state: 'attached' } );
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		previous = await page.evaluate( () => oxilayConfig.design.values );
		const visitorUrl = await page.evaluate( () => oxilayConfig.canvas );
		await page.goto( admin.href );
		await page.locator( '#ox-design [data-tab=font]' ).click();
		const primary = page.locator( '#ox-fields input[aria-label=Primary]' );
		await primary.fill( 'Plus Jakarta Sans' );
		await page
			.getByRole( 'option', {
				name: 'Plus Jakarta Sans Local',
				exact: true,
			} )
			.click();
		await checkFont(
			page.locator( '.ox-font-sample' ).first(),
			'Oxilay-plus-jakarta-sans'
		);
		const saving = page.waitForResponse(
			( r ) =>
				r.url().includes( 'site-settings' ) &&
				r.request().method() === 'POST'
		);
		await page.locator( '#ox-design [data-save]' ).click();
		const response = await saving;
		assert.ok( response.ok() );
		revision = ( await response.json() ).revision;
		await page.goto( OXILAY_EDITOR_URL );
		await button( 'Heading' ).click();
		await button( 'Style' ).click();
		await button( 'Edit Typography' ).click();
		const family = page.getByLabel( 'Font family', { exact: true } );
		await family.click();
		await page
			.getByRole( 'option', { name: 'ABeeZee Google', exact: true } )
			.waitFor();
		await family.fill( 'playfair' );
		await page
			.getByRole( 'option', {
				name: 'Playfair Display Local',
				exact: true,
			} )
			.click();
		await checkFont( title, 'Oxilay-playfair-display' );
		await button( 'Global fonts · Font family' ).click();
		await button( 'Global Primary · Font family' ).click();
		await checkFont( title, 'Oxilay-plus-jakarta-sans' );
		await button( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await checkFont( title, 'Oxilay-plus-jakarta-sans' );
		const visitor = await browser.newPage();
		await checkPage( visitor );
		const files = [];
		visitor.on( 'request', ( r ) => {
			if (
				r.url().includes( '/google-fonts/' ) &&
				r.resourceType() === 'font'
			) {
				files.push( r.url() );
			}
		} );
		await visitor.goto( visitorUrl );
		await checkFont(
			visitor.locator( '[data-part=title]' ).first(),
			'Oxilay-plus-jakarta-sans'
		);
		assert.ok(
			files.length > 0 &&
				files.every( ( url ) => url.includes( '/plus-jakarta-sans/' ) )
		);
		assert.deepEqual( externalFonts, [] );
		assert.deepEqual( errors, [] );
		console.log(
			'Local Google Fonts passed in admin, widget, global, reload and public view.',
			files.length,
			'public font request(s).'
		);
	} finally {
		try {
			if ( revision ) {
				const restored = await page.evaluate(
					async ( body ) => {
						const cfg =
							window.oxilayConfig || window.oxilayAdminDesign;
						const result = await fetch(
							cfg.designEndpoint || cfg.endpoint,
							{
								method: 'POST',
								headers: {
									'Content-Type': 'application/json',
									'X-WP-Nonce': cfg.nonce,
								},
								body: JSON.stringify( body ),
							}
						);
						return result.ok;
					},
					{ values: previous, revision }
				);
				assert.ok( restored, 'Could not restore test settings.' );
			}
		} finally {
			await browser.close();
		}
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
