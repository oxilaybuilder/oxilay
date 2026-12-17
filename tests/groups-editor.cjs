// Use an empty published page on an isolated test site. This test publishes the result.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_DESIGN_TEST,
	OXILAY_BROWSER,
	OXILAY_STORAGE_STATE,
	OXILAY_EDITOR_URL,
	OXILAY_ENGINE,
	OXILAY_SHOTS,
	OXILAY_MEDIA_ID,
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	const page = await browser.newPage( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
	} );
	page.setDefaultTimeout( 7500 );
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const field = ( name ) => page.getByLabel( name, { exact: true } );
	const set = async ( name, v ) => {
		await field( name ).fill( v );
		await field( name ).press( 'Tab' );
	};
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		page.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const origin = new URL( OXILAY_EDITOR_URL ).origin;
	let release,
		hold = new Promise( ( resolve ) => {
			release = resolve;
		} );
	await page.route( '**/*', async ( r ) => {
		const url = r.request().url();
		if (
			! url.startsWith( origin + '/' ) ||
			( OXILAY_ENGINE === 'js' && url.includes( '.wasm' ) )
		)
			return r.abort();
		if ( url.includes( 'oxilay_canvas=' ) ) await hold;
		await r.continue();
	} );
	const ready = () =>
		page
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
	const grid = frame.locator( '#oxilay-root > [data-widget=container]' );
	const title = grid.locator( '[data-part=title]' );
	async function style( locator, property, expected ) {
		for ( let i = 0; i < 45; i++ ) {
			const result = await locator.evaluate(
				( e, k ) => getComputedStyle( e ).getPropertyValue( k ),
				property
			);
			if ( result === expected ) return;
			await page.waitForTimeout( 70 );
		}
		assert.equal(
			await locator.evaluate(
				( e, k ) => getComputedStyle( e ).getPropertyValue( k ),
				property
			),
			expected,
			property
		);
	}
	try {
		await page.goto( OXILAY_EDITOR_URL, { waitUntil: 'domcontentloaded' } );
		const loader = page.locator( '.oxilay-loader' );
		await loader.waitFor();
		const spinner = loader.locator( 'img' );
		assert.match(
			await spinner.getAttribute( 'src' ),
			/\/assets\/oxilay-spinner-wave\.svg\?ver=/
		);
		await spinner.evaluate( ( img ) => img.decode() );
		const rect = await spinner.boundingBox();
		assert.deepEqual( rect, {
			x: ( 1440 - 64 ) / 2,
			y: ( 860 - 64 ) / 2,
			width: 64,
			height: 64,
		} );
		assert.ok(
			await loader.evaluate(
				( e ) =>
					e.clientWidth === innerWidth &&
					e.clientHeight === innerHeight
			)
		);
		const editor = page.locator( '#oxilay-editor' );
		const initialTheme = await editor.getAttribute( 'data-theme' );
		for ( const theme of [ 'light', 'dark' ] ) {
			await editor.evaluate( ( el, t ) => {
				el.dataset.theme = t;
			}, theme );
			await shot( 'spinner-' + theme );
		}
		await editor.evaluate( ( el, t ) => {
			el.dataset.theme = t;
		}, initialTheme );
		const firstFrame = await spinner.screenshot();
		await page.waitForTimeout( 300 );
		assert.notDeepEqual(
			await spinner.screenshot(),
			firstFrame,
			'Brand wave should animate'
		);
		release();
		await ready();
		assert.equal( await loader.count(), 0 );
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		await btn( 'Container' ).click();
		await page.locator( '[data-control-group=flex-container]' ).waitFor();
		await field( 'Container layout' ).selectOption( 'grid' );
		await btn( 'Edit Grid Container' ).click();
		await field( 'Columns sizing' ).selectOption( 'custom' );
		await set( 'Custom Columns', '1fr 2fr' );
		await style( grid, 'display', 'grid' );
		await field( 'Columns sizing' ).selectOption( 'equal' );
		await set( 'Columns', '2' );
		await set( 'Rows', '1' );
		await set( 'Column gap', '24' );
		await style( grid, 'display', 'grid' );
		await style( grid, 'column-gap', '24px' );
		await btn( 'Mobile' ).click();
		await btn( 'Edit Grid Container' ).click();
		assert.equal( await field( 'Columns' ).inputValue(), '2' );
		await set( 'Columns', '1' );
		await btn( 'Desktop' ).click();
		await btn( 'Add elements' ).click();
		await btn( 'Heading' ).click();
		await set( 'Text', 'Oxilay Studio' );
		await btn( 'Style' ).click();
		await btn( 'Edit Text Stroke' ).click();
		await set( 'Stroke width', '1.5' );
		await set( 'Stroke color', '#ea5b25' );
		await style( title, '-webkit-text-stroke-width', '1.5px' );
		await style( title, '-webkit-text-stroke-color', 'rgb(234, 91, 37)' );
		await shot( 'text-stroke' );
		await btn( 'Advanced' ).click();
		await btn( 'Edit Flex Item' ).click();
		await set( 'Flex grow', '2' );
		await set( 'Order', '0' );
		await btn( 'Add elements' ).click();
		await btn( 'Show all elements' ).click();
		await btn( 'Image' ).click();
		if ( OXILAY_MEDIA_ID ) {
			await btn( 'Choose image' ).click();
			await page
				.locator( '.media-modal' )
				.getByText( 'Media Library', { exact: true } )
				.first()
				.click();
			await page
				.locator(
					'.media-modal .attachment[data-id="' +
						OXILAY_MEDIA_ID +
						'"]'
				)
				.click();
			await page.locator( '.media-modal .media-button-select' ).click();
			await grid.locator( 'img' ).waitFor();
		}
		await btn( 'Edit Image Size' ).click();
		await field( 'Resolution' ).selectOption( 'custom' );
		await set( 'Image width (px)', '60' );
		await set( 'Image height (px)', '60' );
		if ( OXILAY_MEDIA_ID )
			await grid.locator( 'img[width="60"][height="60"]' ).waitFor();
		await shot( 'image-size' );
		await btn( 'Style' ).click();
		await btn( 'Edit CSS Filters' ).click();
		await set( 'Brightness', '125' );
		await set( 'Contrast', '110' );
		await set( 'Blur', '0.5' );
		await set( 'Saturation', '70' );
		await set( 'Hue', '32' );
		const effect =
			'blur(0.5px) brightness(1.25) contrast(1.1) saturate(0.7) hue-rotate(32deg)';
		if ( OXILAY_MEDIA_ID )
			await style( grid.locator( 'img' ), 'filter', effect );
		await shot( 'css-filter' );
		await page.keyboard.press( 'Escape' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await ready();
		await style( title, '-webkit-text-stroke-width', '1.5px' );
		await style(
			grid.locator( '[data-widget=heading]' ),
			'flex-grow',
			'2'
		);
		await btn( 'Structure' ).click();
		await page.locator( '.oxilay-tree-node' ).first().dblclick();
		await btn( 'Edit Grid Container' ).click();
		assert.equal( await field( 'Columns' ).inputValue(), '2' );
		await shot( 'grid' );
		await btn( 'Mobile' ).click();
		await btn( 'Edit Grid Container' ).click();
		assert.equal( await field( 'Columns' ).inputValue(), '1' );
		const visitor = await browser.newPage( {
			viewport: { width: 1366, height: 768 },
		} );
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		const publicGrid = visitor
			.locator( '.oxilay-document > [data-widget=container]' )
			.first();
		await style( publicGrid, 'display', 'grid' );
		await style(
			publicGrid.locator( '[data-part=title]' ),
			'-webkit-text-stroke-width',
			'1.5px'
		);
		if ( OXILAY_MEDIA_ID )
			await style(
				publicGrid.locator( 'img[width="60"]' ),
				'filter',
				effect
			);
		const columns = () =>
			publicGrid.evaluate(
				( e ) =>
					getComputedStyle( e ).gridTemplateColumns.split( ' ' )
						.length
			);
		assert.equal( await columns(), 2 );
		await visitor.setViewportSize( { width: 390, height: 820 } );
		assert.equal( await columns(), 1 );
		await btn( 'Desktop' ).click();
		await btn( 'Add elements' ).click();
		if ( await btn( 'Show all elements' ).isVisible() )
			await btn( 'Show all elements' ).click();
		await btn( 'Gallery' ).click();
		await field( 'Columns' ).selectOption( '3' );
		await btn( 'Layout' ).click();
		await btn( 'Edit Grid Container' ).click();
		assert.equal( await field( 'Columns' ).inputValue(), '3' );
		await set( 'Columns', '2' );
		const gallery = grid.locator( '[data-widget=gallery]' );
		await gallery.waitFor( { state: 'attached' } );
		await page.waitForFunction( () => {
			const doc = document.querySelector(
				'.oxilay-stage iframe'
			).contentDocument;
			const element = doc.querySelector(
				'#oxilay-root [data-widget=gallery]'
			);
			return (
				element &&
				doc.defaultView
					.getComputedStyle( element )
					.gridTemplateColumns.split( ' ' ).length === 2
			);
		} );
		await btn( 'Reset Grid Container group' ).click();
		await btn( 'Edit Grid Container' ).click();
		assert.equal( await field( 'Columns' ).inputValue(), '3' );
		assert.deepEqual( errors, [] );
		console.log(
			'Centered spinner, responsive Grid, Flex Item, Text Stroke, Image Size, filters, save/reopen and public CSS passed.'
		);
	} catch ( e ) {
		await shot( 'group-error' );
		console.error( errors );
		throw e;
	} finally {
		release();
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
