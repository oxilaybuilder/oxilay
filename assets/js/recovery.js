/* Private, per-document recovery. A tab only clears the copy it owns. */
window.OxilayRecovery = class OxilayRecovery {
	constructor( config ) {
		this.scope = JSON.stringify( [
			config.siteKey,
			config.userId,
			config.id,
		] );
		this.id = Array.from(
			crypto.getRandomValues( new Uint32Array( 4 ) )
		).join( '-' );
		// Active tabs own their work. Offer copies of abandoned tabs only.
		this.lock = 'oxilay:' + this.id;
		if ( navigator.locks?.query ) {
			const hold = () =>
				navigator.locks
					.request(
						this.lock,
						() =>
							new Promise( ( resolve ) => {
								window.addEventListener(
									'pagehide',
									() => resolve(),
									{ once: true }
								);
							} )
					)
					.catch( () => {} );
			hold();
			window.addEventListener( 'pageshow', ( e ) => {
				if ( e.persisted ) {
					hold();
				}
			} );
		}
	}
	open() {
		if ( ! this.connection ) {
			this.connection = new Promise( ( resolve, reject ) => {
				const request = indexedDB.open( 'oxilay-recovery', 1 );
				request.onupgradeneeded = () => {
					const copies = request.result.createObjectStore( 'copies', {
						keyPath: 'id',
					} );
					copies.createIndex( 'scope', 'scope' );
					copies.createIndex( 'time', 'time' );
				};
				request.onsuccess = () => resolve( request.result );
				request.onerror = request.onblocked = () =>
					reject( new Error( 'Local recovery is unavailable.' ) );
			} );
		}
		return this.connection;
	}
	async run( action ) {
		const db = await this.open();
		return new Promise( ( resolve, reject ) => {
			const transaction = db.transaction( 'copies', 'readwrite' );
			const request = action( transaction.objectStore( 'copies' ) );
			transaction.oncomplete = () => resolve( request.result );
			transaction.onabort = () => reject( transaction.error );
		} );
	}
	async list() {
		const records = await this.run( ( store ) => {
			const expired = store
				.index( 'time' )
				.openCursor(
					IDBKeyRange.upperBound( Date.now() - 7 * 86400000 )
				);
			expired.onsuccess = () => {
				const item = expired.result;
				if ( item ) {
					item.delete();
					item.continue();
				}
			};
			return store.index( 'scope' ).getAll( this.scope );
		} );
		const active = new Set();
		if ( navigator.locks?.query ) {
			try {
				for ( const lock of ( await navigator.locks.query() ).held ) {
					active.add( lock.name );
				}
			} catch {}
		}
		return records
			.filter(
				( r ) =>
					r.id !== this.id &&
					! active.has( 'oxilay:' + r.id ) &&
					r.time > Date.now() - 7 * 86400000
			)
			.sort( ( a, b ) => b.time - a.time );
	}
	write( data ) {
		if ( ! data ) {
			return this.remove( this.id );
		}
		return this.run( ( store ) =>
			store.put( {
				...data,
				id: this.id,
				scope: this.scope,
				time: Date.now(),
			} )
		);
	}
	remove( id ) {
		return this.run( ( store ) => store.delete( id ) );
	}
};

// A rejected REST nonce can be refreshed while the login cookie is still valid.
// Never replay an ambiguous publication after a transport failure.
window.oxilayApi = function ( config ) {
	let renewal;
	async function renew() {
		const response = await fetch( config.sessionEndpoint, {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'X-Oxilay-Session': 'refresh' },
			signal: AbortSignal.timeout( 12000 ),
			body: new URLSearchParams( {
				action: 'oxilay_editor_session',
				document: config.id,
				user: config.userId,
				sessionNonce: config.sessionNonce,
			} ),
		} );
		if ( ! response.ok ) {
			return false;
		}
		const result = await response.json();
		if ( ! result?.success || ! result.data?.nonce ) {
			return false;
		}
		config.nonce = result.data.nonce;
		config.sessionNonce = result.data.sessionNonce;
		config.previewToken = result.data.previewToken;
		return true;
	}
	async function api( url, data, retry = true ) {
		const response = await fetch( url, {
			method: data ? 'POST' : 'GET',
			credentials: 'same-origin',
			cache: 'no-store',
			signal: AbortSignal.timeout( 30000 ),
			headers: {
				'Content-Type': 'application/json',
				'X-WP-Nonce': config.nonce,
			},
			body: data && JSON.stringify( data ),
		} );
		const result = await response.json().catch( () => null );
		if (
			result?.code === 'rest_cookie_invalid_nonce' ||
			response.status === 401
		) {
			if ( retry ) {
				renewal ??= renew().finally( () => {
					renewal = null;
				} );
				if ( await renewal ) {
					return api( url, data, false );
				}
			}
			throw Object.assign(
				Error( 'Sign in again with the same WordPress account.' ),
				{ code: 'session' }
			);
		}
		if ( ! response.ok || result === null ) {
			throw Object.assign(
				Error(
					result?.message ||
						'WordPress did not return a valid response.'
				),
				{ code: result?.code, status: response.status }
			);
		}
		return result;
	}
	return api;
};
