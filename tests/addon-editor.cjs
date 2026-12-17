const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_EDITOR_URL,
	OXILAY_STORAGE_STATE,
	OXILAY_BROWSER,
	OXILAY_ENGINE,
} = process.env;
assert.ok(
	OXILAY_EDITOR_URL && OXILAY_STORAGE_STATE,
	'Provide the editor URL of an empty, published test page and its login storage state.'
);
const origin = new URL( OXILAY_EDITOR_URL ).origin;
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const context = await browser.newContext( {
			storageState: OXILAY_STORAGE_STATE,
			viewport: { width: 1366, height: 700 },
		} );
		await context.route( '**/*', ( route ) =>
			route.request().url().startsWith( origin ) &&
			! (
				OXILAY_ENGINE === 'js' &&
				route.request().url().includes( '.wasm' )
			)
				? route.continue()
				: route.abort()
		);
		const editor = await context.newPage();
		const errors = [];
		editor.on( 'pageerror', ( error ) => errors.push( error.message ) );
		const url = OXILAY_EDITOR_URL;
		const wait = async ( fn ) => {
			for ( let n = 0; n < 100; n++ ) {
				if ( await fn() ) return;
				await new Promise( ( r ) => setTimeout( r, 100 ) );
			}
			throw Error( 'Assertion timed out' );
		};
		await editor.goto( url );
		const canvas = editor.frameLocator( '.oxilay-stage iframe:visible' );
		const callout = canvas.locator( '[data-widget="agency-callout"]' );
		const actual = callout.locator( '.agency-callout' );
		const button = ( name ) =>
			editor.getByRole( 'button', { name, exact: true } );
		await canvas
			.getByRole( 'button', { name: 'Choose an element' } )
			.waitFor();
		assert.equal(
			await canvas.locator( '#oxilay-root [data-widget]' ).count(),
			0,
			'Use an empty test page.'
		);
		await editor
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
		await button( 'Show all elements' ).click();
		await button( 'Agency Callout' ).click();
		await actual.waitFor();
		await editor.evaluate( () => {
			window.sdkOps = [];
			Oxilay.hooks.addAction(
				'oxilay.documentChanged',
				'test/watch',
				( cmd ) => window.sdkOps.push( cmd.op )
			);
		} );
		await button( 'Success' ).click();
		await wait(
			async () =>
				( await actual.getAttribute( 'data-tone' ) ) === 'success'
		);
		await editor
			.getByRole( 'textbox', { name: 'Message text', exact: true } )
			.fill( 'Customer handover' );
		await editor
			.getByRole( 'textbox', { name: 'Message text', exact: true } )
			.press( 'Tab' );
		assert.equal(
			await editor.getByLabel( 'Dismiss label', { exact: true } ).count(),
			0
		);
		await editor
			.getByRole( 'checkbox', { name: 'Allow dismissal' } )
			.check();
		await editor
			.getByRole( 'textbox', { name: 'Dismiss label' } )
			.fill( 'Close notice' );
		await editor
			.getByRole( 'textbox', { name: 'Dismiss label' } )
			.press( 'Tab' );
		await button( 'Style' ).click();
		const color = editor.getByRole( 'textbox', {
			name: 'Message color',
			exact: true,
		} );
		await color.fill( '#772244' );
		await color.press( 'Tab' );
		await button( 'Mobile' ).click();
		assert.equal( await color.inputValue(), '#772244' );
		await color.fill( '#225577' );
		await color.press( 'Tab' );
		const message = actual.locator( '[data-part=message]' );
		await wait(
			async () =>
				( await message.evaluate(
					( e ) => getComputedStyle( e ).color
				) ) === 'rgb(34, 85, 119)'
		);
		await button( 'Undo' ).click();
		await wait(
			async () =>
				( await message.evaluate(
					( e ) => getComputedStyle( e ).color
				) ) === 'rgb(119, 34, 68)'
		);
		await button( 'Redo' ).click();
		await button( 'Advanced' ).click();
		await button( 'Edit Spacing' ).click();
		await editor
			.getByRole( 'spinbutton', { name: 'Padding top', exact: true } )
			.fill( '17' );
		await editor
			.getByRole( 'spinbutton', { name: 'Padding top', exact: true } )
			.press( 'Tab' );
		await wait(
			async () =>
				( await callout.evaluate(
					( e ) => getComputedStyle( e ).paddingTop
				) ) === '17px'
		);
		await button( 'Save changes' ).click();
		await editor.getByText( 'Published', { exact: true } ).waitFor();
		assert.ok(
			( await editor.evaluate( () => window.sdkOps ) ).includes( 'set' )
		);
		await editor.reload();
		await actual.waitFor();
		await message.click();
		await button( 'Success' ).waitFor();
		assert.equal(
			await button( 'Success' ).getAttribute( 'aria-pressed' ),
			'true'
		);
		const visitor = await browser.newPage( {
			viewport: { width: 1366, height: 700 },
		} );
		await visitor.goto(
			await editor.evaluate( () => oxilayConfig.canvas )
		);
		const publicWidget = visitor.locator(
			'[data-widget="agency-callout"]'
		);
		const publicMessage = publicWidget.locator( '[data-part=message]' );
		assert.equal( await publicMessage.innerText(), 'Customer handover' );
		assert.equal(
			await publicMessage.evaluate(
				( e ) => getComputedStyle( e ).color
			),
			'rgb(119, 34, 68)'
		);
		await visitor.setViewportSize( { width: 390, height: 700 } );
		assert.equal(
			await publicMessage.evaluate(
				( e ) => getComputedStyle( e ).color
			),
			'rgb(34, 85, 119)'
		);
		await publicWidget
			.getByRole( 'button', { name: 'Close notice' } )
			.click();
		assert.equal( await publicMessage.isVisible(), false );
		assert.deepEqual( errors, [] );
		console.log(
			'External control, conditions, responsive CSS, undo/redo, publish, reopen, frontend assets and ready event passed.'
		);
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
