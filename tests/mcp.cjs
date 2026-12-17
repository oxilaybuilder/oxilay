// Disposable local WP fixture only. This suite replaces the active test key.
const { chromium } = require( 'playwright' );
const assert = require( 'node:assert/strict' );
const { Client } = require( '@modelcontextprotocol/sdk/client/index.js' );
const {
	StreamableHTTPClientTransport,
} = require( '@modelcontextprotocol/sdk/client/streamableHttp.js' );

async function testAssistant( editor, canvas, env ) {
	editor.setDefaultTimeout( 7500 );
	const ask = editor.locator( '#oxa-toggle' );
	const button = ( name ) =>
		editor
			.locator( '#oxa-panel' )
			.getByRole( 'button', { name, exact: true } );
	const field = editor.locator( '#oxa textarea' );
	await ask.click();
	if ( env.OXILAY_SHOTS )
		await editor.screenshot( {
			path: env.OXILAY_SHOTS + '/assistant.png',
		} );
	assert.equal(
		await editor.locator( '.oxilay-toolbar #oxa-toggle' ).count(),
		1
	);
	await field.fill( 'Show drafts' );
	await button( 'Send' ).click();
	await editor
		.locator( '.oxa-result' )
		.filter( { hasText: 'Studio' } )
		.first()
		.getByRole( 'button', { name: 'Use layout' } )
		.click();
	await editor
		.locator( '#oxa .oxa-card' )
		.getByText( 'Studio Atlas' )
		.waitFor();
	await button( 'Clear chat' ).click();
	await editor.evaluate( () => {
		const mock = document.createElement( 'canvas' );
		mock.width = 360;
		mock.height = 180;
		const ctx = mock.getContext( '2d' );
		ctx.fillStyle = '#215';
		ctx.fillRect( 0, 0, 360, 180 );
		navigator.mediaDevices.getDisplayMedia = async () => {
			const video = mock.captureStream( 10 );
			window.oxTestTrack = video.getVideoTracks()[ 0 ];
			setTimeout( () => ctx.fillRect( 0, 0, 350, 180 ), 50 );
			return video;
		};
	} );
	await button( 'Attach screen' ).click();
	await editor.locator( '.oxa-attachment img' ).waitFor();
	assert.equal(
		await editor.evaluate( () => window.oxTestTrack.readyState ),
		'ended'
	);
	await button( 'Remove screenshot' ).click();
	if ( env.OXILAY_API_STUB !== '1' ) return;
	const settings = editor.locator( '#oxa header a' );
	await settings.click();
	await editor.locator( '.oxa-keep input' ).check();
	await settings.click();
	await button( 'Attach screen' ).click();
	await editor.locator( '.oxa-attachment video' ).waitFor();
	await field.fill( 'Test quota' );
	await button( 'Send' ).click();
	await editor
		.locator( '.oxa-status' )
		.getByText( /rate or usage limit/ )
		.waitFor();
	assert.equal( await field.inputValue(), 'Test quota' );
	await field.fill( 'Suggest a layout' );
	await button( 'Send' ).click();
	await editor.locator( '.oxa-reply' ).waitFor();
	assert.equal( await editor.locator( '.oxa-reply strong' ).count(), 0 );
	await button( 'Stop sharing' ).click();
	assert.equal(
		await editor.evaluate( () => window.oxTestTrack.readyState ),
		'ended'
	);

	await field.fill( 'Design an intro' );
	await button( 'Send' ).click();
	await button( 'Insert at end' ).waitFor();
	const skipped = editor.locator( '.oxa-skipped' );
	await skipped.locator( 'summary' ).click();
	assert.match(
		await skipped.innerText(),
		/desktop.root.normal.backdrop-filter/
	);
	await skipped.locator( 'summary' ).click();
	if ( env.OXILAY_SHOTS )
		await editor.screenshot( { path: env.OXILAY_SHOTS + '/proposal.png' } );
	await button( 'Insert at end' ).click();
	const heading = canvas.getByText( 'Assistant sample', { exact: true } );
	await heading.waitFor();
	assert.equal(
		await heading.evaluate( ( el ) => getComputedStyle( el ).fontSize ),
		'32px'
	);
	assert.equal(
		await heading.evaluate( ( el ) => getComputedStyle( el ).color ),
		'rgb(17, 34, 51)'
	);
	await editor.locator( '[data-history=undo]' ).click();
	await heading.waitFor( { state: 'detached' } );
	await editor.locator( '[data-history=redo]' ).click();
	await heading.waitFor();
	await editor.locator( '[data-history=undo]' ).click();
	await heading.waitFor( { state: 'detached' } );
	await canvas.getByText( 'Studio Atlas', { exact: true } ).waitFor();
	assert.equal(
		await editor.locator( '.oxilay-toolbar #oxa-toggle' ).count(),
		1
	);
	await editor.setViewportSize( { width: 390, height: 844 } );
	if ( env.OXILAY_SHOTS )
		await editor.screenshot( {
			path: env.OXILAY_SHOTS + '/editor-narrow.png',
		} );
	await editor.setViewportSize( { width: 1440, height: 1000 } );
	console.log(
		'Assistant: draft picker, single frame, chat, validated template, insert, undo and redo passed'
	);
}

// Keep the file picker in Chrome's test-only private filesystem.
async function testInstallers( page, btn, secret, url, shot ) {
	const name = await page
		.locator( '#om-setup' )
		.getAttribute( 'data-server' );
	const link = () => page.locator( '#om-open' ).getAttribute( 'href' );
	await btn( 'VS Code' ).click();
	const vs = await link();
	assert.ok( vs.startsWith( 'vscode:mcp/install?' ) );
	const code = JSON.parse( decodeURIComponent( vs.split( '?' )[ 1 ] ) );
	assert.ok( ! JSON.stringify( code ).includes( secret ) );
	assert.equal( code.url, url );
	assert.equal( code.inputs[ 0 ].password, true );
	assert.equal(
		code.headers.Authorization,
		'Bearer ${input:' + code.inputs[ 0 ].id + '}'
	);
	await btn( 'Cursor' ).click();
	const uri = new URL( await link() );
	assert.equal( uri.protocol, 'cursor:' );
	const cursor = JSON.parse(
		Buffer.from( uri.searchParams.get( 'config' ), 'base64' ).toString()
	);
	assert.equal( cursor.url, url );
	assert.equal(
		cursor.headers.Authorization,
		'Bearer ${env:OXILAY_MCP_KEY}'
	);
	console.log( 'Install links validated' );
	const chooseFile = async ( fileName, content ) => {
		await page.evaluate(
			async ( [ path, text ] ) => {
				const dir = await navigator.storage.getDirectory();
				const handle = await dir.getFileHandle( path, {
					create: true,
				} );
				const writer = await handle.createWritable();
				await writer.write( text );
				await writer.close();
				window.showOpenFilePicker = async () => [ handle ];
				window.showSaveFilePicker = async () => handle;
			},
			[ fileName, content ]
		);
	};
	const fileText = () =>
		page.evaluate( async () =>
			(
				await ( await window.showOpenFilePicker() )[ 0 ].getFile()
			).text()
		);
	async function write( app, mode = 'local' ) {
		await btn( app ).click();
		await btn( 'Add to ' + app ).click();
		await page.selectOption( '#om-auth', mode );
		await btn( 'Select file & add server' ).click();
		await page.getByText( /Server saved/ ).waitFor();
		return fileText();
	}
	await chooseFile( 'mcp.json', '' );
	await btn( 'Add to Cursor' ).click();
	await page.selectOption( '#om-auth', 'env' );
	await btn( 'Create new file' ).click();
	await page.getByText( /Server saved/ ).waitFor();
	assert.deepEqual(
		JSON.parse( await fileText() ).mcpServers[ name ],
		cursor
	);
	await btn( 'Add to Cursor' ).click();
	await btn( 'Create new file' ).click();
	await page.getByText( /This file already exists/ ).waitFor();
	await btn( 'Cancel' ).click();
	await btn( 'Add to Cursor' ).click();
	await page.selectOption( '#om-auth', 'local' );
	await btn( 'Cancel' ).click();
	const original =
		'{"mcpServers":{"other":{"url":"https://local.invalid"}},"extra":true}';
	await chooseFile( 'mcp.json', original );
	const saved = JSON.parse( await write( 'Cursor' ) );
	assert.equal( saved.mcpServers.other.url, 'https://local.invalid' );
	assert.ok(
		saved.extra &&
			saved.mcpServers[ name ].headers.Authorization ===
				'Bearer ' + secret
	);
	const overwritten = JSON.parse( await write( 'Cursor', 'env' ) );
	assert.deepEqual( overwritten.mcpServers[ name ], cursor );
	await chooseFile( 'mcp.json', '{ "broken": ' );
	await btn( 'Add to Cursor' ).click();
	await btn( 'Select file & add server' ).click();
	await page.locator( '#om-error:not(:empty)' ).waitFor();
	assert.equal( await fileText(), '{ "broken": ' );
	await btn( 'Cancel' ).click();
	const toml =
		'# Existing configuration\n[mcp_servers.other]\nurl = "https://local.invalid"\n';
	const duplicate =
		toml + '[mcp_servers.oxilay]\nenabled = true\nurl = "' + url + '"\n';
	await chooseFile( 'config.toml', duplicate );
	await btn( 'Codex' ).click();
	await btn( 'Add to Codex' ).click();
	await btn( 'Select file & add server' ).click();
	await page
		.getByText( /already has another profile/ )
		.waitFor( { timeout: 5000 } );
	assert.equal( await fileText(), duplicate );
	await btn( 'Cancel' ).click();
	await chooseFile( 'config.toml', toml );
	await btn( 'Codex' ).click();
	await btn( 'Add to Codex' ).click();
	await shot( 'profile' );
	await btn( 'Cancel' ).click();
	const codex = await write( 'Codex' );
	assert.ok(
		codex.startsWith( toml ) && codex.includes( 'Bearer ' + secret )
	);
	assert.ok( ( await write( 'Codex' ) ) === codex );
	const env = await write( 'Codex', 'env' );
	assert.ok(
		! env.includes( secret ) &&
			env.includes( 'bearer_token_env_var' ) &&
			env.startsWith( toml )
	);
	assert.equal( env.split( '[mcp_servers.' + name + ']' ).length, 2 );
	if ( process.env.OXILAY_SHOTS )
		require( 'node:fs' ).writeFileSync(
			process.env.OXILAY_SHOTS + '/example.toml',
			env
		);
	await chooseFile(
		'config.toml',
		toml + '[mcp_servers.' + name + ']\nurl = "https://other.invalid"'
	);
	await btn( 'Add to Codex' ).click();
	await btn( 'Select file & add server' ).click();
	await page.locator( '#om-error:not(:empty)' ).waitFor();
	assert.ok( ( await fileText() ).includes( 'other.invalid' ) );
	await btn( 'Cancel' ).click();
	console.log(
		'Profile installation, reinstallation and conflict checks passed'
	);
	await btn( 'Claude Desktop' ).click();
	const [ download ] = await Promise.all( [
		page.waitForEvent( 'download', { timeout: 21000 } ),
		btn( 'Download for Claude Desktop' ).click(),
	] );
	const path = await download.path();
	const { execFileSync } = require( 'node:child_process' );
	const read = ( entry ) =>
		execFileSync( 'unzip', [ '-p', path, entry ], { encoding: 'utf8' } );
	const manifest = JSON.parse( read( 'manifest.json' ) );
	assert.equal( manifest.server.mcp_config.env.OXILAY_MCP_URL, url );
	assert.ok(
		manifest.user_config.access_key.sensitive &&
			! JSON.stringify( manifest ).includes( secret )
	);
	const bridge = read( 'server/index.js' );
	assert.ok(
		bridge ===
			require( 'node:fs' ).readFileSync(
				require( 'node:path' ).join(
					__dirname,
					'../assets/mcp/claude.js'
				),
				'utf8'
			)
	);
	const {
		StdioClientTransport,
	} = require( '@modelcontextprotocol/sdk/client/stdio.js' );
	const transport = new StdioClientTransport( {
		command: process.execPath,
		args: [ '-e', bridge ],
		env: { OXILAY_MCP_KEY: secret, OXILAY_MCP_URL: url },
	} );
	const client = new Client( {
		name: 'oxilay-extension-test',
		version: '1.0.0',
	} );
	try {
		await client.connect( transport );
		assert.equal( ( await client.listTools() ).tools.length, 9 );
		const result = await client.callTool( {
			name: 'oxilay_site',
			arguments: {},
		} );
		assert.ok( ! result.isError );
	} finally {
		await client.close();
	}
	console.log( 'Claude extension and stdio bridge passed' );
	await btn( 'Codex' ).click();
	await page.evaluate( () => window.scrollTo( 0, 0 ) );
	await shot( 'setup' );
}

async function main() {
	const env = process.env;
	assert.equal( env.OXILAY_DESIGN_TEST, '1' );
	const base = env.OXILAY_MCP_TEST_URL;
	assert.equal( new URL( base ).hostname, '127.0.0.1' );
	assert.equal( new URL( base ).origin, base );
	const published = Number( env.OXILAY_PUBLISHED_ID );
	assert.ok( published > 0 );
	const browser = await chromium.launch( {
		executablePath: env.OXILAY_BROWSER,
	} );
	const context = await browser.newContext( {
		storageState: env.OXILAY_STORAGE_STATE,
		viewport: { width: 1440, height: 1000 },
	} );
	const page = await context.newPage();
	page.setDefaultTimeout( 35000 );
	const shot = ( name ) =>
		env.OXILAY_SHOTS &&
		page.screenshot( {
			path: env.OXILAY_SHOTS + '/' + name + '.png',
			fullPage: true,
		} );
	const btn = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await page.route( '**/*', ( r ) =>
		r
			.request()
			.url()
			.startsWith( base + '/' )
			? r.continue()
			: r.abort()
	);
	const admin = base + '/wp-admin/admin.php?page=oxilay-mcp';
	async function revoke() {
		await btn( 'Revoke key' ).click();
		await page.locator( '#om-confirm button[value=revoke]' ).click();
		await page.locator( '#om-create button:enabled' ).waitFor();
	}
	try {
		await page.goto( admin );
		if ( await btn( 'Revoke key' ).isVisible() ) await revoke();
		await page.locator( '#om-create button:enabled' ).waitFor();
		await btn( 'Light' ).click();
		const fake = env.OXILAY_API_STUB === '1';
		if ( fake && ( await page.locator( '#om-disconnect' ).isVisible() ) ) {
			await page.locator( '#om-disconnect' ).click();
			await page
				.locator( '#om-disconnect' )
				.waitFor( { state: 'hidden' } );
		}
		await shot( 'before' );
		for ( const [ app, property ] of [
			[ 'Antigravity', 'serverUrl' ],
			[ 'Claude Code', 'url' ],
		] ) {
			await btn( app ).click();
			const { oxilay } = JSON.parse(
				await page.locator( '#om-config' ).textContent()
			).mcpServers;
			assert.equal(
				oxilay[ property ],
				await page.locator( '#om-endpoint' ).inputValue()
			);
			assert.equal( oxilay.headers.Authorization, 'Bearer <OXILAY_KEY>' );
		}
		if ( fake ) {
			const select = page.locator( '#om-model' );
			const test = async ( secret, pattern ) => {
				await page.fill( '#om-api-key', secret );
				assert.ok( await select.isHidden() );
				await page.click( '#om-api-save' );
				await page
					.locator( '#om-provider' )
					.getByText( pattern )
					.waitFor();
			};
			const choose = async ( id ) => {
				await select.selectOption( id );
				await btn( 'Save model' ).click();
				await page
					.locator( '#om-provider' )
					.getByText( /Model saved/ )
					.waitFor();
				assert.equal( await page.inputValue( '#om-api-key' ), '' );
			};
			for ( const [ name, id ] of [
				[ 'OpenAI', 'gpt-test' ],
				[ 'Claude', 'claude-test' ],
			] ) {
				await btn( name ).click();
				await test( 'test-only-provider-key', /Connected/ );
				assert.deepEqual(
					await select.locator( 'option' ).allTextContents(),
					[ 'Choose a model', id ]
				);
			}
			assert.equal( await page.locator( '#oxa-toggle' ).count(), 0 );
			await btn( 'OpenAI' ).click();
			await page.locator( '#om-openai-info' ).waitFor();
			await test( 'test-only-provider-key', /Connected/ );
			await choose( 'gpt-test' );
			await page.click( '#oxa-toggle' );
			for ( const [ reason, expected, label ] of [
				[
					'credit_balance_exhausted',
					/no credits left/,
					'API billing',
				],
				[
					'insufficient_quota',
					/insufficient API quota/,
					'API billing',
				],
				[
					'project_spend_limit_exceeded',
					/project reached/,
					'Project settings',
				],
				[
					'api_key_spend_limit_exceeded',
					/key reached/,
					'API key settings',
				],
				[
					'organization_usage_limit_exceeded',
					/usage limit/,
					'API limits',
				],
				[
					'organization_spend_limit_exceeded',
					/organization reached its API spending/,
					'API limits',
				],
				[ 'rate_limit_exceeded', /12 seconds/, 'API limits' ],
				[ 'slow_down', /12 seconds/, 'API limits' ],
				[ 'other', /without a specific reason/, 'API billing' ],
			] ) {
				await page.fill( '#oxa textarea', reason );
				const response = page.waitForResponse(
					( r ) =>
						r.url().includes( '/assistant' ) && r.status() === 429
				);
				await btn( 'Send' ).click();
				const result = await response;
				assert.ok(
					! ( await result.text() ).includes(
						'never-echo-provider-data'
					)
				);
				await page
					.locator( '.oxa-status' )
					.getByText( expected )
					.waitFor();
				await page
					.locator( '.oxa-recovery' )
					.getByText( label, { exact: true } )
					.waitFor();
				assert.equal(
					await page.inputValue( '#oxa textarea' ),
					reason
				);
			}
			console.log( 'OpenAI: 9 HTTP 429 fixtures passed' );
			await page.keyboard.press( 'Escape' );
			assert.deepEqual(
				await page.locator( '#om-api [data-url]' ).allTextContents(),
				[ 'OpenAI', 'Claude', 'Gemini', 'Custom' ]
			);
			const customProvider = btn( 'Custom' );
			await customProvider.click();
			const localUrl = page.locator( '#om-api-url' );
			assert.equal( await localUrl.inputValue(), '' );
			await localUrl.fill( 'http://127.0.0.1:31415' );
			await page.locator( '#om-freellm-info' ).waitFor();
			assert.equal(
				await customProvider.getAttribute( 'aria-pressed' ),
				'true'
			);
			assert.ok( await page.locator( '#om-api-link' ).isHidden() );
			await test( 'fixture-desktop', /Connected/ );
			await choose( 'local/chat' );
			assert.equal(
				await localUrl.inputValue(),
				'http://127.0.0.1:31415/v1'
			);
			await page.reload();
			await select.waitFor();
			assert.equal( await select.inputValue(), 'local/chat' );
			await page.click( '#oxa-toggle' );
			await page.fill( '#oxa textarea', 'Test desktop gateway' );
			await btn( 'Send' ).click();
			await page
				.locator( '.oxa-reply' )
				.getByText( 'Local gateway test passed' )
				.waitFor();
			await page.keyboard.press( 'Escape' );
			console.log(
				'FreeLLMAPI Desktop root URL, save, reload and chat passed'
			);
			assert.equal(
				await customProvider.getAttribute( 'aria-pressed' ),
				'true'
			);
			await customProvider.click();
			assert.equal(
				await localUrl.inputValue(),
				'http://127.0.0.1:31415/v1'
			);
			assert.equal( await select.inputValue(), 'local/chat' );
			await localUrl.fill( 'http://127.0.0.1:3001/v1' );
			assert.ok(
				await page
					.locator( '#om-api-key' )
					.evaluate( ( el ) => el.required )
			);
			await page.locator( '#om-freellm-info' ).waitFor();
			assert.equal(
				await page.inputValue( '#om-api-url' ),
				'http://127.0.0.1:3001/v1'
			);
			for ( const invalid of [
				'http://example.org/v1',
				'http://127.0.0.1:3002/v1',
				'http://127.0.0.1:31415/internal',
				'http://127.0.0.1:31415/v1?token=no',
				'http://127.0.0.1:31415@other.example/v1',
				'http://localhost:3001/v1?token=no',
				'http://localhost:3001/admin',
				'http://localhost:3001@elsewhere.test/v1',
			] ) {
				await page.fill( '#om-api-url', invalid );
				await test( 'fixture-unified', /public HTTPS/ );
			}
			await page.fill( '#om-api-url', 'http://localhost:3001/v1' );
			await test( 'fixture-unified', /Connected/ );
			assert.deepEqual(
				await select.locator( 'option' ).allTextContents(),
				[ 'Choose a model', 'local/chat' ]
			);
			await choose( 'local/chat' );
			await page.click( '#oxa-toggle' );
			await btn( 'Clear chat' ).click();
			await page.fill( '#oxa textarea', 'Check local chat' );
			await btn( 'Send' ).click();
			await page
				.locator( '.oxa-reply' )
				.getByText( 'Local gateway test passed' )
				.waitFor();
			await page.keyboard.press( 'Escape' );
			console.log(
				'FreeLLMAPI via Custom, alias, available models, chat and HTTP restrictions passed'
			);
			await btn( 'Gemini' ).click();
			assert.ok( await page.locator( '#om-openai-info' ).isHidden() );
			assert.ok( await page.locator( '#om-freellm-info' ).isHidden() );
			await test( 'fixture-invalid', /Gemini rejected/ );
			await test( 'fixture-timeout', /did not respond in time/ );
			await test( 'fixture-gemini', /Connected/ );
			assert.deepEqual(
				await select.locator( 'option' ).allTextContents(),
				[ 'Choose a model', 'gemini-4-hydrogen', 'gemini-fast' ]
			);
			assert.ok( await btn( 'Save model' ).isDisabled() );
			await choose( 'gemini-fast' );
			await page.reload();
			await select.waitFor();
			assert.equal( await select.inputValue(), 'gemini-fast' );
			assert.ok(
				! ( await page.content() ).includes( 'fixture-gemini' )
			);
			await btn( 'Refresh models' ).click();
			await page
				.locator( '#om-provider' )
				.getByText( /current model/ )
				.waitFor();
			await choose( 'gemini-4-hydrogen' );
			await page.click( '.ox-brand #oxa-toggle' );
			assert.equal( await page.locator( '#oxa nav' ).count(), 0 );
			await page.fill( '#oxa textarea', 'Buka Theme Builder' );
			await btn( 'Send' ).click();
			await page
				.locator( '#oxa a[href*="oxilay-theme-builder"]' )
				.waitFor();
			await page.fill( '#oxa textarea', 'Slow' );
			await btn( 'Send' ).click();
			await page.locator( '.oxa-recovery' ).waitFor();
			assert.equal( await page.inputValue( '#oxa textarea' ), 'Slow' );
			await page.fill( '#oxa textarea', 'Busy' );
			await btn( 'Send' ).click();
			await page
				.locator( '.oxa-status' )
				.getByText( /HTTP 503/ )
				.waitFor();
			assert.equal( await page.inputValue( '#oxa textarea' ), 'Busy' );
			assert.ok( ! ( await page.content() ).includes( 'do-not-echo' ) );
			await page.fill( '#oxa textarea', 'Hello' );
			await btn( 'Send' ).click();
			await page
				.locator( '.oxa-reply' )
				.getByText( 'Gemini fixture reply', { exact: true } )
				.waitFor();
			await page.keyboard.press( 'Escape' );
			await btn( 'Custom' ).click();
			await page.fill(
				'#om-api-url',
				'https://api.example.invalid/v1/chat/completions'
			);
			await test( 'oxm_' + 'a'.repeat( 64 ), /Paste a provider/ );
			await test( 'test-only-provider-key', /Connected/ );
			await choose( 'mock-model' );
			await page.click( '#om-ask' );
			await page.fill( '#oxa textarea', 'Missing first section' );
			await btn( 'Send' ).click();
			await btn( 'Start with one section' ).waitFor();
			assert.equal(
				await page.inputValue( '#oxa textarea' ),
				'Missing first section'
			);
			assert.equal( await page.locator( '.oxa-card' ).count(), 0 );
			await page.fill( '#oxa textarea', 'Design a long page' );
			await btn( 'Send' ).click();
			await btn( 'Continue layout' ).waitFor();
			await btn( 'Save partial draft' ).waitFor();
			assert.equal( await page.locator( '.oxa-card li' ).count(), 2 );
			await btn( 'Continue layout' ).click();
			const combined = page.locator( '.oxa-card' ).last();
			await combined.getByText( 'Last section' ).waitFor();
			assert.ok(
				( await combined.innerText() ).includes( 'First section } ]' )
			);
			assert.equal( await combined.locator( 'li' ).count(), 3 );
			assert.equal(
				await combined.locator( 'input' ).inputValue(),
				'Long design'
			);
			await btn( 'Clear chat' ).click();
			console.log(
				'Interrupted design: incomplete first section, recovery and validated continuation passed'
			);
			await page.fill( '#oxa textarea', 'Create the navigation' );
			await btn( 'Send' ).click();
			const first = page.locator( '.oxa-card' ).last();
			await first.locator( 'select' ).waitFor();
			assert.equal(
				await first.locator( 'select' ).inputValue(),
				'header'
			);
			const sourceTitle = 'TestNav' + Date.now();
			await first.locator( 'input' ).fill( sourceTitle );
			await btn( 'Create draft' ).click();
			await first.locator( '.oxa-saved' ).waitFor();
			await page.fill(
				'#oxa textarea',
				'Buat halaman dari template ' +
					sourceTitle +
					' berjudul Test Copy'
			);
			await btn( 'Send' ).click();
			await first.locator( 'select' ).waitFor();
			assert.equal(
				await first.locator( 'select' ).inputValue(),
				'page'
			);
			assert.equal(
				await first.locator( 'input' ).inputValue(),
				'Test Copy'
			);
			await btn( 'Create draft' ).click();
			await first.getByText( 'Preview', { exact: true } ).waitFor();
			await shot( 'assistant-admin' );
			if ( env.OXILAY_SHOTS )
				await page
					.locator( '#oxa-panel' )
					.screenshot( { path: env.OXILAY_SHOTS + '/panel.png' } );
			if ( env.OXILAY_SHOTS )
				await page
					.locator( '.ox-brand' )
					.screenshot( { path: env.OXILAY_SHOTS + '/brand.png' } );
			await first.getByText( 'Attach layout to next prompt' ).click();
			await page.fill( '#oxa textarea', 'Revise the title' );
			await btn( 'Send' ).click();
			await first.locator( '.oxa-change summary' ).click();
			await btn( 'Replace draft layout' ).click();
			await first.getByText( 'Draft updated. Open in Oxilay' ).waitFor();
			await btn( 'Clear chat' ).click();
			await page.fill( '#oxa textarea', 'Hi' );
			assert.ok( await btn( 'Send' ).isEnabled() );
			await page.keyboard.press( 'Escape' );
			await test( 'incorrect-provider-key', /401/ );
			await page.reload();
			assert.ok(
				! ( await page.content() ).includes( 'test-only-provider-key' )
			);
			assert.equal(
				await page.inputValue( '#om-api-url' ),
				'https://api.example.invalid/v1'
			);
			assert.ok( await page.locator( '#om-ask' ).isVisible() );
		}
		assert.equal(
			await page.locator( '#om-brief, [data-prompt], #om-start' ).count(),
			0
		);
		await page.locator( '#om-chat' ).waitFor();
		await btn( 'Codex' ).click();
		assert.match(
			await page.locator( '#om-config' ).textContent(),
			/Bearer <OXILAY_KEY>/
		);
		await btn( 'VS Code' ).click();
		assert.equal(
			JSON.parse( await page.locator( '#om-config' ).textContent() )
				.servers.oxilay.type,
			'http'
		);
		await btn( 'Dark' ).click();
		await page
			.locator( '[data-mode="dark"][aria-pressed="true"]' )
			.waitFor();
		await shot( 'dark' );
		await btn( 'Light' ).click();
		await page
			.locator( '[data-mode="light"][aria-pressed="true"]' )
			.waitFor();
		const url = await page.locator( '#om-endpoint' ).inputValue();
		assert.equal( new URL( url ).origin, base );
		const rpc = async (
			headers = {},
			method = 'tools/list',
			params = {}
		) =>
			fetch( url, {
				method: 'POST',
				redirect: 'error',
				headers: {
					'Content-Type': 'application/json',
					Accept: 'application/json, text/event-stream',
					...headers,
				},
				body: JSON.stringify( {
					id: 2,
					jsonrpc: '2.0',
					method,
					params,
				} ),
			} );
		assert.equal( ( await rpc() ).status, 401 );
		for ( const scope of [ 'new', 'read', 'draft' ] ) {
			await page.selectOption( '#om-scope', scope );
			await btn( 'Create access key' ).click();
			await page.locator( '#om-key' ).waitFor();
			const secret = await page.locator( '#om-key' ).inputValue();
			await page.getByText( /Connection verified/ ).waitFor();
			if ( scope === 'new' )
				await testInstallers( page, btn, secret, url, shot );
			const headers = { Authorization: 'Bearer ' + secret };
			assert.equal(
				( await rpc( { ...headers, Origin: 'https://other.invalid' } ) )
					.status,
				403
			);
			const version = '2026-07-28';
			const metadata = {
				'io.modelcontextprotocol/protocolVersion': version,
				'io.modelcontextprotocol/clientInfo': {
					name: 'oxilay-qa',
					version: '1.0.0',
				},
				'io.modelcontextprotocol/clientCapabilities': {},
			};
			const modern = async ( method, params = {} ) =>
				(
					await rpc(
						{
							...headers,
							'MCP-Protocol-Version': version,
							'Mcp-Method': method,
							...( params.name
								? { 'Mcp-Name': params.name }
								: {} ),
						},
						method,
						{ ...params, _meta: metadata }
					)
				).json();
			const discovery = ( await modern( 'server/discover' ) ).result;
			assert.equal( discovery.resultType, 'complete' );
			assert.ok( discovery.supportedVersions.includes( version ) );
			assert.equal(
				discovery._meta[ 'io.modelcontextprotocol/serverInfo' ].name,
				'oxilay'
			);
			assert.equal(
				( await modern( 'tools/list' ) ).result.tools.length,
				scope === 'read' ? 6 : 9
			);
			assert.equal(
				(
					await modern( 'tools/call', {
						name: 'oxilay_site',
						arguments: {},
					} )
				).result.resultType,
				'complete'
			);
			assert.equal(
				(
					await rpc(
						{
							...headers,
							'MCP-Protocol-Version': version,
							'Mcp-Method': 'ping',
						},
						'tools/list',
						{ _meta: metadata }
					)
				).status,
				400
			);
			const client = new Client( {
				name: 'oxilay-qa',
				version: '1.0.0',
			} );
			const transport = new StreamableHTTPClientTransport(
				new URL( url ),
				{ requestInit: { headers } }
			);
			await client.connect( transport );
			assert.equal( client.getServerVersion().name, 'oxilay' );
			const tools = await client.listTools();
			assert.equal( tools.tools.length, scope === 'read' ? 6 : 9 );
			async function call( name, args = {}, fail = false ) {
				const r = await client.callTool( {
					name: 'oxilay_' + name,
					arguments: args,
				} );
				if ( fail ) {
					assert.equal( r.isError, true, name );
					return;
				}
				if ( r.isError )
					throw Error( name + ' failed: ' + r.content[ 0 ].text );
				return JSON.parse( r.content[ 0 ].text );
			}
			const context = await call( 'site' );
			assert.equal( context.access, scope );
			if ( scope === 'new' ) {
				await call( 'get', { id: published }, true );
				await call( 'site', { invalid: true }, true );
				await call(
					'validate',
					{ blocks: [ { type: 'unknown' } ] },
					true
				);
				await call(
					'validate',
					{ blocks: [ { type: 'heading', style: { bad: 1 } } ] },
					true
				);
				await call(
					'create',
					{ ...context.example, intent: 'publish' },
					true
				);
				for ( const type of context.widgets )
					await call( 'widgets', { type } );
				const checked = await call( 'validate', {
					blocks: context.example.blocks,
				} );
				assert.equal( checked.elements, 3 );
				const doc = await call( 'create', context.example );
				const item = await call( 'get', { id: doc.savedId } );
				assert.equal( item.settings.layout, 'full' );
				const edit = {
					id: doc.savedId,
					revision: item.revision,
					elementId: item.document.blocks[ 0 ].children[ 0 ].id,
					props: { text: 'Studio Atlas' },
				};
				const patched = await call( 'edit', edit );
				await call( 'edit', edit, true );
				const updated = await call( 'get', { id: doc.savedId } );
				assert.equal(
					updated.document.blocks[ 0 ].children[ 0 ].props.text,
					'Studio Atlas'
				);
				assert.deepEqual(
					updated.document.blocks[ 0 ].children[ 1 ],
					item.document.blocks[ 0 ].children[ 1 ]
				);
				assert.equal( updated.settings.layout, 'full' );
				assert.equal( patched.status, 'draft' );
				assert.equal(
					new URL( patched.pageLink ).searchParams.get( 'page_id' ),
					String( doc.savedId )
				);
				const editor = await page.context().newPage();
				await editor.route( '**/*', ( r ) =>
					r
						.request()
						.url()
						.startsWith( base + '/' )
						? r.continue()
						: r.abort()
				);
				await editor.goto( patched.editor );
				const canvas = editor.frameLocator(
					'.oxilay-stage iframe:visible'
				);
				await canvas
					.getByText( 'Studio Atlas', { exact: true } )
					.waitFor( { timeout: 12500 } );
				await canvas
					.getByText( 'Contact us', { exact: true } )
					.waitFor();
				if ( fake ) await testAssistant( editor, canvas, env );
				await editor.close();
				await call( 'save', {
					id: doc.savedId,
					revision: patched.revision,
					blocks: updated.document.blocks,
				} );
				for ( const location of [
					'header',
					'footer',
					'single',
					'404',
				] ) {
					const template = await call( 'create', {
						title: 'Studio ' + location,
						location,
						blocks: [
							{ type: 'heading', props: { text: location } },
						],
					} );
					assert.equal(
						( await call( 'get', { id: template.savedId } ) )
							.location,
						location
					);
				}
				assert.equal( ( await call( 'list' ) ).items.length, 5 );
				await call( 'media' );
				const prompts = ( await client.listPrompts() ).prompts;
				assert.equal( prompts.length, 4 );
				for ( const { name } of prompts )
					await client.getPrompt( {
						name,
						arguments: { brief: 'Studio Atlas' },
					} );
				console.log(
					'Catalog:',
					context.widgets.length,
					'widgets. Page, revisions, 4 templates and prompts passed.'
				);
			} else {
				const before = await call( 'get', { id: published } );
				assert.equal( before.published, true );
				if ( scope === 'read' ) {
					const result = await rpc( headers, 'tools/call', {
						name: 'oxilay_create',
						arguments: context.example,
					} );
					assert.equal( ( await result.json() ).error.code, -32602 );
				} else {
					const change = await call( 'edit', {
						id: published,
						revision: before.revision,
						elementId: 'hero',
						props: { text: 'Staged headline' },
					} );
					assert.equal( change.status, 'staged' );
					assert.equal(
						( await call( 'get', { id: published } ) ).document
							.blocks[ 0 ].props.text,
						'Staged headline'
					);
					const guest = await browser.newPage();
					await guest.goto( base + '/?page_id=' + published );
					const live = await guest.locator( 'body' ).innerText();
					assert.match( live, /Original headline/ );
					assert.doesNotMatch( live, /Staged headline/ );
					await guest.close();
				}
			}
			await client.close();
			await page.reload();
			assert.equal( await page.locator( '#om-key' ).inputValue(), '' );
			assert.ok( ! ( await page.content() ).includes( secret ) );
			const assistant = await page.evaluate(
				() => window.oxilayAssistantConfig
			);
			const api = ( body ) =>
				page.request.post( assistant.url, {
					headers: { 'X-WP-Nonce': assistant.nonce },
					data: { session: assistant.session, ...body },
				} );
			const check = await api( { action: 'settings' } );
			if ( fake && scope === 'draft' ) {
				const source = await (
					await api( { action: 'reuse', id: published } )
				).json();
				const changes = {
					action: 'update',
					id: published,
					revision: source.source.revision,
					blocks: [
						{
							type: 'heading',
							props: { text: 'Staged only ' + Date.now() },
						},
					],
				};
				const staged = await api( changes );
				assert.equal( ( await staged.json() ).status, 'staged' );
				assert.equal( ( await api( changes ) ).status(), 409 );
				assert.equal(
					( await api( { ...changes, id: 0 } ) ).status(),
					404
				);
				assert.equal(
					(
						await api( {
							action: 'draft',
							location: 'invalid',
							title: 'Rejected',
							blocks: changes.blocks,
						} )
					).status(),
					400
				);
				console.log(
					'Assistant staged revision, conflict and invalid destination checks passed'
				);
			}
			assert.equal( check.status(), 200 );
			if ( scope === 'new' ) {
				assert.equal(
					(
						await api( { action: 'library', id: published } )
					).status(),
					404
				);
				if ( fake )
					assert.equal(
						(
							await api( {
								action: 'ask',
								template: true,
								revision: assistant.provider.revision,
								prompt: JSON.stringify( {
									request: 'Bad layout',
								} ),
							} )
						).status(),
						422
					);
				assert.equal(
					( await api( { action: 'ask', prompt: 'test' } ) ).status(),
					409
				);
				assert.doesNotMatch(
					await page.locator( 'body' ).innerText(),
					/WordPress AI/
				);
				await page.locator( '#om-check summary' ).click();
				await page
					.locator( '#om-check-key' )
					.fill( 'oxm_' + '0'.repeat( 64 ) );
				await btn( 'Check key' ).click();
				await page
					.locator( '#om-check-result' )
					.getByText( /401/ )
					.waitFor( { timeout: 5000 } );
				await page
					.locator( '#om-check-key' )
					.fill( 'Bearer ' + secret );
				await btn( 'Check key' ).click();
				await page
					.locator( '#om-check-result' )
					.getByText( /Connection verified/ )
					.waitFor( { timeout: 5000 } );
				assert.equal(
					await page.locator( '#om-check-key' ).inputValue(),
					''
				);
				await page.locator( '#om-check summary' ).click();
				const created = await api( {
					action: 'draft',
					title: 'Assistant draft',
					template: true,
					blocks: [
						{
							type: 'heading',
							props: { text: 'Generated for approval' },
						},
					],
				} );
				assert.equal( created.status(), 200 );
				assert.equal( ( await created.json() ).status, 'draft' );
			}
			if ( scope === 'new' ) {
				assert.equal( await page.locator( '.om-recent' ).count(), 5 );
				await shot( 'active' );
				await page.setViewportSize( { width: 390, height: 844 } );
				await shot( 'mobile' );
				if ( fake ) {
					await btn( 'Assistant' ).click();
					await shot( 'chat-mobile' );
					if ( env.OXILAY_SHOTS )
						await page.screenshot( {
							path: env.OXILAY_SHOTS + '/narrow.png',
						} );
					await btn( 'Close assistant' ).click();
				}
				assert.ok(
					await page.evaluate(
						() =>
							document.documentElement.scrollWidth <=
							window.innerWidth
					)
				);
				await page.setViewportSize( { width: 1440, height: 1000 } );
				await btn( 'Revoke key' ).click();
				await btn( 'Cancel' ).click();
				assert.equal( ( await rpc( headers ) ).status, 200 );
			}
			await revoke();
			assert.equal(
				( await api( { action: 'settings' } ) ).status(),
				200
			);
			assert.equal( ( await rpc( headers ) ).status, 401 );
			console.log( scope, 'scope and revoke passed' );
		}
		if ( fake ) {
			await page.click( '#om-disconnect' );
			await page
				.locator( '#om-disconnect' )
				.waitFor( { state: 'hidden' } );
		}
		if ( fake )
			assert.equal( await page.locator( '#oxa-toggle' ).count(), 0 );
		assert.deepEqual( errors, [] );
	} finally {
		await browser.close();
	}
}
main().catch( ( e ) => {
	console.error( e.stack.slice( 0, 650 ) );
	process.exitCode = 1;
} );
