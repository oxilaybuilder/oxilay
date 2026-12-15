/* global ajaxurl */
( () => {
	const root = document.getElementById( 'oxilay-admin' );
	if ( ! root ) {
		return;
	}
	const mode = window.matchMedia( '(prefers-color-scheme: dark)' );
	const modes = root.querySelectorAll( '[data-mode]' );
	let chosen = root.dataset.theme;
	function sync() {
		const preferred = mode.matches ? 'dark' : 'light';
		root.dataset.theme = chosen === 'auto' ? preferred : chosen;
		for ( const button of modes ) {
			button.setAttribute(
				'aria-pressed',
				String( button.dataset.mode === chosen )
			);
		}
	}
	mode.addEventListener( 'change', sync );
	sync();
	for ( const button of modes ) {
		button.addEventListener( 'click', async () => {
			const previous = chosen;
			const error = root.querySelector( '.ox-theme-error' );
			error.hidden = true;
			chosen = button.dataset.mode;
			sync();
			modes.forEach( ( el ) => {
				el.disabled = true;
			} );
			try {
				const response = await window.fetch( ajaxurl, {
					method: 'POST',
					body: new URLSearchParams( {
						action: 'oxilay_appearance',
						nonce: root.querySelector( '.ox-theme' ).dataset.nonce,
						appearance: chosen,
					} ),
				} );
				if ( ! response.ok || ! ( await response.json() ).success ) {
					throw new Error();
				}
				const radio = root.querySelector(
					'input[name=appearance][value="' + chosen + '"]'
				);
				if ( radio ) {
					radio.checked = true;
				}
			} catch {
				chosen = previous;
				sync();
				error.hidden = false;
			} finally {
				modes.forEach( ( el ) => {
					el.disabled = false;
				} );
			}
		} );
	}
	const fold = root.querySelector( '[data-fold]' );
	if ( fold ) {
		const branches = Array.from(
			root.querySelectorAll( '.ox-branches details' )
		);
		const refresh = () => {
			fold.textContent = branches.some( ( el ) => el.open )
				? fold.dataset.collapse
				: fold.dataset.expand;
		};
		fold.addEventListener( 'click', () => {
			const open = ! branches.some( ( el ) => el.open );
			branches.forEach( ( el ) => {
				el.open = open;
			} );
			refresh();
		} );
		branches.forEach( ( el ) => el.addEventListener( 'toggle', refresh ) );
	}
	const dialog = root.querySelector( '#ox-create' );
	for ( const button of root.querySelectorAll( '[data-create]' ) ) {
		button.addEventListener( 'click', () => {
			const locationField = dialog.querySelector(
				'select[name=location]'
			);
			if ( locationField ) {
				locationField.value =
					button.dataset.create ||
					locationField.querySelector( '[selected]' )?.value ||
					'header';
			}
			dialog.showModal();
		} );
	}
	dialog
		?.querySelector( '[data-close]' )
		.addEventListener( 'click', () => dialog.close() );
	const confirmation = root.querySelector( '#ox-confirm' );
	for ( const form of root.querySelectorAll( '[data-confirm]' ) ) {
		form.addEventListener( 'submit', ( event ) => {
			event.preventDefault();
			confirmation.returnValue = '';
			confirmation.querySelector( 'p' ).textContent =
				form.dataset.confirm;
			confirmation.addEventListener(
				'close',
				() => {
					if ( confirmation.returnValue === 'confirm' ) {
						form.submit();
					}
				},
				{ once: true }
			);
			confirmation.showModal();
		} );
	}
	const run = root.querySelector( '[data-run]' );
	async function check( output ) {
		const { check: name, url } = output.dataset;
		const controller = new AbortController();
		const timer = setTimeout( () => controller.abort(), 12000 );
		output.value = '…';
		output.className = '';
		let ok = false;
		try {
			const api = name === 'REST API';
			const response = await window.fetch( url, {
				signal: controller.signal,
				cache: 'no-store',
				credentials: 'same-origin',
				redirect: 'error',
				headers: api ? { 'X-WP-Nonce': run.dataset.nonce } : {},
			} );
			if ( response.ok ) {
				if ( api ) {
					const data = await response.json();
					ok = data.namespace === 'oxilay/v1' && !! data.routes;
				} else if ( name === 'WASM' ) {
					ok = window.WebAssembly?.validate(
						await response.arrayBuffer()
					);
				} else {
					const source = await response.text();
					ok =
						source.includes( '#oxilay-editor' ) &&
						! source.trimStart().startsWith( '<' );
				}
			}
		} catch {
			ok = false;
		} finally {
			clearTimeout( timer );
			output.value = ok ? run.dataset.pass : run.dataset.fail;
			output.className = ok ? 'ox-live' : 'ox-warn';
		}
	}
	run?.addEventListener( 'click', async () => {
		run.disabled = true;
		try {
			await Promise.all(
				Array.from( root.querySelectorAll( '[data-check]' ), check )
			);
		} finally {
			run.disabled = false;
		}
	} );
} )();
