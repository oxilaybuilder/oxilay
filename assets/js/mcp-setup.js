/* global ajaxurl */
( () => {
	const root = document.getElementById( 'ox-mcp' );
	if ( ! root ) {
		return;
	}
	const { __ } = wp.i18n;
	const get = ( id ) => document.getElementById( 'om-' + id );
	const endpoint = new URL( get( 'endpoint' ).value ).href;
	const server = get( 'setup' ).dataset.server;
	const tabs = root.querySelectorAll( '[data-client]' );
	const picker =
		window.isSecureContext &&
		typeof window.showOpenFilePicker === 'function';
	const dialog = get( 'local' );
	const response = get( 'response' );
	const install = get( 'install' );
	const launch = get( 'open' );
	const secret = get( 'key' );
	const envHeader = 'Bearer ${env:OXILAY_MCP_KEY}';
	const inputId = server + '-key';
	const inputs = [
		{
			type: 'promptString',
			id: inputId,
			description: 'Oxilay access key',
			password: true,
		},
	];
	const code = {
		type: 'http',
		url: endpoint,
		headers: { Authorization: 'Bearer ${input:' + inputId + '}' },
	};
	const cursor = { url: endpoint, headers: { Authorization: envHeader } };
	const active = () => get( 'state' ).dataset.active === 'yes';
	const ready = () => {
		get( 'ready' ).hidden = active();
		get( 'verify' ).hidden = ! active();
	};
	const json = ( value ) => JSON.stringify( value, null, 2 );
	const toml = ( name, token ) =>
		'[mcp_servers.' +
		name +
		']\nurl = ' +
		JSON.stringify( endpoint ) +
		'\n' +
		( token
			? 'http_headers = { Authorization = "Bearer ' + token + '" }'
			: 'bearer_token_env_var = "OXILAY_MCP_KEY"' );
	let client = 'codex';

	function select( name ) {
		client = name;
		tabs.forEach( ( tab ) =>
			tab.setAttribute(
				'aria-pressed',
				String( tab.dataset.client === name )
			)
		);
		launch.hidden = true;
		launch.removeAttribute( 'href' );
		response.textContent = '';
		install.hidden = true;
		get( 'manual' ).open = name === 'http';
		ready();
		let guide, help, config;
		if ( name === 'codex' ) {
			guide = __(
				'In Codex settings, add a Streamable HTTP server. Paste the URL above. Under Headers, set Authorization to Bearer followed by a space and your key. Save once.',
				'oxilay'
			);
			help = __(
				'Merge into ~/.codex/config.toml. Replace <OXILAY_KEY> only in your private profile. Skip this if the URL already exists.',
				'oxilay'
			);
			config = toml( server, '<OXILAY_KEY>' );
			install.hidden = ! picker || ! active();
			install.textContent = __( 'Add to Codex', 'oxilay' );
		} else if ( name === 'antigravity' || name === 'claude-code' ) {
			const anti = name === 'antigravity';
			guide = anti
				? __(
						'In the Agent panel, open MCP Servers → Manage MCP Servers → View raw config. Add the entry below to your personal configuration, save and refresh the server list.',
						'oxilay'
				  )
				: __(
						'In ~/.claude.json, add the HTTP entry below to your personal mcpServers. Save and check the connection with /mcp.',
						'oxilay'
				  );
			help = __(
				'Merge the oxilay entry into mcpServers. Replace <OXILAY_KEY> locally. Never commit your key to a project.',
				'oxilay'
			);
			config = json( {
				mcpServers: {
					oxilay: {
						...( anti
							? { serverUrl: endpoint }
							: { type: 'http', url: endpoint } ),
						headers: { Authorization: 'Bearer <OXILAY_KEY>' },
					},
				},
			} );
			get( 'manual' ).open = true;
		} else if ( name === 'claude' ) {
			guide = __(
				'For localhost, open the downloaded extension and paste your key. For a public site, go to Settings → Connectors → Add custom connector. Enter the URL, choose API key and send as Authorization: Bearer. Paste just the key.',
				'oxilay'
			);
			install.hidden = ! active();
			install.textContent = __( 'Download for Claude Desktop', 'oxilay' );
			help = __(
				'If the file does not open, use Settings → Extensions → Advanced settings → Install Extension and select oxilay.mcpb. Local extension installation may be restricted by your organization.',
				'oxilay'
			);
			config = endpoint;
		} else if ( name === 'cursor' ) {
			guide = picker
				? __(
						'Choose your personal Cursor profile for automatic setup. If Cursor already has OXILAY_MCP_KEY in its environment, use the direct install link instead.',
						'oxilay'
				  )
				: __(
						'Set OXILAY_MCP_KEY in the environment that starts Cursor. Open the link and confirm the server in Cursor.',
						'oxilay'
				  );
			install.hidden = ! picker || ! active();
			install.textContent = __( 'Add to Cursor', 'oxilay' );
			launch.textContent = __( 'Open in Cursor', 'oxilay' );
			launch.hidden = ! active();
			launch.href =
				'cursor://anysphere.cursor-deeplink/mcp/install?name=' +
				server +
				'&config=' +
				encodeURIComponent( btoa( JSON.stringify( cursor ) ) );
			help = __(
				'The direct install link uses OXILAY_MCP_KEY. For manual setup, merge the server into ~/.cursor/mcp.json.',
				'oxilay'
			);
			config = json( { mcpServers: { oxilay: cursor } } );
		} else if ( name === 'code' ) {
			guide = __(
				'Approve the server in VS Code, start it, and paste your access key in the password prompt. Select your user profile to keep the connection out of your project.',
				'oxilay'
			);
			launch.textContent = __( 'Open in VS Code', 'oxilay' );
			launch.hidden = ! active();
			launch.href =
				'vscode:mcp/install?' +
				encodeURIComponent(
					JSON.stringify( { name: server, ...code, inputs } )
				);
			help = __(
				'If your version does not prompt for the key, merge these inputs and servers into your user mcp.json.',
				'oxilay'
			);
			config = json( { inputs, servers: { oxilay: code } } );
		} else {
			guide = __(
				'Use a client that supports Streamable HTTP and a custom Authorization header.',
				'oxilay'
			);
			help = __(
				'Replace <key> with your access key in the client.',
				'oxilay'
			);
			config = 'Authorization: Bearer <key>';
		}
		launch.classList.toggle( 'ox-primary', install.hidden );
		get( 'guide' ).textContent = guide;
		get( 'instructions' ).textContent = help;
		get( 'config' ).textContent = config;
	}

	tabs.forEach( ( tab ) =>
		tab.addEventListener( 'click', () => select( tab.dataset.client ) )
	);
	root.addEventListener( 'oxilay-key-created', () => select( client ) );
	select( 'codex' );
	launch.addEventListener( 'click', () => {
		response.textContent = __(
			'Confirm in your app. If it does not open, check that it is installed or use manual setup below.',
			'oxilay'
		);
	} );

	async function bundle() {
		const target = get( 'response' );
		install.disabled = true;
		target.textContent = __( 'Preparing extension…', 'oxilay' );
		try {
			const res = await fetch( ajaxurl, {
				method: 'POST',
				cache: 'no-store',
				redirect: 'error',
				body: new URLSearchParams( {
					action: 'oxilay_mcp_bundle',
					nonce: root.dataset.nonce,
				} ),
			} );
			const blob = await res.blob();
			if ( ! res.ok || ( await blob.slice( 0, 2 ).text() ) !== 'PK' ) {
				throw new Error();
			}
			const a = document.createElement( 'a' );
			a.href = URL.createObjectURL( blob );
			a.download = 'oxilay.mcpb';
			a.click();
			setTimeout( () => URL.revokeObjectURL( a.href ), 60000 );
			if ( client === 'claude' ) {
				target.textContent = __(
					'Open oxilay.mcpb in Claude Desktop. See manual setup if your system does not recognize the file.',
					'oxilay'
				);
			}
		} catch {
			if ( client === 'claude' ) {
				target.textContent = __(
					'Could not create the extension. Refresh and check your access key and WordPress temporary directory.',
					'oxilay'
				);
			}
		} finally {
			install.disabled = false;
		}
	}

	const auth = get( 'auth' );
	const provided = get( 'provided' );
	function updateMode() {
		get( 'env' ).hidden = auth.value !== 'env';
		get( 'private' ).hidden = auth.value === 'env';
		get( 'existing' ).hidden = !! secret.value;
		provided.value = '';
		get( 'error' ).textContent = '';
	}
	auth.addEventListener( 'change', updateMode );
	install.addEventListener( 'click', () => {
		if ( ! active() || pick.disabled ) {
			return;
		}
		if ( client === 'claude' ) {
			bundle();
			return;
		}
		get( 'local-title' ).textContent = install.textContent;
		get( 'path' ).textContent =
			client === 'codex' ? '~/.codex/config.toml' : '~/.cursor/mcp.json';
		get( 'file-hint' ).textContent = __(
			'Select this file in your home folder, or create it there if missing. Show hidden files with Ctrl+H on Linux or Command+Shift+period on macOS.',
			'oxilay'
		);
		updateMode();
		dialog.showModal();
	} );
	get( 'cancel' ).addEventListener( 'click', () => dialog.close() );
	dialog.addEventListener( 'close', () => {
		provided.value = '';
	} );
	window.addEventListener( 'pagehide', () => {
		provided.value = '';
	} );

	// Only replace a block previously produced for this exact site. Leave all other tables intact.
	function addToml( source, token ) {
		const eol = source.includes( '\r\n' ) ? '\r\n' : '\n';
		const entry = toml( server, token ).replaceAll( '\n', eol );
		const start = '# Oxilay ' + server + ' begin';
		const end = '# Oxilay ' + server + ' end';
		const block = start + eol + entry + eol + end;
		// A second enabled table for the same endpoint makes clients retry stale credentials.
		const sections = source.split( /(?=^\s*\[)/m );
		for ( const section of sections ) {
			const match = section.match(
				/^\s*\[mcp_servers\.(?:"([^"]+)"|'([^']+)'|([a-zA-Z0-9_-]+))\]\s*(?:#.*)?$/m
			);
			if (
				! match ||
				[ match[ 1 ], match[ 2 ], match[ 3 ] ].includes( server ) ||
				/^\s*enabled\s*=\s*false\s*(?:#.*)?$/m.test( section )
			) {
				continue;
			}
			const url = section.match( /^\s*url\s*=\s*["']([^"']+)["']/m );
			if ( url?.[ 1 ] === endpoint ) {
				throw new Error( 'duplicate' );
			}
		}
		const pos = source.indexOf( start );
		if ( pos >= 0 ) {
			const last = source.indexOf( end, pos );
			const old = source
				.slice( pos + start.length + eol.length, last - eol.length )
				.split( eol );
			if (
				last < 0 ||
				source.indexOf( start, pos + 1 ) >= 0 ||
				old.length !== 3 ||
				old[ 0 ] !== '[mcp_servers.' + server + ']' ||
				old[ 1 ] !== 'url = ' + JSON.stringify( endpoint ) ||
				! /^bearer_token_env_var = "OXILAY_MCP_KEY"$|^http_headers = \{ Authorization = "Bearer oxm_[a-f0-9]{64}" \}$/.test(
					old[ 2 ]
				)
			) {
				throw new Error( 'conflict' );
			}
			return (
				source.slice( 0, pos ) +
				block +
				source.slice( last + end.length )
			);
		}
		if (
			source.includes( server ) ||
			/^\s*mcp_servers\s*=/m.test( source )
		) {
			throw new Error( 'conflict' );
		}
		return source + ( source ? eol + eol : '' ) + block + eol;
	}

	// Keep unsupported JSONC and customized entries untouched.
	function addJson( source, token ) {
		const data = source.trim() ? JSON.parse( source ) : {};
		const object = ( x ) =>
			x && typeof x === 'object' && ! Array.isArray( x );
		if (
			! object( data ) ||
			( 'mcpServers' in data && ! object( data.mcpServers ) )
		) {
			throw new Error( 'format' );
		}
		data.mcpServers ??= {};
		if (
			Object.entries( data.mcpServers ).some(
				( [ name, config ] ) =>
					name !== server &&
					config?.url === endpoint &&
					config.disabled !== true
			)
		) {
			throw new Error( 'duplicate' );
		}
		const old = data.mcpServers[ server ];
		if (
			Object.hasOwn( data.mcpServers, server ) &&
			( ! object( old ) ||
				old.url !== endpoint ||
				Object.keys( old ).length !== 2 ||
				! object( old.headers ) ||
				Object.keys( old.headers ).length !== 1 ||
				( old.headers.Authorization !== envHeader &&
					! /^Bearer oxm_[a-f0-9]{64}$/.test(
						old.headers.Authorization
					) ) )
		) {
			throw new Error( 'conflict' );
		}
		data.mcpServers[ server ] = {
			url: endpoint,
			headers: { Authorization: token ? 'Bearer ' + token : envHeader },
		};
		return json( data ) + '\n';
	}
	async function verify( token ) {
		const res = await fetch( endpoint, {
			method: 'POST',
			credentials: 'omit',
			cache: 'no-store',
			redirect: 'error',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json, text/event-stream',
				Authorization: 'Bearer ' + token,
			},
			body: JSON.stringify( {
				jsonrpc: '2.0',
				method: 'tools/list',
				id: 1,
				params: {},
			} ),
		} );
		if ( ! res.ok || ! ( await res.json() ).result?.tools?.length ) {
			throw new Error( 'key' );
		}
	}
	const pick = get( 'pick' );
	const create = get( 'new-file' );
	create.hidden = typeof window.showSaveFilePicker !== 'function';
	pick.addEventListener( 'click', () => saveProfile( false ) );
	create.addEventListener( 'click', () => saveProfile( true ) );
	async function saveProfile( createFile ) {
		const token =
			auth.value === 'local' ? secret.value || provided.value.trim() : '';
		const fileName = client === 'codex' ? 'config.toml' : 'mcp.json';
		const output = get( 'error' );
		output.textContent = '';
		if ( auth.value === 'local' && ! /^oxm_[a-f0-9]{64}$/.test( token ) ) {
			output.textContent = __(
				'Enter the access key saved from this site.',
				'oxilay'
			);
			return;
		}
		pick.disabled = true;
		create.disabled = true;
		auth.disabled = true;
		let writer;
		try {
			const handle = createFile
				? await window.showSaveFilePicker( { suggestedName: fileName } )
				: (
						await window.showOpenFilePicker( { multiple: false } )
				  )[ 0 ];
			if ( handle.name !== fileName ) {
				throw new Error( 'filename' );
			}
			if ( token ) {
				await verify( token );
			}
			if ( ! dialog.open ) {
				return;
			}
			const file = await handle.getFile();
			if ( createFile && file.size ) {
				throw new Error( 'exists' );
			}
			if ( file.size > 2097152 ) {
				throw new Error( 'format' );
			}
			const source = new TextDecoder( 'utf-8', {
				fatal: true,
				ignoreBOM: true,
			} ).decode( await file.arrayBuffer() );
			if ( source.startsWith( '\uFEFF' ) || source.includes( '\0' ) ) {
				throw new Error( 'format' );
			}
			const updated =
				client === 'codex'
					? addToml( source, token )
					: addJson( source, token );
			if ( source !== updated ) {
				writer = await handle.createWritable( { mode: 'exclusive' } );
				if (
					! dialog.open ||
					( await handle.getFile() ).lastModified !==
						file.lastModified
				) {
					throw new Error( 'conflict' );
				}
				await writer.write( updated );
				await writer.close();
				writer = null;
			}
			dialog.close();
			response.textContent = __(
				'Server saved. Refresh the tool list and ask your agent to run oxilay_site.',
				'oxilay'
			);
		} catch ( error ) {
			if ( writer ) {
				await writer.abort().catch( () => {} );
			}
			if ( error.name === 'AbortError' ) {
				return;
			}
			const errors = {
				duplicate: __(
					'This site already has another profile in that file. Use the existing profile or disable it before adding another. Nothing was saved.',
					'oxilay'
				),
				exists: __(
					'This file already exists. Choose Select file & add server to keep its settings.',
					'oxilay'
				),
				filename: __(
					'Select the file shown above. Nothing was saved.',
					'oxilay'
				),
				conflict: __(
					'This file changed or contains a customized entry. Reopen the latest file or use manual setup.',
					'oxilay'
				),
				key: __(
					'WordPress could not verify this key. Check its value and expiry.',
					'oxilay'
				),
				format: __(
					'Unsupported configuration. Use a plain UTF-8 file. Cursor requires JSON without comments.',
					'oxilay'
				),
			};
			output.textContent =
				errors[ error.message ] ||
				( error instanceof SyntaxError
					? errors.format
					: __(
							'Could not update this profile. Check file permissions or use manual setup.',
							'oxilay'
					  ) );
		} finally {
			pick.disabled = false;
			create.disabled = false;
			auth.disabled = false;
		}
	}
} )();
