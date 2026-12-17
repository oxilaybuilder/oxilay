// Run on a disposable WordPress test page. This scan excludes the theme iframe.
const assert = require( 'node:assert/strict' );
const { chromium } = require( 'playwright' );
const {
	OXILAY_BROWSER,
	OXILAY_EDITOR_URL,
	OXILAY_STORAGE_STATE,
	OXILAY_DESIGN_TEST,
} = process.env;
assert.equal( OXILAY_DESIGN_TEST, '1' );
( async () => {
	const browser = await chromium.launch( { executablePath: OXILAY_BROWSER } );
	try {
		const page = await browser.newPage( {
			storageState: OXILAY_STORAGE_STATE,
			viewport: { width: 1440, height: 900 },
		} );
		page.setDefaultTimeout( 15000 );
		const origin = new URL( OXILAY_EDITOR_URL ).origin;
		await page.route( '**/*', ( route ) =>
			route
				.request()
				.url()
				.startsWith( origin + '/' )
				? route.continue()
				: route.abort()
		);
		await page.goto( OXILAY_EDITOR_URL );
		const button = ( name ) =>
			page.getByRole( 'button', { name, exact: true } );
		await button( 'Heading' ).waitFor();
		await page.addScriptTag( {
			path: require.resolve( 'axe-core/axe.min.js' ),
		} );
		let findings = 0;
		async function scan( name ) {
			for ( const theme of [ 'light', 'dark' ] ) {
				const issues = await page.evaluate( async ( mode ) => {
					document.getElementById( 'oxilay-editor' ).dataset.theme =
						mode;
					await document.fonts.ready;
					await new Promise( ( resolve ) =>
						requestAnimationFrame( () =>
							requestAnimationFrame( resolve )
						)
					);
					const results = await window.axe.run( '#oxilay-editor', {
						iframes: false,
						runOnly: {
							type: 'tag',
							values: [
								'wcag2a',
								'wcag2aa',
								'wcag21a',
								'wcag21aa',
							],
						},
					} );
					return results.violations.map( ( issue ) => [
						issue.id,
						issue.nodes.length,
						...issue.nodes.map( ( node ) => [
							node.target.join( ' ' ),
							node.failureSummary,
						] ),
					] );
				}, theme );
				console.log( JSON.stringify( { name, theme, issues } ) );
				findings += issues.length;
			}
		}
		await scan( 'Elements' );
		await button( 'Heading' ).click();
		await button( 'Style' ).click();
		await button( 'Color picker' ).click();
		await page
			.getByLabel( 'Color format', { exact: true } )
			.selectOption( 'hsl' );
		await scan( 'Style and picker' );
		await page.keyboard.press( 'Escape' );
		await button( 'Edit Typography' ).click();
		await page
			.getByRole( 'combobox', { name: 'Font family', exact: true } )
			.click();
		await page
			.getByRole( 'option', { name: 'ABeeZee Google', exact: true } )
			.waitFor();
		await scan( 'Font picker' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );
		await page.getByLabel( 'Oxilay menu', { exact: true } ).click();
		await button( 'Site Settings' ).click();
		await scan( 'Site Settings' );
		assert.equal( findings, 0 );
	} finally {
		await browser.close();
	}
} )().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
