// Only run on an empty published page in an isolated WordPress test installation.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_EDITOR_URL: url,
	OXILAY_BROWSER,
	OXILAY_STORAGE_STATE,
	OXILAY_ENGINE,
	OXILAY_DESIGN_TEST,
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
const origin = new URL( url ).origin;
assert.ok( [ '127.0.0.1', 'localhost' ].includes( new URL( url ).hostname ) );
const profiles = {
	container: 'root',
	heading: 'title',
	text: 'body',
	image: 'image',
	button: 'button',
	icon: 'icon',
	'icon-list': 'title',
	'icon-box': 'icon',
	'image-box': 'image',
	divider: 'line',
	spacer: 'root',
	video: 'video',
	gallery: 'image',
	carousel: 'image',
	testimonial: 'body',
	social: 'icon',
	'site-logo': 'image',
	'mode-toggle': 'button',
	'color-mode': 'option',
	'site-title': 'title',
	navigation: 'menu',
	search: 'input',
	'post-title': 'title',
	'featured-image': 'image',
	'post-content': 'body',
	'post-meta': 'meta',
	accordion: 'title',
	tabs: 'title',
};
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const ctx = await browser.newContext( {
			storageState: OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 820 },
		} );
		const page = await ctx.newPage(),
			errors = [];
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		page.setDefaultTimeout( 25000 );
		const js = OXILAY_ENGINE === 'js';
		await page.route( '**/*', ( r ) =>
			r
				.request()
				.url()
				.startsWith( origin + '/' ) &&
			! ( js && r.request().url().includes( '.wasm' ) )
				? r.continue()
				: r.abort()
		);
		const btn = ( name ) =>
			page.getByRole( 'button', { name, exact: true } );
		const field = ( name ) => page.getByLabel( name, { exact: true } );
		const set = async ( name, value ) => {
			await field( name ).fill( value );
			await field( name ).press( 'Tab' );
		};
		const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
		const ready = async () => {
			await page
				.locator(
					'#oxilay-editor[data-engine="' +
						( js ? 'js' : 'wasm' ) +
						'"]'
				)
				.waitFor();
			await frame
				.locator( '#oxilay-root' )
				.waitFor( { state: 'attached' } );
		};
		await page.goto( url );
		await ready();
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		for ( const [ type, part ] of Object.entries( profiles ) ) {
			const card = page.locator( '[data-add="' + type + '"]' );
			if ( ! ( await card.count() ) )
				await btn( 'Show all elements' ).click();
			await card.click();
			if ( type === 'accordion' ) {
				await btn( 'Add section' ).click();
				const title = page.locator(
					'.oxilay-item[open] [aria-label="Title"]'
				);
				await title.fill( 'Pricing' );
				await title.press( 'Tab' );
				await field( 'Initially open' ).selectOption( '2' );
				await btn( 'Move item up' ).click();
				assert.equal(
					await field( 'Initially open' ).inputValue(),
					'1'
				);
				await field( 'Open mode' ).selectOption( 'single' );
			}
			if ( type === 'tabs' )
				await field( 'Default active tab' ).selectOption( '2' );
			if ( type === 'spacer' ) await set( 'Gap height (px)', '46' );
			if ( type === 'button' ) await set( 'Text', 'Contact us' );
			if ( type === 'testimonial' )
				await field( 'Rating' ).selectOption( '4' );
			await btn( 'Style' ).click();
			const target = field( 'Style part' );
			assert.equal(
				( await target.count() ) ? await target.inputValue() : 'root',
				part,
				type
			);
			const noType = [
				'icon',
				'line',
				'video',
				'image',
				'root',
			].includes( part );
			assert.equal(
				await btn( 'Edit Typography' ).count(),
				noType ? 0 : 1,
				type
			);
			if ( type === 'divider' ) {
				await field( 'Line style' ).selectOption( 'dashed' );
				await set( 'Thickness', '4' );
				await set( 'Line color', '#2d516b' );
			}
			if ( type === 'social' ) await set( 'Icon size', '29' );
			if ( type === 'button' )
				await page
					.getByRole( 'group', { name: 'Alignment', exact: true } )
					.getByRole( 'button', { name: 'Right' } )
					.click();
			if ( type === 'tabs' || type === 'accordion' ) {
				await btn( 'Active' ).click();
				await set( 'Color', '#124566' );
				await target.selectOption( 'body' );
				assert.equal(
					await btn( 'Normal' ).getAttribute( 'aria-pressed' ),
					'true'
				);
			}
			if ( type === 'testimonial' ) {
				await target.selectOption( 'rating' );
				await set( 'Star size', '22' );
			}
			if ( type === 'search' ) await set( 'Color', '#663399' );
			await btn( 'Advanced' ).click();
			if ( ! ( await field( 'CSS classes' ).isVisible() ) )
				await page
					.locator( '[data-group="Attributes"] > summary' )
					.click();
			await set( 'CSS classes', 'qa-' + type );
			await btn( 'Add elements' ).click();
			console.log( type, part );
		}
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await ready();
		const visitor = await browser.newPage( {
			viewport: { width: 1366, height: 820 },
		} );
		await visitor.route( '**/*', ( r ) =>
			r
				.request()
				.url()
				.startsWith( origin + '/' )
				? r.continue()
				: r.abort()
		);
		await visitor.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		for ( const view of [ frame, visitor ] ) {
			const read = ( sel, key ) =>
				view
					.locator( sel )
					.first()
					.evaluate( ( n, k ) => getComputedStyle( n )[ k ], key );
			for ( const type of Object.keys( profiles ) ) {
				assert.equal(
					await view
						.locator( '[data-widget="' + type + '"].qa-' + type )
						.count(),
					1,
					type
				);
			}
			assert.equal(
				await read( '.qa-divider hr', 'borderTopWidth' ),
				'4px'
			);
			assert.equal(
				await read( '.qa-divider hr', 'borderTopStyle' ),
				'dashed'
			);
			assert.equal(
				await read( '.qa-divider hr', 'borderTopColor' ),
				'rgb(45, 81, 107)'
			);
			assert.equal(
				await read( '.qa-social [data-part=icon]', 'fontSize' ),
				'29px'
			);
			assert.equal(
				await read( '.qa-testimonial [data-part=rating]', 'fontSize' ),
				'22px'
			);
			assert.equal( await read( '.qa-spacer > div', 'height' ), '46px' );
			assert.equal( await read( '.qa-button', 'textAlign' ), 'right' );
			assert.equal(
				await view.locator( '.qa-button a' ).textContent(),
				'Contact us'
			);
			assert.equal(
				await read( '.qa-search input', 'color' ),
				'rgb(102, 51, 153)'
			);
			assert.equal(
				await read( '.qa-tabs [aria-selected=true]', 'color' ),
				'rgb(18, 69, 102)'
			);
			assert.equal(
				await view
					.locator( '.qa-tabs [aria-selected=true]' )
					.textContent(),
				'Tab 2'
			);
			assert.equal(
				await view
					.locator( '.qa-accordion details[open] summary' )
					.textContent(),
				'Pricing'
			);
			assert.equal(
				await read( '.qa-accordion details[open] summary', 'color' ),
				'rgb(18, 69, 102)'
			);
		}
		await visitor.locator( '.qa-accordion summary' ).last().click();
		assert.equal(
			await visitor.locator( '.qa-accordion details[open]' ).count(),
			1
		);
		await visitor.locator( '.qa-tabs [role=tab]' ).first().click();
		assert.equal(
			await visitor
				.locator( '.qa-tabs [aria-selected=true]' )
				.textContent(),
			'Tab 1'
		);
		assert.deepEqual( errors, [] );
		console.log(
			'All widget targets, advanced attributes, selected styles and interactions passed after publication and reload.'
		);
	} finally {
		await browser.close();
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
