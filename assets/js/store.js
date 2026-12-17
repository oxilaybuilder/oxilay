/* A view index mirrors the Rust tree. Only commands cross the WASM boundary during edits. */
window.OxilayStore = class OxilayStore {
	constructor( blocks, settings = null, rules = [] ) {
		this.settings = structuredClone( settings );
		this.rules = structuredClone( rules );
		this.blocks = blocks;
		this.index = new Map();
		this.undoStack = [];
		this.redoStack = [];
		this.validateTree( blocks );
		this.indexNodes( blocks, null );
	}
	validateTree( nodes, depth = 0, seen = new Set(), adding = false ) {
		if ( ! Array.isArray( nodes ) || ( nodes.length && depth > 40 ) ) {
			throw Error( 'Invalid container or too many nesting levels.' );
		}
		for ( const node of nodes ) {
			if (
				typeof node?.id !== 'string' ||
				! /^[a-zA-Z0-9_-]{1,100}$/.test( node.id ) ||
				seen.has( node.id ) ||
				( adding && this.index.has( node.id ) )
			) {
				throw Error( 'Invalid or duplicate element ID.' );
			}
			seen.add( node.id );
			// Local recovery and pre-0.21 history entries may predate panel containers.
			if (
				node.type === 'tabs' &&
				node.children === undefined &&
				Array.isArray( node.props?.items )
			) {
				node.children = node.props.items.map( ( item, index ) => ( {
					type: 'container',
					id:
						'panel-' +
						node.id.slice( 0, 60 ) +
						'-' +
						index +
						'-' +
						Math.random().toString( 36 ).slice( 2 ),
					props: {},
					style: {},
					children: [],
					cssId: '',
					className: '',
				} ) );
			}
			if (
				node.type === 'tabs' &&
				( ! Array.isArray( node.children ) ||
					node.children.length !== node.props.items.length ||
					node.children.some(
						( panel ) => panel.type !== 'container'
					) )
			) {
				throw Error( 'Each tab requires its own panel.' );
			}
			if ( node.type === 'container' || node.type === 'tabs' ) {
				this.validateTree( node.children, depth + 1, seen, adding );
			} else if ( node.children !== undefined ) {
				throw Error( 'Only containers can have children.' );
			}
		}
	}
	indexNodes( nodes, parent ) {
		for ( const node of nodes ) {
			this.index.set( node.id, { node, parent } );
			if ( node.children ) {
				this.indexNodes( node.children, node.id );
			}
		}
	}
	list( parent ) {
		if ( parent === null || parent === undefined ) {
			return this.blocks;
		}
		const list = this.index.get( parent )?.node.children;
		if ( ! list ) {
			throw Error( 'Choose a container.' );
		}
		return list;
	}
	async loadWasm( url ) {
		const response = await fetch( url, {
			signal: AbortSignal.timeout( 10000 ),
		} );
		if ( ! response.ok ) {
			throw Error( 'WASM unavailable' );
		}
		const result = await WebAssembly.instantiate(
			await response.arrayBuffer()
		);
		this.engine = result.instance.exports;
		this.encoder = new TextEncoder();
		this.decoder = new TextDecoder();
		this.call( 0, this.blocks );
		this.call( 3, this.settings );
	}
	call( action, value ) {
		const bytes = this.encoder.encode( JSON.stringify( value ) );
		const ptr = this.engine.input( bytes.length );
		new Uint8Array( this.engine.memory.buffer, ptr, bytes.length ).set(
			bytes
		);
		const length = this.engine.execute( action );
		const result = this.decoder.decode(
			new Uint8Array(
				this.engine.memory.buffer,
				this.engine.output(),
				length
			)
		);
		if ( action !== 2 && action !== 4 && result ) {
			throw Error( result );
		}
		return result;
	}
	// Commands are validated against the mirror first. Discard the whole
	// instance on a trap, even when the engine already mutated its memory.
	execute( action, value ) {
		if ( ! this.engine ) {
			return;
		}
		try {
			const result = this.call( action, value );
			if ( action === 2 || action === 4 ) {
				const decoded = JSON.parse( result );
				if (
					action === 2 &&
					( ! Array.isArray( decoded ) ||
						decoded.length !== this.blocks.length )
				) {
					throw Error( 'Incomplete document snapshot.' );
				}
				if (
					action === 4 &&
					Boolean( decoded ) !== Boolean( this.settings )
				) {
					throw Error( 'Incomplete page settings.' );
				}
				return decoded;
			}
		} catch ( error ) {
			this.engine = null;
			this.onFallback?.( error );
		}
	}
	document() {
		return {
			version: 2,
			blocks: this.execute( 2, null ) ?? structuredClone( this.blocks ),
		};
	}
	pageSettings() {
		return this.execute( 4, null ) ?? structuredClone( this.settings );
	}
	apply( c ) {
		if ( c.op === 'panels' ) {
			const entry = this.index.get( c.id );
			if ( entry?.node.type !== 'tabs' ) {
				throw Error( 'Tabs missing.' );
			}
			const next = {
				...entry.node,
				props: c.props,
				children: c.children,
			};
			const owned = new Set();
			this.validateTree( [ entry.node ], 0, owned );
			const seen = new Set();
			let depth = 0;
			for (
				let id = entry.parent;
				id;
				id = this.index.get( id ).parent
			) {
				depth++;
			}
			this.validateTree( [ next ], depth, seen );
			for ( const id of seen ) {
				if ( this.index.has( id ) && ! owned.has( id ) ) {
					throw Error( 'Duplicate panel ID.' );
				}
			}
			const position = this.apply( { op: 'remove', id: c.id } );
			this.apply( { ...position, block: next } );
			return {
				op: 'panels',
				id: c.id,
				props: entry.node.props,
				children: entry.node.children,
			};
		}
		if ( c.op === 'rules' ) {
			const previous = this.rules;
			this.rules = structuredClone( c.value );
			return { op: 'rules', value: previous };
		}
		if ( c.op === 'replace' ) {
			const previous = {
				document: this.document(),
				settings: this.pageSettings(),
				rules: this.rules,
			};
			const { document, settings, rules } = structuredClone( c.value );
			if (
				! Array.isArray( document?.blocks ) ||
				Boolean( settings ) !== Boolean( this.settings ) ||
				! Array.isArray( rules )
			) {
				throw Error( 'Invalid version for this document.' );
			}
			const replacement = new window.OxilayStore(
				document.blocks,
				settings,
				rules
			);
			this.execute( 0, document.blocks );
			this.execute( 3, settings );
			this.blocks = replacement.blocks;
			this.index = replacement.index;
			this.rules = replacement.rules;
			this.settings = replacement.settings;
			return { op: 'replace', value: previous };
		}
		if ( c.op === 'page' ) {
			if ( ! this.settings || ! Object.hasOwn( this.settings, c.key ) ) {
				throw Error( 'Unknown page setting.' );
			}
			const previous = this.settings[ c.key ];
			if ( this.engine ) {
				this.execute( 1, c );
			}
			this.settings[ c.key ] = c.value;
			return { ...c, value: previous };
		}
		if (
			! [ 'set', 'add', 'move', 'remove' ].includes( c.op ) ||
			( c.op === 'set' &&
				! [ 'props', 'style', 'className', 'cssId', 'name' ].includes(
					c.key
				) )
		) {
			throw Error( 'Unsupported editor command.' );
		}
		const found = c.op === 'add' ? null : this.index.get( c.id );
		const node = c.op === 'add' ? c.block : found?.node;
		if ( ! node ) {
			throw Error( 'Element missing.' );
		}
		if (
			( [ 'remove', 'move' ].includes( c.op ) &&
				this.index.get( found.parent )?.node.type === 'tabs' ) ||
			( [ 'add', 'move' ].includes( c.op ) &&
				this.index.get( c.parent )?.node.type === 'tabs' )
		) {
			throw Error(
				'Manage tab panels from Tabs → Content. Drop elements inside a panel.'
			);
		}
		const oldList = found && this.list( found.parent );
		const oldIndex = found ? oldList.indexOf( node ) : -1;
		const previous = found && {
			parent: found.parent,
			before: oldList[ oldIndex + 1 ]?.id ?? null,
		};
		let target;
		if ( [ 'move', 'add' ].includes( c.op ) ) {
			target = this.list( c.parent );
			if ( c.before && ! target.some( ( n ) => n.id === c.before ) ) {
				throw Error( 'Invalid drop position.' );
			}
			let depth = 0;
			for ( let id = c.parent; id; id = this.index.get( id )?.parent ) {
				depth++;
				if ( id === node.id ) {
					throw Error( 'Cannot move a container inside itself.' );
				}
			}
			if ( c.op === 'add' || found.parent !== c.parent ) {
				this.validateTree( [ node ], depth, new Set(), c.op === 'add' );
			}
		}
		if ( this.engine ) {
			this.execute( 1, c );
		}
		if ( c.op === 'set' ) {
			const inverse = { ...c, value: node[ c.key ] ?? '' };
			node[ c.key ] = c.value;
			return inverse;
		}
		if ( c.op === 'remove' ) {
			oldList.splice( oldIndex, 1 );
			const removeIndex = ( n ) => {
				this.index.delete( n.id );
				n.children?.forEach( removeIndex );
			};
			removeIndex( node );
			return { op: 'add', block: node, ...previous };
		}
		if ( c.op === 'move' && c.before === node.id ) {
			return { ...c, ...previous };
		}
		if ( c.op === 'move' ) {
			oldList.splice( oldIndex, 1 );
		}
		target.splice(
			c.before
				? target.findIndex( ( n ) => n.id === c.before )
				: target.length,
			0,
			node
		);
		if ( c.op === 'move' ) {
			found.parent = c.parent;
		} else {
			this.indexNodes( [ node ], c.parent );
		}
		return c.op === 'move'
			? { ...c, ...previous }
			: { op: 'remove', id: node.id };
	}
	edit( command, merge = false ) {
		const reverse = this.apply( command );
		const last = this.undoStack.at( -1 );
		if (
			! merge ||
			! last ||
			last.op !== reverse.op ||
			last.id !== reverse.id ||
			last.key !== reverse.key
		) {
			this.undoStack.push( reverse );
		}
		if ( this.undoStack.length > 200 ) {
			this.undoStack.shift();
		}
		this.redoStack.length = 0;
		return command;
	}
	history( redo ) {
		const from = redo ? this.redoStack : this.undoStack;
		if ( ! from.length ) {
			return;
		}
		const command = from[ from.length - 1 ];
		const inverse = this.apply( command );
		from.pop();
		( redo ? this.undoStack : this.redoStack ).push( inverse );
		return command;
	}
};
