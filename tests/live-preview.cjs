// Run only on an empty published test page. No publish or save requests.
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
	const ctx = await browser.newContext( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
	} );
	ctx.setDefaultTimeout( 8500 );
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
	const field = ( name ) => page.getByLabel( name, { exact: true } );
	const set = async ( name, v ) => {
		await field( name ).fill( v );
		await field( name ).press( 'Tab' );
	};
	const shot = ( tab, name ) =>
		OXILAY_SHOTS &&
		tab.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const brand = field( 'Oxilay menu' );
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const eye = btn( 'Live Preview' );
	const open = async () => {
		const [ preview ] = await Promise.all( [
			ctx.waitForEvent( 'page' ),
			eye.click(),
		] );
		await preview.locator( '#oxilay-root' ).waitFor();
		assert.ok(
			new URL( preview.url() ).searchParams.has( 'oxilay_canvas' )
		);
		return preview;
	};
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
		await brand.click();
		await btn( 'User Preferences' ).waitFor();
		await shot( page, 'brand-menu' );
		await brand.press( 'ArrowDown' );
		assert.equal(
			await page.evaluate( () => document.activeElement.innerText ),
			'Site Settings'
		);
		await page.keyboard.press( 'Escape' );
		await btn( 'User Preferences' ).waitFor( { state: 'hidden' } );
		await btn( 'Heading' ).click();
		await set( 'Text', 'Studio Oxilay' );
		await frame.getByText( 'Studio Oxilay', { exact: true } ).waitFor();
		const preview = await open();
		const root = preview.locator( '#oxilay-root' );
		await root.getByText( 'Studio Oxilay', { exact: true } ).waitFor();
		await preview.evaluate( () => ( window.originalDocument = document ) );
		await page.bringToFront();
		await eye.click();
		await preview.waitForFunction( () => document.hasFocus() );
		await eye.click();
		assert.equal( ctx.pages().length, 2 );
		await set( 'Text', 'Design for tomorrow' );
		await root
			.getByText( 'Design for tomorrow', { exact: true } )
			.waitFor();
		await btn( 'Style' ).click();
		assert.ok(
			( await btn( 'Global colors · Color' ).boundingBox() ).x >
				( await field( 'Color' ).boundingBox() ).x
		);
		await set( 'Color', '#da5011' );
		const color = async ( value ) =>
			preview.waitForFunction( ( v ) => {
				const title = document.querySelector(
					'#oxilay-root [data-part=title]'
				);
				return title && getComputedStyle( title ).color === v;
			}, value );
		await color( 'rgb(218, 80, 17)' );
		await shot( page, 'live-editor' );
		await btn( 'Global colors · Color' ).click();
		await btn( 'Global Primary · Color' ).click();
		await brand.click();
		await btn( 'Site Settings' ).click();
		const primary = page.getByRole( 'textbox', {
			name: 'Primary',
			exact: true,
		} );
		const original = await primary.inputValue();
		const value = original === '#137053' ? '#135037' : '#137053';
		const rgb = ( hex ) =>
			'rgb(' +
			hex
				.slice( 1 )
				.match( /../g )
				.map( ( s ) => parseInt( s, 16 ) )
				.join( ', ' ) +
			')';
		await primary.fill( value );
		await primary.press( 'Tab' );
		await color( rgb( value ) );
		await btn( 'Discard' ).click();
		await color( rgb( original ) );
		await btn( 'Add elements' ).click();
		await btn( 'Button' ).click();
		await set( 'Text', 'Discover our work' );
		await root.getByText( 'Discover our work', { exact: true } ).waitFor();
		await btn( 'Structure' ).click();
		await btn( 'Move up' ).click();
		const first = ( type ) =>
			root
				.locator( ':scope > [data-widget="' + type + '"]:first-child' )
				.waitFor();
		await first( 'button' );
		await btn( 'Undo' ).click();
		await first( 'heading' );
		await btn( 'Undo' ).click();
		await root
			.getByText( 'Discover our work', { exact: true } )
			.waitFor( { state: 'detached' } );
		await btn( 'Undo' ).click();
		await root
			.locator( '[data-widget=button]' )
			.waitFor( { state: 'detached' } );
		await btn( 'Redo' ).click();
		await btn( 'Redo' ).click();
		await root.getByText( 'Discover our work', { exact: true } ).waitFor();
		await btn( 'Page Settings' ).click();
		await set( 'Page title', 'Oxilay · Studio' );
		await preview.waitForFunction( () =>
			document.title.includes( 'Oxilay · Studio' )
		);
		await field( 'Page layout' ).selectOption( 'canvas' );
		await preview.locator( 'header' ).waitFor( { state: 'detached' } );
		await frame.locator( 'header' ).waitFor( { state: 'detached' } );
		await color( rgb( original ) );
		assert.equal(
			await preview
				.locator(
					'.oxilay-insert,.oxilay-selected,.oxilay-node-tools,body.editing'
				)
				.count(),
			0
		);
		assert.ok(
			await preview.evaluate( () => window.originalDocument === document )
		);
		await shot( preview, 'live-tab' );
		// Make sure the same dropdown is reachable when the toolbar wraps.
		await page.setViewportSize( { width: 390, height: 820 } );
		await brand.click();
		await btn( 'User Preferences' ).click();
		await btn( 'Auto' ).waitFor();
		await page.setViewportSize( { width: 1440, height: 860 } );
		await eye.click();
		assert.equal( ctx.pages().length, 2 );
		await preview.close();
		const reopened = await open();
		await reopened
			.getByText( 'Discover our work', { exact: true } )
			.waitFor();
		assert.equal( ctx.pages().length, 2 );
		const visitor = await browser.newPage();
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		assert.equal(
			await visitor
				.getByText( 'Design for tomorrow', { exact: true } )
				.count(),
			0
		);
		assert.deepEqual( errors, [] );
		console.log(
			'Menu, right-aligned globe, preview reuse, live content, style, order, undo/redo, page settings, reopen and draft isolation passed.'
		);
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
