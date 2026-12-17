// Use a disposable, empty published page. This test saves the resulting layout.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_EDITOR_URL,
	OXILAY_STORAGE_STATE,
	OXILAY_BROWSER,
	OXILAY_ENGINE,
} = process.env;

async function run() {
	assert.ok(
		OXILAY_EDITOR_URL && OXILAY_STORAGE_STATE,
		'Provide an editor URL and login storage state.'
	);
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const page = await browser.newPage( {
			storageState: OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 768 },
		} );
		const errors = [];
		page.on( 'pageerror', ( error ) => errors.push( error.message ) );
		if ( OXILAY_ENGINE === 'js' )
			await page.route( '**/*.wasm*', ( route ) => route.abort() );
		const button = ( name ) =>
			page.getByRole( 'button', { name, exact: true } );
		const widget = ( type ) => page.locator( '[data-add="' + type + '"]' );
		const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
		const root = frame.locator( '#oxilay-root' );
		const containers = root.locator(
			':scope > [data-widget=container][data-oxilay-key]'
		);
		const first = containers.first();
		const second = containers.nth( 1 );
		const insert = ':scope > .oxilay-insert button';

		// Drag across the real iframe boundary. Locator.dragTo requires a shared frame.
		async function drag( source, target, edge = 'inside' ) {
			await source.hover();
			const rect = await target.boundingBox();
			assert.ok(
				rect && rect.height > 0 && rect.width > 0,
				'Drop target must occupy space'
			);
			const x = rect.x + rect.width / 2;
			const y =
				rect.y +
				( edge === 'after' ? rect.height - 3 : rect.height / 2 );
			await page.mouse.down();
			await page.mouse.move( x, y, { steps: 16 } );
			await page.mouse.move( x + 1, y );
			if ( edge !== 'end' )
				await target
					.locator( 'xpath=self::*[@data-drop="' + edge + '"]' )
					.waitFor( { timeout: 4000 } );
			await page.mouse.up();
		}
		await page.goto( OXILAY_EDITOR_URL );
		await frame
			.getByRole( 'button', { name: 'Choose an element' } )
			.waitFor();
		await page
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
		const [ live ] = await Promise.all( [
			page.context().waitForEvent( 'page' ),
			button( 'Live Preview' ).click(),
		] );
		await page.bringToFront();
		const liveHeading = live.locator(
			'#oxilay-root > [data-widget=container] > [data-widget=heading][data-oxilay-key]'
		);
		const liveNested = live.locator(
			'#oxilay-root > [data-widget=container] > [data-widget=container] > [data-widget=heading][data-oxilay-key]'
		);
		await drag(
			widget( 'container' ),
			frame.locator( '.oxilay-dropzone' ),
			'end'
		);
		await first.locator( insert ).waitFor();
		if ( OXILAY_ENGINE === 'js' ) await button( 'Mobile' ).click();
		await drag( widget( 'heading' ), first );
		const heading = first.locator(
			':scope > [data-widget=heading][data-oxilay-key]'
		);
		await heading.waitFor();
		assert.equal( await first.locator( insert ).count(), 0 );
		await liveHeading.waitFor( { timeout: 6000 } );
		await button( 'Undo' ).click();
		await first.locator( insert ).waitFor();
		await button( 'Redo' ).click();
		await heading.waitFor();
		await button( 'Undo' ).click();
		await first.locator( insert ).click();
		await drag( widget( 'container' ), first, 'after' );
		await second.locator( insert ).waitFor();
		await drag( widget( 'container' ), second );
		const nested = second.locator(
			':scope > [data-widget=container][data-oxilay-key]'
		);
		await nested.locator( insert ).waitFor();
		await first.locator( insert ).click();
		await widget( 'heading' ).click();
		await heading.waitFor();
		await drag( heading, nested );
		await first.locator( insert ).waitFor();
		await nested.locator( '[data-widget=heading]' ).waitFor();
		await liveNested.waitFor( { timeout: 6000 } );
		await button( 'Undo' ).click();
		await liveHeading.waitFor( { timeout: 6000 } );
		await heading.waitFor();
		await nested.locator( insert ).waitFor();
		await button( 'Redo' ).click();
		await first.locator( insert ).waitFor();
		await liveNested.waitFor( { timeout: 6000 } );
		assert.equal(
			await live.locator( '.oxilay-insert,.oxilay-selected' ).count(),
			0
		);
		await live.close();
		await button( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await first.locator( insert ).waitFor();
		await nested.locator( '[data-widget=heading]' ).waitFor();
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await button( 'Canvas Preview' ).click();
		assert.equal( await root.locator( '.oxilay-insert' ).count(), 0 );
		assert.deepEqual( errors, [] );
		console.log(
			'Empty container, nested drop, insertion marker, plus, move, undo/redo, save and reopen passed.'
		);
	} finally {
		await browser.close();
	}
}
run().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
