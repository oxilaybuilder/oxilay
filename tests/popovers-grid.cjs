// Run with an empty, disposable published page. This test saves layout preferences and content.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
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
	const ctx = await browser.newContext( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
	} );
	ctx.setDefaultTimeout( 8000 );
	const errors = [];
	const page = await ctx.newPage();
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
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const edit = async ( name ) => btn( 'Edit ' + name ).click();
	const field = ( name ) => page.getByLabel( name, { exact: true } );
	const set = async ( name, value ) => {
		if ( name !== 'Text' )
			assert.equal(
				await field( name ).getAttribute( 'type' ),
				'number',
				name
			);
		await field( name ).fill( value );
		await field( name ).press( 'Tab' );
	};
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		page.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const ready = () =>
		page
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
	const grid = page.locator( '.oxilay-layout-grid' );
	const layout = async () => {
		await btn( 'Page Settings' ).click();
		await btn( 'Grid' ).click();
	};
	const saved = async ( action ) => {
		const response = page.waitForResponse(
			( r ) =>
				r.url().includes( 'layout-grid' ) &&
				r.request().method() === 'POST'
		);
		await action();
		assert.equal( ( await response ).status(), 200 );
	};
	try {
		await page.goto( OXILAY_EDITOR_URL );
		await ready();
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		// Check every numeric CSS property through both the built-in and SDK renderers.
		const issues = await page.evaluate( () => {
			const invalid = [];
			for ( const [ key, kind ] of Object.entries(
				Object.assign( {}, ...Object.values( oxilayConfig.controls ) )
			) ) {
				if (
					! [
						'time',
						'length',
						'line-height',
						'number',
						'integer',
						'edges',
					].includes( kind )
				)
					continue;
				for ( const view of [
					window.OxilayDesign.field( key, '', () => {} ),
					window.OxilayUI.contentField(
						key,
						{ kind: 'css-value', property: key },
						'',
						() => {},
						oxilayConfig
					),
				] ) {
					const fields = view.matches( 'input' )
						? [ view ]
						: [
								...view.querySelectorAll(
									'input:not([type=range])'
								),
						  ];
					if (
						fields.length !== ( kind === 'edges' ? 4 : 1 ) ||
						fields.some( ( input ) => input.type !== 'number' )
					)
						invalid.push( key );
				}
			}
			return invalid;
		} );
		assert.deepEqual( issues, [] );
		await layout();
		if ( ! ( await field( 'Show layout grid' ).isChecked() ) )
			await saved( () => field( 'Show layout grid' ).check() );
		await grid.waitFor();
		const cols =
			( await field( 'Columns' ).inputValue() ) === '10' ? '12' : '10';
		await saved( () => set( 'Columns', cols ) );
		await set( 'Max grid width', '1140' );
		await set( 'Gutter', '20' );
		await set( 'Side margin', '24' );
		assert.equal( await grid.locator( 'i' ).count(), Number( cols ) );
		assert.equal(
			await grid.evaluate( ( e ) => getComputedStyle( e ).pointerEvents ),
			'none'
		);
		assert.ok( await btn( 'Save changes' ).isDisabled() );
		await shot( 'layout-grid' );
		await btn( 'Mobile' ).click();
		if ( await field( 'Show layout grid' ).isChecked() )
			await saved( () => field( 'Show layout grid' ).uncheck() );
		await grid.waitFor( { state: 'hidden' } );
		await saved( () => field( 'Show layout grid' ).check() );
		assert.equal( await grid.locator( 'i' ).count(), 4 );
		await shot( 'layout-grid-mobile' );
		await btn( 'Desktop' ).click();
		assert.equal( await grid.locator( 'i' ).count(), Number( cols ) );
		await page.reload();
		await ready();
		await grid.waitFor();
		assert.equal( await grid.locator( 'i' ).count(), Number( cols ) );
		await btn( 'Page Settings' ).click();
		await btn( 'Advanced' ).click();
		await field( 'Max width unit' ).selectOption( 'none' );
		assert.ok( await field( 'Max width' ).isDisabled() );
		await field( 'Max width unit' ).selectOption( 'px' );
		await set( 'Max width', '1140' );
		await btn( 'Add elements' ).click();
		await btn( 'Heading' ).click();
		await set( 'Text', 'Columns and type' );
		await btn( 'Style' ).click();
		await edit( 'Typography' );
		await field( 'Font size' ).evaluate( ( el ) => {
			const clipboardData = new DataTransfer();
			clipboardData.setData( 'text/plain', '1.25rem' );
			el.dispatchEvent(
				new ClipboardEvent( 'paste', {
					clipboardData,
					cancelable: true,
					bubbles: true,
				} )
			);
		} );
		assert.equal( await field( 'Font size unit' ).inputValue(), 'rem' );
		assert.equal( await field( 'Font size' ).inputValue(), '1.25' );
		await set( 'Font size', '2.5' );
		await field( 'Line height unit' ).selectOption( 'em' );
		await set( 'Line height', '1.6' );
		await btn( 'Global fonts · Font family' ).click();
		await btn( 'Global Secondary · Font family' ).click();
		assert.equal( await field( 'Font size' ).inputValue(), '2.5' );
		await shot( 'typography-popup' );
		await page.keyboard.press( 'Escape' );
		assert.equal( await page.locator( '.oxilay-popover' ).count(), 0 );
		await edit( 'Border' );
		await field( 'Border style' ).selectOption( 'solid' );
		await field( 'Border width unit' ).selectOption( 'em' );
		await set( 'Border width Top', '0.15' );
		await field( 'Border radius unit' ).selectOption( '%' );
		await set( 'Border radius Top left', '4' );
		await btn( 'Global colors · Border color' ).click();
		await page.keyboard.press( 'Escape' );
		assert.equal( await page.locator( '.oxilay-popover' ).count(), 1 );
		await btn( 'Global colors · Border color' ).click();
		await btn( 'Global Accent · Border color' ).click();
		await shot( 'border-popup' );
		await btn( 'Advanced' ).click();
		await edit( 'Spacing' );
		await btn( 'Link padding sides' ).click();
		await field( 'Padding unit' ).selectOption( 'rem' );
		await set( 'Padding top', '1.5' );
		assert.equal( await field( 'Padding left' ).inputValue(), '1.5' );
		await field( 'Padding unit' ).selectOption( 'em' );
		await btn( 'Link padding sides' ).click();
		await field( 'Padding unit' ).selectOption( '' );
		await field( 'Padding right unit' ).selectOption( 'px' );
		await set( 'Padding right', '12' );
		await set( 'Margin top', '-2.5' );
		await field( 'Margin unit' ).selectOption( '' );
		await field( 'Margin left unit' ).selectOption( 'auto' );
		assert.ok( await field( 'Margin left' ).isDisabled() );
		await shot( 'spacing-popup' );
		await edit( 'Size' );
		await field( 'Width unit' ).selectOption( 'auto' );
		assert.ok( await field( 'Width' ).isDisabled() );
		await field( 'Width unit' ).selectOption( '%' );
		await set( 'Width', '100' );
		await set( 'Width', '' );
		assert.equal( await field( 'Width' ).inputValue(), '' );
		await page
			.locator( 'summary' )
			.filter( { hasText: 'Motion effects' } )
			.click();
		await field( 'Transition duration unit' ).selectOption( 's' );
		await set( 'Transition duration', '0.4' );
		await btn( 'Edit Transform' ).click();
		await field( 'Translate X unit' ).selectOption( '%' );
		await set( 'Transform Translate X value', '5' );
		await shot( 'transform-popup' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await ready();
		await grid.waitFor();
		const title = frame.getByText( 'Columns and type', { exact: true } );
		await title.click();
		await btn( 'Style' ).click();
		await edit( 'Typography' );
		assert.equal( await field( 'Font size unit' ).inputValue(), 'rem' );
		assert.equal( await field( 'Line height unit' ).inputValue(), 'em' );
		await edit( 'Border' );
		assert.equal( await field( 'Border width unit' ).inputValue(), 'em' );
		assert.equal( await field( 'Border radius unit' ).inputValue(), '%' );
		await btn( 'Advanced' ).click();
		await edit( 'Spacing' );
		assert.equal( await field( 'Padding right' ).inputValue(), '12' );
		assert.equal( await field( 'Padding right unit' ).inputValue(), 'px' );
		assert.equal( await field( 'Padding top' ).inputValue(), '1.5' );
		assert.equal( await field( 'Padding top unit' ).inputValue(), 'em' );
		assert.equal( await field( 'Margin top' ).inputValue(), '-2.5' );
		assert.equal( await field( 'Margin left unit' ).inputValue(), 'auto' );
		const [ live ] = await Promise.all( [
			ctx.waitForEvent( 'page' ),
			btn( 'Live Preview' ).click(),
		] );
		await live.getByText( 'Columns and type', { exact: true } ).waitFor();
		assert.equal( await live.locator( '.oxilay-layout-grid' ).count(), 0 );
		await live.close();
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'Canvas Preview' ).click();
		await grid.waitFor( { state: 'hidden' } );
		const visitor = await browser.newPage();
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		assert.equal(
			await visitor.locator( '.oxilay-layout-grid' ).count(),
			0
		);
		const wrapper = visitor.locator( '[data-widget=heading]' ).first();
		assert.equal(
			await wrapper.evaluate(
				( e ) => getComputedStyle( e ).transitionDuration
			),
			'0.4s'
		);
		assert.equal( await wrapper.locator( 'style' ).count(), 0 );
		const pageStyles = await visitor
			.locator( '#oxilay-front-inline-css' )
			.textContent();
		assert.ok( pageStyles.includes( 'translateX(5%)' ) );
		const sizes = await visitor
			.getByText( 'Columns and type', { exact: true } )
			.evaluate( ( e ) => {
				const s = getComputedStyle( e ),
					wrap = getComputedStyle( e.closest( '[data-widget]' ) );
				return [
					parseFloat( s.fontSize ) /
						parseFloat(
							getComputedStyle( document.documentElement )
								.fontSize
						),
					parseFloat( s.lineHeight ) / parseFloat( s.fontSize ),
					s.borderRadius,
					wrap.paddingRight,
				];
			} );
		assert.ok(
			Math.abs( sizes[ 0 ] - 2.5 ) < 0.01 &&
				Math.abs( sizes[ 1 ] - 1.6 ) < 0.01
		);
		assert.deepEqual( sizes.slice( 2 ), [ '4%', '12px' ] );
		assert.deepEqual( errors, [] );
		console.log(
			'Page grid persistence, isolation, nested popovers, numeric units and mixed dimensions passed.'
		);
	} catch ( e ) {
		await shot( 'popup-error' );
		console.error( errors );
		throw e;
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
