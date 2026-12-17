const { chromium } = require( 'playwright' );
const assert = require( 'node:assert/strict' );
assert.equal(
	process.env.OXILAY_DESIGN_TEST,
	'1',
	'Only run on an isolated WordPress site with an empty published test page.'
);
( async () => {
	const browser = await chromium.launch( {
		executablePath: process.env.OXILAY_BROWSER,
	} );
	let page, original, saved;
	try {
		page = await browser.newPage( {
			storageState: process.env.OXILAY_STORAGE_STATE,
			viewport: { width: 1440, height: 860 },
		} );
		const errors = [];
		page.on( 'pageerror', ( e ) => {
			console.log( 'page error', e.message );
			errors.push( e.message );
		} );
		page.setDefaultTimeout( 7500 );
		const base = new URL( process.env.OXILAY_EDITOR_URL ).origin + '/';
		await page.route( '**/*', ( r ) =>
			r.request().url().startsWith( base ) &&
			! (
				process.env.OXILAY_ENGINE === 'js' &&
				r.request().url().includes( '.wasm' )
			)
				? r.continue()
				: r.abort()
		);
		await page.goto( process.env.OXILAY_EDITOR_URL );
		const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
		const btn = ( name ) =>
			page.getByRole( 'button', { name, exact: true } );
		const text = ( name ) => page.getByText( name, { exact: true } );
		const shot = ( name ) =>
			process.env.OXILAY_SHOTS &&
			page.screenshot( {
				path: process.env.OXILAY_SHOTS + '/' + name + '.png',
			} );
		const label = ( name ) => page.getByLabel( name, { exact: true } );
		const set = async ( field, v ) => {
			await field.fill( v );
			await field.press( 'Tab' );
		};
		const widget = frame
			.locator( '#oxilay-root [data-widget=heading]' )
			.first();
		const title = widget.locator( '[data-part=title]' );
		await page
			.locator(
				'#oxilay-editor[data-engine="' +
					( process.env.OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
		await frame.locator( '#oxilay-root' ).waitFor( { state: 'attached' } );
		assert.equal(
			await frame.locator( '#oxilay-root [data-widget]' ).count(),
			0
		);
		original = await page.evaluate( () => oxilayConfig.design );
		const next =
			original.values.primary === '#126633' ? '#428124' : '#126633';
		const rgb =
			next === '#126633' ? 'rgb(18, 102, 51)' : 'rgb(66, 129, 36)';
		const waitForStyle = async ( prop, value ) => {
			for ( let i = 0; i < 50; i++ ) {
				if (
					( await title.evaluate(
						( t, key ) => getComputedStyle( t )[ key ],
						prop
					) ) === value
				)
					return;
				await page.waitForTimeout( 100 );
			}
			assert.fail( 'Expected ' + prop + ' to be ' + value );
		};
		await btn( 'Heading' ).click();
		await set( label( 'Text' ), 'Draft heading' );
		await frame.getByText( 'Draft heading', { exact: true } ).waitFor();
		await title.dblclick();
		await title.fill( 'First heading' );
		await title.press( 'Enter' );
		await frame
			.getByRole( 'button', { name: 'Duplicate element' } )
			.waitFor();
		assert.equal( await label( 'Text' ).inputValue(), 'First heading' );
		await btn( 'Style' ).click();
		await btn( 'Global colors · Color' ).click();
		await btn( 'Global Primary · Color' ).click();
		await btn( 'Edit Typography' ).click();
		assert.equal(
			await label( 'Font size' ).getAttribute( 'type' ),
			'number'
		);
		await set( label( 'Font size' ), '50' );
		await btn( 'Global fonts · Font family' ).click();
		await btn( 'Global Secondary · Font family' ).click();
		await waitForStyle( 'fontSize', '50px' );
		await shot( 'style' );
		assert.equal(
			await title.evaluate( ( t ) => getComputedStyle( t ).fontSize ),
			'50px'
		);
		await btn( 'Hover' ).click();
		await btn( 'Global colors · Color' ).click();
		await btn( 'Global Accent · Color' ).click();
		const accent = await title.evaluate( ( t ) => {
			const sample = document.createElement( 'div' );
			sample.style.color = 'var(--oxilay-accent)';
			t.ownerDocument.body.appendChild( sample );
			const value = getComputedStyle( sample ).color;
			sample.remove();
			return value;
		} );
		await waitForStyle( 'color', accent );
		await btn( 'Normal' ).click();
		await btn( 'Edit Background' ).click();
		await btn( 'Gradient' ).click();
		await waitForStyle(
			'backgroundImage',
			'linear-gradient(135deg, rgb(99, 84, 199), rgb(235, 91, 37))'
		);
		await btn( 'Edit Border' ).click();
		await btn( 'Edit Box shadow' ).click();
		await shot( 'effect' );
		await label( 'Box shadow Blur' ).press( 'ArrowRight' );
		await page.keyboard.press( 'Escape' );
		await waitForStyle(
			'boxShadow',
			'rgba(0, 0, 0, 0.2) 0px 4px 13px 0px'
		);
		await btn( 'Advanced' ).click();
		await btn( 'Edit Spacing' ).click();
		await btn( 'Link padding sides' ).click();
		await set( label( 'Padding top' ), '18' );
		await shot( 'advanced' );
		assert.equal( await label( 'Padding left' ).inputValue(), '18' );
		await btn( 'Page Settings' ).click();
		await shot( 'page' );
		await btn( 'Style' ).click();
		await set( label( 'Page background' ), '#f0eeee' );
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'Site Settings' ).click();
		await set(
			page.getByRole( 'textbox', { name: 'Primary', exact: true } ),
			next
		);
		await waitForStyle( 'color', rgb );
		await shot( 'site' );
		assert.equal(
			await title.evaluate( ( t ) => getComputedStyle( t ).color ),
			rgb
		);
		await btn( 'Save site settings' ).click();
		await text( 'Site settings saved' )
			.or( text( 'Page changes pending' ) )
			.waitFor();
		saved = await page.evaluate( () => oxilayConfig.design.revision );
		assert.notEqual( saved, original.revision );
		await title.click( { button: 'right' } );
		await page
			.locator( '.oxilay-context' )
			.getByText( 'Duplicate', { exact: true } )
			.click();
		await frame
			.locator( '#oxilay-root [data-widget=heading]' )
			.nth( 1 )
			.waitFor();
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'History' ).click();
		await shot( 'history' );
		await btn( 'Undo' ).click();
		await page.getByLabel( 'Page actions' ).click();
		await btn( 'Save draft' ).click();
		await text( 'Draft saved' ).waitFor();
		const before = await browser.newPage();
		await before.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		assert.equal(
			await before.getByText( 'First heading', { exact: true } ).count(),
			0
		);
		await before.close();
		await page.reload();
		await title.waitFor();
		await waitForStyle( 'color', rgb );
		await btn( 'Save changes' ).click();
		await text( 'Published' ).waitFor();
		await page.reload();
		await title.waitFor();
		const visit = await browser.newPage();
		await visit.goto( await page.evaluate( () => oxilayConfig.canvas ) );
		const pub = visit.locator(
			'[data-document="' +
				new URL( process.env.OXILAY_EDITOR_URL ).searchParams.get(
					'post'
				) +
				'"] [data-part=title]'
		);
		assert.equal( await pub.count(), 1 );
		const result = await pub.evaluate( ( t ) => [
			t.textContent,
			getComputedStyle( t ).fontSize,
			getComputedStyle( t ).color,
			getComputedStyle( t.parentNode ).paddingLeft,
			getComputedStyle( document.body ).backgroundColor,
		] );
		console.log( result );
		assert.deepEqual( result, [
			'First heading',
			'50px',
			rgb,
			'18px',
			'rgb(240, 238, 238)',
		] );
		assert.deepEqual( errors, [] );
	} finally {
		try {
			if ( saved ) {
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
					{ revision: saved, values: original.values }
				);
				assert.ok( ok, 'Could not restore test settings.' );
			}
		} finally {
			await browser.close();
		}
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
