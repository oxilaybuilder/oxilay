const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );

global.window = {};
require( '../assets/js/store.js' );
const wasm = fs.readFileSync(
	path.join( __dirname, '../assets/wasm/oxilay_core.wasm' )
);

for ( const engine of [ 'JavaScript', 'Rust/WASM' ] ) {
	test(
		engine + ' preserves nested documents across moves, undo and redo',
		async () => {
			const group = ( id, children ) => ( {
				id,
				type: 'container',
				props: {},
				style: {},
				children,
			} );
			const button = {
				id: 'button',
				type: 'button',
				props: { text: 'Contact' },
				style: {},
				name: '',
			};
			const original = [
				group( 'first', [ button ] ),
				group( 'second', [ group( 'nested', [] ) ] ),
			];
			const store = new window.OxilayStore( structuredClone( original ), {
				layout: 'theme',
			} );
			if ( engine === 'Rust/WASM' ) {
				const result = await WebAssembly.instantiate( wasm );
				store.engine = result.instance.exports;
				store.encoder = new TextEncoder();
				store.decoder = new TextDecoder();
				store.call( 0, store.blocks );
				store.call( 3, store.settings );
			}
			const one = group( 'panel-one', [] );
			const two = group( 'panel-two', [] );
			const tabs = {
				id: 'tabs',
				type: 'tabs',
				props: { items: [ { title: 'First' }, { title: 'Second' } ] },
				children: [ one, two ],
			};
			const commands = [
				{ op: 'page', key: 'layout', value: 'canvas' },
				{
					op: 'rules',
					value: [ { mode: 'include', target: 'all', id: 0 } ],
				},
				{
					op: 'replace',
					value: {
						document: { blocks: structuredClone( original ) },
						settings: { layout: 'canvas' },
						rules: [],
					},
				},
				{
					op: 'set',
					id: 'button',
					key: 'name',
					value: 'Contact button',
				},
				{ op: 'add', block: tabs, parent: 'first', before: null },
				{ op: 'move', id: 'button', parent: 'panel-two', before: null },
				{
					op: 'panels',
					id: 'tabs',
					props: {
						items: [ { title: 'Second' }, { title: 'First' } ],
					},
					children: [ two, one ],
				},
				{ op: 'move', id: 'button', parent: 'nested', before: null },
				{
					op: 'set',
					id: 'button',
					key: 'style',
					value: { mobile: { root: { normal: { order: '1' } } } },
				},
				{ op: 'remove', id: 'second' },
				{
					op: 'add',
					parent: null,
					before: 'first',
					block: group( 'third', [] ),
				},
			];
			for ( const command of commands ) {
				store.edit( command );
				assert.deepEqual( store.document().blocks, store.blocks );
			}
			const edited = store.document();
			commands.forEach( () => store.history( false ) );
			assert.deepEqual( store.document().blocks, original );
			assert.equal( store.pageSettings().layout, 'theme' );
			assert.throws( () =>
				store.edit( { op: 'move', id: 'second', parent: 'nested' } )
			);
			assert.throws( () =>
				store.edit( {
					op: 'move',
					id: 'button',
					parent: null,
					before: 'missing',
				} )
			);
			assert.deepEqual( store.document().blocks, original );
			commands.forEach( () => store.history( true ) );
			assert.deepEqual( store.document(), edited );
			assert.throws( () =>
				store.edit( { op: 'remove', id: 'panel-one' } )
			);
			assert.throws( () =>
				store.edit( {
					op: 'add',
					parent: 'tabs',
					block: group( 'extra', [] ),
				} )
			);
			assert.deepEqual( store.document(), edited );
			if ( engine === 'Rust/WASM' ) assert.ok( store.engine );
			assert.equal( store.pageSettings().layout, 'canvas' );
		}
	);
}

test( 'A trap after a WASM mutation keeps the edit exactly once and preserves undo', async () => {
	const store = new window.OxilayStore( [] );
	const result = await WebAssembly.instantiate( wasm );
	const exports = result.instance.exports;
	store.engine = exports;
	store.encoder = new TextEncoder();
	store.decoder = new TextDecoder();
	store.call( 0, [] );
	const block = ( id ) => ( {
		type: 'heading',
		id,
		props: { text: id },
		style: {},
	} );
	store.edit( { op: 'add', block: block( 'first' ), parent: null } );
	let switches = 0;
	store.onFallback = () => switches++;
	store.engine = {
		...exports,
		execute( action ) {
			exports.execute( action );
			throw new WebAssembly.RuntimeError( 'test interruption' );
		},
	};
	store.edit( { op: 'add', block: block( 'second' ), parent: null } );
	assert.equal( store.engine, null );
	assert.equal( switches, 1 );
	assert.deepEqual(
		store.document().blocks.map( ( n ) => n.id ),
		[ 'first', 'second' ]
	);
	store.history( false );
	store.history( false );
	assert.deepEqual( store.document().blocks, [] );
	store.history( true );
	store.history( true );
	assert.deepEqual(
		store.document().blocks.map( ( n ) => n.id ),
		[ 'first', 'second' ]
	);
} );

test( 'Interrupted snapshot reads use the complete editable tree', () => {
	const blocks = [
		{ type: 'heading', id: 'sample', props: { text: 'Saved' }, style: {} },
	];
	const store = new window.OxilayStore( blocks );
	store.engine = {};
	store.call = () => '[]';
	assert.deepEqual( store.document().blocks, blocks );
	assert.equal( store.engine, null );
} );

test( 'Reject invalid nested IDs and unsavable moves before mutating the index', () => {
	const item = { id: 'first', type: 'heading' };
	const store = new window.OxilayStore( [ item ] );
	const group = ( id, children ) => ( { id, type: 'container', children } );
	assert.throws( () =>
		store.edit( { op: 'add', block: group( 'second', [ item ] ) } )
	);
	assert.throws( () =>
		store.edit( { op: 'set', id: 'first', key: 'children', value: [] } )
	);
	assert.equal( store.index.size, 1 );
	let nested = group( 'bottom', [] );
	for ( let i = 0; i < 40; i++ ) nested = group( 'n' + i, [ nested ] );
	store.edit( { op: 'add', block: nested, parent: null } );
	assert.throws( () =>
		store.edit( { op: 'move', id: 'first', parent: 'bottom' } )
	);
	assert.equal( store.index.get( 'first' ).parent, null );
	assert.equal( store.undoStack.length, 1 );
} );
