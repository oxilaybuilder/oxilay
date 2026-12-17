// Use a disposable site with an administrator and at least one editable Oxilay page.
// This test creates two drafts. It never publishes a document.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_DESIGN_TEST,
	OXILAY_BROWSER,
	OXILAY_STORAGE_STATE,
	OXILAY_EDITOR_URL,
	OXILAY_SHOTS,
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
const base = new URL( OXILAY_EDITOR_URL );
assert.ok( [ 'localhost', '127.0.0.1' ].includes( base.hostname ) );
base.search = '?page=oxilay';
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const page = await browser.newPage( {
			storageState: OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 800 },
		} );
		page.setDefaultTimeout( 60000 );
		await page.route( '**/*', ( r ) =>
			r
				.request()
				.url()
				.startsWith( base.origin + '/' )
				? r.continue()
				: r.abort()
		);
		const errors = [];
		page.on( 'pageerror', ( error ) => errors.push( error.message ) );
		const ui = page.locator( '#oxilay-admin' );
		const go = async ( suffix = '' ) => {
			await page.goto( base.href + suffix );
			await ui.waitFor();
			assert.equal(
				await ui.evaluate( ( n ) => n.scrollWidth <= n.clientWidth ),
				true
			);
		};
		const snap = async ( name ) => {
			if ( OXILAY_SHOTS ) {
				await page.screenshot( {
					path: OXILAY_SHOTS + '/' + name + '.png',
					fullPage: true,
				} );
			}
		};
		await go();
		assert.equal(
			await page.locator( '#toplevel_page_oxilay .wp-submenu a' ).count(),
			6
		);
		assert.ok(
			await page
				.locator( '#toplevel_page_oxilay img' )
				.evaluate( ( e ) => e.width <= 22 )
		);
		assert.ok( ( await ui.locator( '.ox-title' ).count() ) <= 5 );
		assert.equal( await ui.locator( '.ox-nav a' ).count(), 6 );
		assert.equal(
			await ui
				.locator( '.ox-nav a[href*="page=oxilay-mcp"]' )
				.innerText(),
			'AI & MCP'
		);
		assert.equal( await ui.locator( '.ox-jump a' ).count(), 3 );
		assert.equal( await ui.locator( '.ox-palette span' ).count(), 4 );
		assert.equal( await ui.locator( '[data-create]' ).count(), 0 );
		const heading = await ui.locator( 'h1' ).innerText();
		const filters = await ui.locator( '.ox-tabs a' ).allTextContents();
		assert.equal( filters.length, 3 );
		for ( const index of [ 1, 2, 0 ] ) {
			await ui.locator( '.ox-tabs a' ).nth( index ).click();
			await ui.locator( '.ox-tabs a[aria-current="page"]' ).waitFor();
			assert.equal( await ui.locator( 'h1' ).innerText(), heading );
			assert.equal(
				await ui.locator( '.ox-entry' ).count(),
				Number( filters[ index ].split( ' ' ).pop() )
			);
		}
		await snap( 'dashboard' );
		for ( const width of [ 820, 390 ] ) {
			await page.setViewportSize( { width, height: 840 } );
			assert.ok(
				await ui.evaluate( ( n ) => n.scrollWidth <= n.clientWidth )
			);
			await snap( 'dashboard-' + width );
		}
		await page.setViewportSize( { width: 1366, height: 800 } );
		console.log( 'Dashboard, menu and responsive layout passed.' );
		await go( '-tools' );
		await ui.locator( '[data-run]' ).click();
		await ui.locator( '[data-run]:enabled' ).waitFor();
		assert.equal( await ui.locator( 'output.ox-live' ).count(), 4 );
		await snap( 'diagnostics' );
		await go( '-site-settings' );
		await snap( 'site-settings' );
		assert.equal( await ui.locator( '[data-create]' ).count(), 0 );
		await ui.getByLabel( 'Primary light', { exact: true } ).waitFor();
		await ui.locator( '[data-tab=font]' ).click();
		const names = ui.locator( '#ox-fields [aria-label="Variable name"]' );
		const before = await names.count();
		await ui.getByText( '+ Add font', { exact: true } ).click();
		assert.equal( await names.count(), before + 1 );
		await ui.locator( '[data-discard]' ).click();
		await ui.locator( 'dialog[open] [value=yes]' ).click();
		// Native dialogs dispatch close after the click has finished.
		await ui.locator( '[data-save]:disabled' ).waitFor( { timeout: 5000 } );
		assert.equal( await names.count(), before );
		await go( '-theme-builder' );
		assert.equal( await ui.locator( '.ox-branches details' ).count(), 4 );
		await ui.locator( '[data-fold]' ).click();
		assert.equal(
			await ui.locator( '.ox-branches details[open]' ).count(),
			0
		);
		await ui.locator( '[data-fold]' ).click();
		await ui.locator( '[data-create=footer]' ).click();
		assert.equal(
			await ui.locator( '#ox-create select' ).inputValue(),
			'footer'
		);
		await ui.locator( '[data-close]' ).click();
		await snap( 'theme-builder' );
		console.log(
			'Diagnostics, direct Site Settings, discard and tree passed.'
		);
		await go( '&view=pages' );
		await ui.locator( 'a[href*="panel=versions"]' ).first().click();
		await page.locator( '#oxilay-editor [data-panel="History"]' ).waitFor();
		console.log( 'Version history passed.' );
		const unique = 'Oxilay QA ' + Date.now();
		for ( const suffix of [ '', '-theme-builder&filter=404' ] ) {
			await go( suffix || '&view=pages' );
			await ui.locator( '[data-create]' ).first().click();
			const form = ui.locator( '#ox-create' );
			if ( suffix ) {
				assert.equal(
					await form.locator( 'select' ).inputValue(),
					'404'
				);
			}
			await form.locator( 'input[name=title]' ).fill( unique );
			await form.locator( 'button[type=submit]' ).click();
			await page
				.locator( '#oxilay-editor [data-panel="Elements"]' )
				.waitFor();
			await go( suffix || '&view=pages&filter=draft' );
			assert.equal(
				await ui.locator( '.ox-title' ).first().textContent(),
				unique
			);
			await ui.locator( '[name=ox_search]' ).fill( unique );
			await ui.locator( '.ox-search button' ).click();
			await page.waitForURL( /ox_search=/ );
			assert.deepEqual(
				await ui.locator( '.ox-title' ).allTextContents(),
				[ unique ]
			);
		}
		console.log( 'Draft creation, 404 placement and search passed.' );
		assert.deepEqual( errors, [] );
	} finally {
		await browser.close();
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
