// Use a fresh, published empty test page. This test publishes twice.
const assert = require( 'node:assert/strict' );
const {
	OXILAY_DESIGN_TEST,
	OXILAY_EDITOR_URL: url,
	OXILAY_ENGINE,
	OXILAY_STORAGE_STATE,
	OXILAY_TEST_BROWSER = 'chromium',
	OXILAY_BROWSER,
	OXILAY_SHOTS,
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await require( 'playwright' )[ OXILAY_TEST_BROWSER ].launch(
		OXILAY_TEST_BROWSER === 'chromium'
			? { executablePath: OXILAY_BROWSER }
			: {}
	);
	const context = await browser.newContext( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
	} );
	context.setDefaultTimeout( 12000 );
	const origin = new URL( url ).origin,
		errors = [],
		saves = [];
	let expired = false,
		failOnce = false;
	await context.route( '**/*', ( r ) => {
		const req = r.request(),
			href = req.url();
		if (
			! href.startsWith( origin + '/' ) ||
			( OXILAY_ENGINE === 'js' && href.includes( '.wasm' ) )
		)
			return r.abort();
		if (
			href.includes( 'oxilay/v1/document/' ) &&
			req.method() === 'POST'
		) {
			saves.push( req.postDataJSON().intent );
			if ( failOnce ) {
				failOnce = false;
				return r.fulfill( {
					status: 503,
					json: { message: 'Temporary failure' },
				} );
			}
			if ( expired )
				return r.fulfill( {
					status: 401,
					json: { code: 'rest_not_logged_in' },
				} );
		}
		return r.continue();
	} );
	const open = async () => {
		const p = await context.newPage();
		p.on( 'pageerror', ( e ) => errors.push( e.message ) );
		await p.goto( url );
		await p
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
		return p;
	};
	let p;
	const btn = ( name ) => p.getByRole( 'button', { name, exact: true } );
	const status = ( text ) =>
		p.getByText( text, { exact: true } ).first().waitFor();
	const title = () =>
		p
			.frameLocator( '.oxilay-stage iframe:visible' )
			.locator( '#oxilay-root [data-part=title]' )
			.first();
	const set = async ( text ) => {
		const input = p.getByLabel( 'Text', { exact: true } );
		await input.fill( text );
		await input.press( 'Tab' );
	};
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		p.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const saveDraft = async () => {
		await p.keyboard.press( 'Control+s' );
		await status( 'Draft saved' );
	};
	const publish = async () => {
		await btn( 'Save changes' ).click();
		await status( 'Published' );
	};
	const confirm = () => p.once( 'dialog', ( d ) => d.accept() );
	try {
		p = await open();
		const visitor = await browser.newPage();
		const live = async ( text ) => {
			await visitor.goto( await p.evaluate( () => oxilayConfig.canvas ) );
			assert.equal(
				await visitor
					.locator( '[data-widget=heading] [data-part=title]' )
					.first()
					.textContent(),
				text
			);
		};
		assert.equal( await title().count(), 0 );
		await btn( 'Heading' ).click();
		await set( 'Original' );
		await publish();
		await live( 'Original' );
		await set( 'For review' );
		await saveDraft();
		await live( 'Original' );
		await p.reload();
		await title().click();
		await set( 'Draft after reopen' );
		await p.evaluate( () => {
			oxilayConfig.nonce = 'expired';
		} );
		await saveDraft();
		assert.equal( saves.at( -1 ), 'draft' );
		await live( 'Original' );
		if ( process.env.OXILAY_CRASH_TEST === '1' ) {
			assert.equal( OXILAY_TEST_BROWSER, 'chromium' );
			assert.equal( OXILAY_ENGINE, 'wasm' );
			// Fail after applying the edit to the temporary WASM instance.
			await p.evaluate( () => {
				const proto = window.OxilayStore.prototype;
				const call = proto.call;
				proto.call = function ( action, value ) {
					const output = call.call( this, action, value );
					if ( action === 1 ) {
						throw new WebAssembly.RuntimeError(
							'Simulated interrupted edit'
						);
					}
					return output;
				};
			} );
		}
		await set( 'Recover me' );
		await p.waitForTimeout( 1500 );
		if ( process.env.OXILAY_CRASH_TEST === '1' ) {
			await p.locator( '#oxilay-editor[data-engine=js]' ).waitFor();
			await status( 'Switched to JavaScript' );
			const session = await context.newCDPSession( p );
			const crashed = p.waitForEvent( 'crash' );
			session.send( 'Page.crash' ).catch( () => {} );
			await crashed;
		}
		await p.close();
		p = await open();
		await btn( 'Review copies' ).click();
		await btn( 'Recover copy' ).first().waitFor();
		await btn( 'Restore version' ).first().waitFor();
		await shot( 'versions' );
		confirm();
		await btn( 'Recover copy' ).first().click();
		await p
			.frameLocator( '.oxilay-stage iframe:visible' )
			.getByText( 'Recover me', { exact: true } )
			.waitFor();
		await live( 'Original' );
		await btn( 'Undo' ).click();
		await p
			.frameLocator( '.oxilay-stage iframe:visible' )
			.getByText( 'Draft after reopen', { exact: true } )
			.waitFor();
		await btn( 'Redo' ).click();
		await p
			.frameLocator( '.oxilay-stage iframe:visible' )
			.getByText( 'Recover me', { exact: true } )
			.waitFor();
		await publish();
		await live( 'Recover me' );
		confirm();
		await p
			.locator( '.oxilay-version' )
			.filter( { hasText: 'Published' } )
			.nth( 1 )
			.getByRole( 'button' )
			.click();
		await p
			.frameLocator( '.oxilay-stage iframe:visible' )
			.getByText( 'Original', { exact: true } )
			.waitFor();
		await live( 'Recover me' );
		await saveDraft();
		await title().click();
		await set( 'Resume session' );
		expired = true;
		await p.keyboard.press( 'Control+s' );
		await status( 'WordPress session expired' );
		expired = false;
		await btn( 'Retry as draft' ).click();
		await status( 'Draft saved' );
		await context.setOffline( true );
		await status( 'You are offline' );
		await set( 'Offline edit' );
		await context.setOffline( false );
		await status( 'Draft autosaved' );
		await live( 'Recover me' );
		if ( process.env.OXILAY_WAIT_AUTOSAVE ) {
			await set( 'Background save' );
			await p
				.getByText( 'Draft autosaved', { exact: true } )
				.waitFor( { timeout: 40000 } );
			assert.equal( saves.at( -1 ), 'draft' );
			await live( 'Recover me' );
		}
		await set( 'Retry on server error' );
		failOnce = true;
		await p.keyboard.press( 'Control+s' );
		await status( 'WordPress did not confirm the save' );
		await status( 'Draft autosaved' );
		await live( 'Recover me' );
		const other = await open();
		await set( 'First tab' );
		await saveDraft();
		p = other;
		await title().click();
		await set( 'Second tab' );
		await p.keyboard.press( 'Control+s' );
		await status( 'A newer version exists' );
		await shot( 'conflict' );
		confirm();
		await btn( 'Keep copy and reload' ).click();
		await p
			.frameLocator( '.oxilay-stage iframe:visible' )
			.getByText( 'First tab', { exact: true } )
			.waitFor();
		await btn( 'Review copies' ).click();
		confirm();
		await btn( 'Recover copy' ).first().click();
		await p
			.frameLocator( '.oxilay-stage iframe:visible' )
			.getByText( 'Second tab', { exact: true } )
			.waitFor();
		await live( 'Recover me' );
		await saveDraft();
		await p.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await btn( 'Site Settings' ).click();
		const primary = p.getByRole( 'textbox', {
			name: 'Primary',
			exact: true,
		} );
		const before = await primary.inputValue();
		const color = before === '#880022' ? '#227755' : '#880022';
		await primary.fill( color );
		await p.keyboard.press( 'Control+s' );
		await status( 'Local copy saved. Use Save site settings to apply.' );
		await p.close();
		p = await open();
		assert.equal(
			await p.evaluate( () => oxilayConfig.design.values.primary ),
			before
		);
		await btn( 'Review copies' ).click();
		confirm();
		await btn( 'Recover copy' ).first().click();
		assert.equal(
			await p
				.getByRole( 'textbox', { name: 'Primary', exact: true } )
				.inputValue(),
			color
		);
		await btn( 'Discard' ).click();
		assert.equal(
			await p.evaluate( () => oxilayConfig.design.values.primary ),
			before
		);
		assert.deepEqual( errors, [] );
		assert.equal( saves.filter( ( v ) => v === 'publish' ).length, 2 );
		console.log(
			OXILAY_TEST_BROWSER,
			OXILAY_ENGINE,
			'Draft, nonce, recovery, undo, versions, session, offline, conflict and live isolation passed.'
		);
	} catch ( e ) {
		console.error( errors, saves );
		if ( p && ! p.isClosed() ) await shot( 'recovery-error' );
		throw e;
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
