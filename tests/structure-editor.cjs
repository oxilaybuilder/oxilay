// Requires a blank, published test page. Publishes the resulting tree.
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
	const page = await browser.newPage( {
		storageState: OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 860 },
	} );
	page.setDefaultTimeout( 7000 );
	page.setDefaultNavigationTimeout( 45000 );
	const origin = new URL( OXILAY_EDITOR_URL ).origin;
	await page.route( '**/*', ( r ) =>
		r
			.request()
			.url()
			.startsWith( origin + '/' ) &&
		! ( OXILAY_ENGINE === 'js' && r.request().url().includes( '.wasm' ) )
			? r.continue()
			: r.abort()
	);
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const shot = ( name ) =>
		OXILAY_SHOTS &&
		page.screenshot( { path: OXILAY_SHOTS + '/' + name + '.png' } );
	const frame = page.frameLocator( '.oxilay-stage iframe:visible' );
	const root = frame.locator( '#oxilay-root' );
	const row = ( id ) => page.locator( '[data-node="' + id + '"]' );
	const toggle = ( id ) =>
		row( id ).locator( '..' ).locator( ':scope > .oxilay-tree-toggle' );
	const order = async ( locator, expected ) =>
		assert.deepEqual(
			await locator
				.locator( ':scope > [data-oxilay-node]' )
				.evaluateAll( ( all ) =>
					all.map( ( e ) => e.dataset.oxilayNode )
				),
			expected
		);
	async function drag( from, to, edge = 'inside', name ) {
		const src = await row( from ).boundingBox();
		const dst = await to.boundingBox();
		const x = dst.x + dst.width / 2,
			y =
				dst.y +
				( edge === 'before'
					? 4
					: edge === 'after'
					? dst.height - 4
					: dst.height / 2 );
		await page.mouse.move( src.x + src.width / 2, src.y + src.height / 2 );
		await page.mouse.down();
		await page.mouse.move( x, y, { steps: 12 } );
		await page.mouse.move( x + 1, y );
		assert.equal( await to.getAttribute( 'data-drop' ), edge );
		if ( name ) await shot( name );
		await page.mouse.up();
	}
	try {
		await page.goto( OXILAY_EDITOR_URL );
		await page
			.locator(
				'#oxilay-editor[data-engine="' +
					( OXILAY_ENGINE === 'js' ? 'js' : 'wasm' ) +
					'"]'
			)
			.waitFor();
		assert.equal( await root.locator( '[data-widget]' ).count(), 0 );
		for ( const name of [
			'Heading',
			'Button',
			'Container',
			'Container',
		] ) {
			await btn( 'Add elements' ).click();
			await btn( name ).click();
		}
		await root.locator( '[data-oxilay-key]' ).nth( 3 ).waitFor();
		await btn( 'Structure' ).click();
		const [ a, b, c, d ] = await page
			.locator( '[data-node]' )
			.evaluateAll( ( rows ) => rows.map( ( r ) => r.dataset.node ) );
		await order( root, [ a, b, c ] );
		assert.equal( await page.locator( '.oxilay-tree-toggle' ).count(), 1 );
		assert.equal(
			await toggle( d ).count(),
			0,
			'Empty containers have no toggle'
		);
		assert.equal(
			await toggle( a ).count(),
			0,
			'Leaf widgets have no toggle'
		);
		await toggle( c ).click();
		assert.equal(
			await toggle( c ).getAttribute( 'aria-expanded' ),
			'false'
		);
		assert.equal( await row( d ).isVisible(), false );
		assert.equal(
			await root.locator( '[data-oxilay-node="' + d + '"]' ).isVisible(),
			true
		);
		await shot( 'structure-folded' );
		await btn( 'Add elements' ).click();
		await btn( 'Structure' ).click();
		assert.equal(
			await row( d ).isVisible(),
			false,
			'Remember folds when the panel changes'
		);
		await drag( b, row( a ), 'before', 'structure-sort' );
		await order( root, [ b, a, c ] );
		await drag( b, row( c ), 'after' );
		await order( root, [ a, c, b ] );
		assert.equal(
			await row( d ).isVisible(),
			false,
			'Sibling moves preserve folds'
		);
		await drag( a, row( c ), 'inside', 'structure-inside' );
		assert.equal(
			await toggle( c ).getAttribute( 'aria-expanded' ),
			'true',
			'Reveal moved item'
		);
		assert.equal( await row( a ).isVisible(), true );
		const child = ( id ) =>
			root.locator( '[data-oxilay-node="' + id + '"]' );
		await order( child( c ), [ d, a ] );
		await drag( b, row( d ) );
		await order( child( d ), [ b ] );
		await toggle( d ).press( 'ArrowLeft' );
		await toggle( c ).press( 'Enter' );
		assert.equal( await row( d ).isVisible(), false );
		await toggle( c ).press( 'ArrowRight' );
		assert.equal( await row( d ).isVisible(), true );
		assert.equal(
			await row( b ).isVisible(),
			false,
			'Nested fold is independent'
		);
		await shot( 'structure-nested-fold' );
		await toggle( d ).press( 'Space' );
		assert.equal( await row( b ).isVisible(), true );
		await drag( c, row( d ), null );
		await order( child( c ), [ d, a ] );
		await drag( d, page.locator( '.oxilay-tree-end' ) );
		await order( root, [ c, d ] );
		await btn( 'Undo' ).click();
		await order( child( c ), [ d, a ] );
		await btn( 'Redo' ).click();
		await order( root, [ c, d ] );
		await btn( 'Collapse all' ).click();
		assert.equal( await row( a ).isVisible(), false );
		assert.equal( await row( b ).isVisible(), false );
		await btn( 'Expand all' ).click();
		await row( c ).click( { button: 'right' } );
		await btn( 'Rename' ).click();
		await page.getByLabel( 'Element name' ).fill( 'Hero section' );
		await page.getByLabel( 'Element name' ).press( 'Enter' );
		assert.equal( await row( c ).textContent(), 'Hero section' );
		await btn( 'Undo' ).click();
		assert.notEqual( await row( c ).textContent(), 'Hero section' );
		await btn( 'Redo' ).click();
		const splitter = page.getByRole( 'separator', {
			name: 'Sidebar width',
		} );
		await splitter.press( 'ArrowRight' );
		assert.equal( await splitter.getAttribute( 'aria-valuenow' ), '336' );
		await shot( 'structure' );
		await page.keyboard.press( 'Control+k' );
		await page.getByLabel( 'Find in editor' ).fill( 'Hero section' );
		await shot( 'finder' );
		await page.keyboard.press( 'Enter' );
		await btn( 'Edit Flex Container' ).waitFor();
		await btn( 'Save changes' ).click();
		await page.getByText( 'Published', { exact: true } ).waitFor();
		await page.reload();
		await child( b ).waitFor();
		await order( root, [ c, d ] );
		await order( child( c ), [ a ] );
		await order( child( d ), [ b ] );
		await btn( 'Structure' ).click();
		assert.equal( await row( c ).textContent(), 'Hero section' );
		assert.equal( await splitter.getAttribute( 'aria-valuenow' ), '336' );
		await toggle( c ).click();
		assert.equal( await row( a ).isVisible(), false );
		assert.ok(
			await btn( 'Undo' ).isDisabled(),
			'Folding does not change history'
		);
		assert.ok(
			await btn( 'Save changes' ).isDisabled(),
			'Folding does not dirty the document'
		);
		assert.deepEqual( errors, [] );
		console.log(
			'Structure folds, keyboard, before, after, nested containers, cycle rejection, page level, undo/redo and save passed.'
		);
	} catch ( e ) {
		await shot( 'structure-error' );
		throw e;
	} finally {
		await browser.close();
	}
} )().catch( ( e ) => {
	console.error( e );
	process.exitCode = 1;
} );
