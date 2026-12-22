/* global ajaxurl */
( () => {
	const { __ } = wp.i18n;
	const root = document.getElementById( 'ox-mcp' );
	if ( ! root ) {
		return;
	}
	const get = ( id ) => document.getElementById( 'om-' + id );
	const endpoint = get( 'endpoint' ).value;
	const form = get( 'create' );
	const key = get( 'key' );
	const revoke = get( 'revoke' );
	const status = ( message ) => {
		get( 'result' ).textContent = message;
	};
	for ( const button of root.querySelectorAll( '[data-copy]' ) ) {
		button.addEventListener( 'click', async () => {
			const field = document.getElementById( button.dataset.copy );
			const value = field.value || field.textContent;
			const label = button.textContent;
			button.disabled = true;
			try {
				await navigator.clipboard.writeText( value );
				button.textContent = __( 'Copied', 'oxilay' );
			} catch {
				if ( field.select ) {
					field.focus();
					field.select();
				} else {
					const range = document.createRange();
					range.selectNodeContents( field );
					field.ownerDocument.defaultView
						.getSelection()
						.removeAllRanges();
					field.ownerDocument.defaultView
						.getSelection()
						.addRange( range );
				}
				button.textContent = __( 'Press Ctrl/Cmd+C', 'oxilay' );
			}
			setTimeout( () => {
				button.textContent = label;
				button.disabled = false;
			}, 1800 );
		} );
	}
	async function manage( operation ) {
		const body = new URLSearchParams( {
			action: 'oxilay_mcp_access',
			nonce: root.dataset.nonce,
			operation,
		} );
		if ( operation === 'create' ) {
			body.set( 'scope', get( 'scope' ).value );
			body.set( 'days', get( 'days' ).value );
		}
		const res = await fetch( ajaxurl, {
			method: 'POST',
			body,
			cache: 'no-store',
		} );
		const reply = await res.json();
		if ( ! res.ok || ! reply.success ) {
			throw new Error( 'Access' );
		}
		return reply.data;
	}
	async function test( existing = false ) {
		const report = existing
			? ( message ) => {
					get( 'check-result' ).textContent = message;
			  }
			: status;
		const value = existing
			? get( 'check-key' )
					.value.trim()
					.replace( /^Bearer +/i, '' )
			: key.value;
		if ( existing ) {
			get( 'check-key' ).value = '';
		}
		if ( ! /^oxm_[a-f0-9]{64}$/.test( value ) ) {
			report(
				__(
					'Enter the MCP key beginning with oxm_. Use the key created on this page.',
					'oxilay'
				)
			);
			return;
		}
		const testButton = get( existing ? 'check-button' : 'test' );
		testButton.disabled = true;
		report( __( 'Checking tools…', 'oxilay' ) );
		try {
			const res = await fetch( endpoint, {
				method: 'POST',
				credentials: 'omit',
				cache: 'no-store',
				redirect: 'error',
				headers: {
					'Content-Type': 'application/json',
					Accept: 'application/json, text/event-stream',
					Authorization: 'Bearer ' + value,
					'MCP-Protocol-Version': '2025-11-25',
				},
				body: JSON.stringify( {
					jsonrpc: '2.0',
					id: 1,
					method: 'tools/list',
					params: {},
				} ),
			} );
			if ( res.status === 401 ) {
				report(
					__(
						'401 · Key rejected. Check for duplicate profiles, an old key or a missing Authorization header.',
						'oxilay'
					)
				);
				return;
			}
			const reply = await res.json();
			if ( ! res.ok || ! reply.result?.tools?.length ) {
				throw new Error( 'Tools' );
			}
			report(
				__(
					'Connection verified. This key can access the MCP tools.',
					'oxilay'
				)
			);
		} catch {
			report(
				__(
					'Could not reach MCP. Check the server URL and Authorization header in Connection help.',
					'oxilay'
				)
			);
		} finally {
			testButton.disabled = false;
		}
	}
	if ( form ) {
		const scope = get( 'scope' );
		scope.addEventListener( 'change', () => {
			for ( const hint of root.querySelectorAll( '[data-scope]' ) ) {
				hint.hidden = scope.value !== hint.dataset.scope;
			}
		} );
		const submit = form.querySelector( 'button' );
		submit.disabled = submit.dataset.enabled !== 'yes';
		scope.dispatchEvent( new Event( 'change' ) );
		form.addEventListener( 'submit', async ( e ) => {
			e.preventDefault();
			if ( submit.disabled ) {
				return;
			}
			submit.disabled = true;
			try {
				const data = await manage( 'create' );
				form.hidden = true;
				get( 'secret' ).hidden = false;
				get( 'state' ).textContent = __( 'MCP key active', 'oxilay' );
				get( 'state' ).dataset.active = 'yes';
				revoke.hidden = false;
				key.value = data.token;
				root.dispatchEvent( new Event( 'oxilay-key-created' ) );
				key.focus();
				test();
			} catch {
				status(
					__(
						'Could not create a key. Refresh to check the current connection.',
						'oxilay'
					)
				);
				submit.disabled = false;
			}
		} );
	}
	get( 'test' ).addEventListener( 'click', () => test() );
	get( 'check-button' )?.addEventListener( 'click', () => test( true ) );
	get( 'done' ).addEventListener( 'click', () => {
		key.value = '';
		window.location.reload();
	} );
	window.addEventListener( 'pagehide', () => {
		key.value = '';
		if ( get( 'check-key' ) ) {
			get( 'check-key' ).value = '';
		}
	} );
	window.addEventListener( 'pageshow', ( e ) => {
		if ( e.persisted ) {
			window.location.reload();
		}
	} );
	const dialog = get( 'confirm' );
	revoke.addEventListener( 'click', () => {
		dialog.returnValue = '';
		dialog.showModal();
	} );
	dialog.addEventListener( 'close', async () => {
		if ( dialog.returnValue !== 'revoke' ) {
			return;
		}
		revoke.disabled = true;
		try {
			await manage( 'revoke' );
			key.value = '';
			window.location.reload();
		} catch {
			status(
				__(
					'Could not verify revocation. Refresh and try again.',
					'oxilay'
				)
			);
			revoke.disabled = false;
		}
	} );
} )();
