const { chromium } = require( 'playwright' ),
	env = process.env,
	assert = require( 'node:assert/strict' );
( async () => {
	assert.equal( env.OXILAY_DESIGN_TEST, '1' );
	const browser = await chromium.launch( {
		executablePath: env.OXILAY_BROWSER,
	} );
	try {
		const page = await browser.newPage( {
			storageState: env.OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 820 },
		} );
		page.setDefaultTimeout( 12000 );
		let count = 0,
			slow = false,
			worker = false;
		const requests = [],
			errors = [];
		const origin = new URL( env.OXILAY_EDITOR_URL ).origin;
		page.on( 'worker', ( w ) => {
			if ( w.url().includes( 'font-search' ) ) worker = true;
		} );
		if ( env.OXILAY_ENGINE === 'js' )
			await page.addInitScript( () => {
				window.Worker = undefined;
			} );
		await page.route( '**/*', async ( r ) => {
			const url = r.request().url();
			if ( url.startsWith( 'https://fonts.googleapis.com/' ) ) {
				requests.push( url );
				return r.fulfill( {
					contentType: 'text/css',
					body: '/* offline test */',
				} );
			}
			if (
				! url.startsWith( origin + '/' ) ||
				( env.OXILAY_ENGINE === 'js' && url.includes( '.wasm' ) )
			)
				return r.abort();
			if ( slow && url.includes( 'v1/render/' ) ) {
				count++;
				await new Promise( ( t ) => setTimeout( t, 600 ) );
			}
			return r.continue();
		} );
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		const btn = ( name ) =>
			page.getByRole( 'button', { name, exact: true } );
		await page.goto( env.OXILAY_EDITOR_URL );
		await btn( 'Heading' ).click();
		const title = page
			.frameLocator( '.oxilay-stage iframe:visible' )
			.locator( '#oxilay-root [data-part=title]' )
			.first();
		await title.waitFor();
		slow = true;
		const run = async ( name, value, kind ) => {
			const r = await page.getByLabel( name, { exact: true } ).evaluate(
				async ( el, { value, kind } ) => {
					const n = () =>
						document
							.querySelector( '.oxilay-stage iframe' )
							.contentDocument.querySelector(
								'#oxilay-root [data-part=title]'
							);
					const ok = () =>
						kind === 'text'
							? n().textContent === value
							: n().ownerDocument.defaultView.getComputedStyle(
									n()
							  ).fontSize ===
							  value + 'px';
					const start = performance.now();
					el.focus();
					el.value = value;
					el.dispatchEvent( new Event( 'input', { bubbles: true } ) );
					const immediate = ok();
					await new Promise( ( r ) =>
						requestAnimationFrame( () =>
							requestAnimationFrame( r )
						)
					);
					const painted = ok(),
						ms = performance.now() - start;
					el.dispatchEvent(
						new Event( 'change', { bubbles: true } )
					);
					el.blur();
					while ( ! ok() && performance.now() - start < 5500 )
						await new Promise( ( r ) =>
							requestAnimationFrame( r )
						);
					return {
						kind,
						immediate,
						painted,
						framesMs: Math.round( ms ),
						readyMs: Math.round( performance.now() - start ),
						ok: ok(),
					};
				},
				{ value, kind }
			);
			console.log( JSON.stringify( r ) );
			assert( r.immediate && r.painted && r.ok );
		};

		await run( 'Text', 'Build faster', 'text' );
		const search = page.getByLabel( 'Search controls' );
		await search.fill( 'font size' );
		await search.press( 'Enter' );
		await run( 'Font size', '53', 'size' );
		await page.waitForTimeout( 900 );
		assert.equal(
			await title.evaluate(
				( n ) =>
					n.ownerDocument.defaultView.getComputedStyle( n ).fontSize
			),
			'53px'
		);
		const input = page.getByLabel( 'Font family', { exact: true } );
		await input.focus();
		if ( env.OXILAY_ENGINE !== 'js' )
			await page.waitForFunction( () => !! window.oxilaySearchUrl );
		await input.fill( 'abe' );
		await input.fill( 'abeezee' );
		await page
			.getByRole( 'option', { name: 'ABeeZee Google', exact: true } )
			.waitFor();
		if ( env.OXILAY_SHOTS )
			await page.screenshot( {
				path: env.OXILAY_SHOTS + '/search-fonts.png',
			} );
		assert.equal( requests.length, 0 );
		await input.press( 'Enter' );
		assert.equal( worker, env.OXILAY_ENGINE !== 'js' );
		const face = () =>
			title.evaluate(
				( n ) =>
					n.ownerDocument.defaultView.getComputedStyle( n ).fontFamily
			);
		assert.match( await face(), /ABeeZee/ );
		await page.waitForTimeout( 900 );
		assert.match( await face(), /ABeeZee/ );
		assert.ok( requests.length > 0 );
		await page.keyboard.press( 'Escape' );
		await search.fill( 'padding' );
		await search.press( 'Enter' );
		await page.locator( '[data-group=Spacing]:visible' ).first().waitFor();
		await page.keyboard.press( 'Escape' );
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		const url = await page.evaluate( () => oxilayConfig.canvas );
		await page.reload();
		await title.waitFor();
		assert.match( await face(), /ABeeZee/ );
		requests.length = 0;
		await page.goto( url );
		await page.waitForLoadState( 'networkidle' );
		assert.ok(
			requests.some( ( r ) => r.includes( 'family=ABeeZee' ) ),
			JSON.stringify( requests )
		);
		assert.equal(
			await page
				.locator( '[data-widget=heading] [data-part=title]' )
				.first()
				.textContent(),
			'Build faster'
		);
		assert.deepEqual( errors, [] );
		console.log( { count, worker, requests } );
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
