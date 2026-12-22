// Run with an isolated site and a published page with a paragraph.
const { chromium } = require( 'playwright' );
const env = process.env;
const assert = require( 'node:assert/strict' );
assert.equal( env.OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await chromium.launch( {
		executablePath: env.OXILAY_BROWSER,
	} );
	try {
		const page = await browser.newPage( {
			storageState: env.OXILAY_STORAGE_STATE,
			viewport: { width: 1920, height: 900 },
		} );
		const url = new URL( env.OXILAY_EDITOR_URL );
		const errors = [];
		const shot = async ( label ) => {
			if ( env.OXILAY_SHOTS )
				await page.screenshot( {
					path:
						env.OXILAY_SHOTS +
						'/wordpress-' +
						( env.OXILAY_ELEMENTOR || 'core' ) +
						'-' +
						label +
						'.png',
				} );
		};
		await page.route( '**/*', ( r ) =>
			r
				.request()
				.url()
				.startsWith( url.origin + '/' )
				? r.continue()
				: r.abort()
		);
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		page.setDefaultTimeout( 20000 );
		await page.goto(
			url.origin +
				'/wp-admin/post.php?post=' +
				url.searchParams.get( 'post' ) +
				'&action=edit'
		);
		const header = page.locator( '.editor-header' );
		await header.waitFor();
		const welcome = page.getByRole( 'dialog', {
			name: /Welcome to the editor/,
		} );
		// Wait for the editor store before locating header controls. The welcome
		// modal may mount after the initial toolbar render on a new account.
		await page.waitForFunction( () =>
			window.wp.data.select( 'core/editor' ).getCurrentPostId()
		);
		if ( await welcome.isVisible() ) await page.keyboard.press( 'Escape' );
		const action = page.locator( '#oxilay-edit-page' );
		// WordPress remembers the visibility of the settings sidebar.
		const settings = header.getByRole( 'button', {
			name: 'Settings',
			exact: true,
		} );
		await header
			.locator( 'button[aria-label="Settings"]' )
			.first()
			.waitFor();
		if ( await welcome.isVisible() ) await page.keyboard.press( 'Escape' );
		await settings.waitFor();
		if ( ( await settings.getAttribute( 'aria-expanded' ) ) === 'false' )
			await settings.click();
		await action.waitFor();
		assert.equal(
			await page.locator( '.editor-header #oxilay-edit-page' ).count(),
			0
		);
		assert.equal(
			await page
				.locator( '.components-panel__row #oxilay-edit-page' )
				.count(),
			1
		);
		if ( env.OXILAY_ELEMENTOR === 'on' )
			await header.getByText( 'Edit with Elementor' ).first().waitFor();
		await action.scrollIntoViewIfNeeded();
		await shot( 'desktop' );
		await page.evaluate( () =>
			window.wp.data
				.dispatch( 'core/editor' )
				.editPost( { title: 'Temporary QA edit' } )
		);
		await action.click();
		await page
			.getByText( 'Save your WordPress changes before opening Oxilay.', {
				exact: false,
			} )
			.first()
			.waitFor();
		assert.ok( page.url().includes( 'post.php' ) );
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).undo()
		);
		await page.waitForFunction(
			() => ! window.wp.data.select( 'core/editor' ).isEditedPostDirty()
		);
		// WordPress retains a copy of the spoken announcement in its live region.
		await page.waitForFunction(
			() =>
				! window.wp.data
					.select( 'core/notices' )
					.getNotices()
					.some( ( notice ) => notice.id === 'oxilay-unsaved' )
		);
		for ( const width of [ 1366, 1024, 390 ] ) {
			await page.setViewportSize( { width, height: 850 } );
			const menu = header.getByRole( 'button', {
				name: 'Options',
				exact: true,
			} );
			await menu.click();
			// WordPress 7.2 groups plugin actions under Panels.
			const panels = page.getByRole( 'menuitem', {
				name: 'Panels',
				exact: true,
			} );
			const options = page.getByRole( 'menu' ).last();
			await options.waitFor();
			const nested = await panels.isVisible();
			if ( nested ) await panels.click();
			const entry = page.getByRole( 'menuitem', {
				name: 'Edit with Oxilay',
				exact: true,
			} );
			await entry.waitFor();
			await entry.scrollIntoViewIfNeeded();
			if ( width === 390 ) {
				await shot( 'phone' );
				await entry.click();
			} else {
				if ( nested ) await page.keyboard.press( 'Escape' );
				await page.keyboard.press( 'Escape' );
			}
		}
		await page.locator( '#oxilay-editor[data-engine]' ).waitFor();
		assert.equal(
			new URL( page.url() ).searchParams.get( 'post' ),
			url.searchParams.get( 'post' )
		);
		assert.deepEqual( errors, [] );
		console.log(
			'PASS WordPress editor, sidebar, dirty guard, menu and mobile navigation.'
		);
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
