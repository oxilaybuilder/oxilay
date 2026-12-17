// Publishes test widgets. Run only against a disposable page on an isolated site.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const env = process.env;
assert.equal( env.OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await chromium.launch( {
		executablePath: env.OXILAY_BROWSER,
	} );
	const page = await browser.newPage( {
		storageState: env.OXILAY_STORAGE_STATE,
		viewport: { width: 1366, height: 880 },
		colorScheme: 'light',
	} );
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const errors = [];
	const watch = ( view ) =>
		view.on( 'pageerror', ( e ) => errors.push( e.message ) );
	watch( page );
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const field = ( name ) => page.getByLabel( name, { exact: true } );
	const set = async ( name, value ) => {
		await field( name ).fill( value );
		await field( name ).press( 'Tab' );
	};
	const shot = async ( name ) => {
		if ( env.OXILAY_SHOTS )
			await page.screenshot( {
				path: env.OXILAY_SHOTS + '/mode-' + name + '.png',
			} );
	};
	const add = async ( type ) => {
		const item = page.locator( '[data-add="' + type + '"]' );
		if ( ! ( await item.count() ) )
			await btn( 'Show all elements' ).click();
		await item.click();
		await field( 'Appearance' ).waitFor();
	};
	const style = async ( part ) => {
		await btn( 'Style' ).click();
		await field( 'Style part' ).selectOption( part );
	};
	const toggle = frame.locator( '[data-oxilay-toggle]' ).first();
	const group = frame.locator( '[data-part=group]' ).first();
	try {
		page.setDefaultTimeout( 12000 );
		const origin = new URL( env.OXILAY_EDITOR_URL ).origin;
		await page.route( '**/*', ( r ) =>
			r
				.request()
				.url()
				.startsWith( origin + '/' ) &&
			! (
				env.OXILAY_ENGINE === 'js' &&
				r.request().url().includes( '.wasm' )
			)
				? r.continue()
				: r.abort()
		);
		await page.goto( env.OXILAY_EDITOR_URL );
		await page
			.locator(
				'#oxilay-editor[data-engine="' + env.OXILAY_ENGINE + '"]'
			)
			.waitFor();
		await frame.locator( '#oxilay-root' ).waitFor( { state: 'attached' } );
		await add( 'mode-toggle' );
		await toggle.waitFor();
		await shot( 'toggle' );
		await field( 'Appearance' ).selectOption( 'Plain switch' );
		await frame.locator( '[data-oxilay-toggle=plain]' ).waitFor();
		assert.equal( await toggle.locator( '[data-mode]' ).count(), 0 );
		await field( 'Appearance' ).selectOption( 'Single icon' );
		await field( 'Show label' ).uncheck();
		await frame
			.locator(
				'[data-oxilay-toggle=single]:not(:has([data-part=label]))'
			)
			.waitFor();
		await btn( 'Preview dark' ).click();
		await toggle.locator( '[data-mode=dark]' ).waitFor();
		assert.equal(
			await toggle.locator( '[data-mode]:visible' ).count(),
			1
		);
		await btn( 'Style' ).click();
		assert.equal(
			await field( 'Style part' )
				.locator( '[value=track],[value=label]' )
				.count(),
			0
		);
		await btn( 'Content' ).click();
		await field( 'Appearance' ).selectOption( 'Icon switch' );
		await field( 'Show label' ).check();
		await set( 'Label', 'Night theme' );
		await field( 'Label position' ).selectOption( 'Before' );
		await toggle.locator( '[data-part=label]:first-child' ).waitFor();
		await btn( 'Edit Mode icons' ).click();
		await shot( 'icons' );
		const path = toggle.locator( '[data-mode=dark] path' );
		const moon = await path.getAttribute( 'd' );
		await btn( 'Choose dark icon' ).click();
		await field( 'Search icons' ).fill( 'star' );
		await btn( 'Solid star' ).click();
		await toggle
			.locator( '[data-mode=dark] path:not([d="' + moon + '"])' )
			.waitFor( { state: 'attached' } );
		const star = await path.getAttribute( 'd' );
		assert.notEqual( star, moon );
		await page.keyboard.press( 'Escape' );
		await style( 'track' );
		await set( 'Track width', '76' );
		await set( 'Track height', '38' );
		await btn( 'Active' ).click();
		await set( 'Color', '#dedede' );
		await field( 'Style part' ).selectOption( 'thumb' );
		await btn( 'Edit Background' ).waitFor();
		await btn( 'Add elements' ).click();
		await add( 'color-mode' );
		await group.waitFor();
		await group
			.locator( '[aria-pressed=true]' )
			.evaluate( ( n ) =>
				Promise.all( n.getAnimations().map( ( a ) => a.finished ) )
			);
		await shot( 'group' );
		await field( 'Appearance' ).selectOption( 'Text only' );
		await group
			.locator( '[data-part=icon]' )
			.first()
			.waitFor( { state: 'detached' } );
		await field( 'Appearance' ).selectOption( 'Icons only' );
		await field( 'Include site default' ).uncheck();
		await group
			.locator( '[data-oxilay-choice=default]' )
			.waitFor( { state: 'detached' } );
		await set( 'Dark label', 'Night' );
		await group.getByRole( 'button', { name: 'Night' } ).waitFor();
		await style( 'icon' );
		await set( 'Icon size', '19' );
		await btn( 'Active' ).click();
		await set( 'Color', '#fec041' );
		await field( 'Style part' ).selectOption( 'group' );
		await set( 'Horizontal gap', '6' );
		await shot( 'group-style' );
		await btn( 'Add elements' ).click();
		await add( 'color-mode' );
		await frame.locator( '[data-part=group]' ).nth( 1 ).waitFor();
		await btn( 'Preview site default' ).click();
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await frame.getByRole( 'switch', { name: 'Night theme' } ).waitFor();
		await shot( 'saved' );
		const visitor = await browser.newPage( {
			viewport: { width: 390, height: 844 },
			colorScheme: 'light',
		} );
		watch( visitor );
		visitor.setDefaultTimeout( 8000 );
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		const sw = visitor.getByRole( 'switch', { name: 'Night theme' } );
		const choices = visitor.locator( '[data-part=group]' );
		assert.equal( await choices.count(), 2 );
		const dark = choices.first().getByRole( 'button', { name: 'Night' } );
		const track = sw.locator( '[data-part=track]' );
		assert.equal(
			await track.locator( '[data-mode=dark] path' ).getAttribute( 'd' ),
			star
		);
		assert.equal(
			await track.evaluate( ( n ) => getComputedStyle( n ).width ),
			'76px'
		);
		assert.equal(
			await choices
				.first()
				.evaluate( ( n ) => getComputedStyle( n ).columnGap ),
			'6px'
		);
		await sw.press( 'Space' );
		await visitor
			.locator( '[data-oxilay-toggle][aria-checked=true]' )
			.waitFor();
		assert.equal( await dark.getAttribute( 'aria-pressed' ), 'true' );
		assert.equal(
			await choices.nth( 1 ).locator( '[aria-pressed=true]' ).innerText(),
			'Dark'
		);
		const icon = dark.locator( '[data-part=icon]' );
		await icon.evaluate( ( n ) =>
			Promise.all( n.getAnimations().map( ( a ) => a.finished ) )
		);
		assert.equal(
			await icon.evaluate( ( n ) => getComputedStyle( n ).fontSize ),
			'19px'
		);
		assert.equal(
			await icon.evaluate( ( n ) => getComputedStyle( n ).color ),
			'rgb(254, 192, 65)'
		);
		await visitor.reload();
		await visitor
			.locator( '[data-oxilay-toggle][aria-checked=true]' )
			.waitFor();
		await choices
			.nth( 1 )
			.getByRole( 'button', { name: 'Site default' } )
			.press( 'Enter' );
		await visitor
			.locator( '[data-oxilay-toggle][aria-checked=false]' )
			.waitFor();
		assert.equal( await dark.getAttribute( 'aria-pressed' ), 'false' );
		assert.equal(
			await choices.first().locator( '[aria-pressed=true]' ).count(),
			1
		);
		assert.equal(
			await visitor.evaluate(
				() => document.body.scrollWidth <= innerWidth
			),
			true
		);
		assert.deepEqual( errors, [] );
		console.log(
			'PASS both color widgets, layouts, preview, styles, keyboard, persistence, sync and mobile.'
		);
	} catch ( e ) {
		await shot( 'error' );
		console.error( errors );
		throw e;
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
