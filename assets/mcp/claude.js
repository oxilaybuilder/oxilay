// Oxilay Claude Desktop extension. One JSON-RPC message per line, no local listener.
'use strict';
const { createInterface } = require( 'node:readline' );
const { OXILAY_MCP_URL: endpoint, OXILAY_MCP_KEY: token } = process.env;
const url = new URL( endpoint );
const loopback = [ 'localhost', '127.0.0.1', '[::1]' ].includes( url.hostname );
if (
	url.username ||
	url.password ||
	( url.protocol !== 'https:' &&
		! ( loopback && url.protocol === 'http:' ) ) ||
	! /^oxm_[a-f0-9]{64}$/.test( token )
) {
	throw new Error(
		'Check the Oxilay server URL and access key in extension settings.'
	);
}

async function forward( line ) {
	let request;
	try {
		request = JSON.parse( line );
		const headers = {
			Authorization: 'Bearer ' + token,
			'Content-Type': 'application/json',
			Accept: 'application/json, text/event-stream',
		};
		const version =
			request.params?._meta?.[
				'io.modelcontextprotocol/protocolVersion'
			];
		if ( version ) {
			headers[ 'MCP-Protocol-Version' ] = version;
			headers[ 'Mcp-Method' ] = request.method;
			if ( [ 'tools/call', 'prompts/get' ].includes( request.method ) ) {
				headers[ 'Mcp-Name' ] = request.params.name;
			}
		}
		const response = await fetch( url, {
			method: 'POST',
			headers,
			body: line,
			redirect: 'error',
			signal: AbortSignal.timeout( 60000 ),
		} );
		if ( request.id === undefined ) return;
		if ( response.status === 401 || response.status === 403 )
			throw new Error( 'access' );
		const reply = await response.json();
		if ( reply.jsonrpc !== '2.0' || reply.id !== request.id )
			throw new Error( 'response' );
		process.stdout.write( JSON.stringify( reply ) + '\n' );
	} catch ( error ) {
		if ( request?.id === undefined ) return;
		const message =
			error.message === 'access'
				? 'Check your Oxilay key and expiry in AI & MCP.'
				: 'Could not reach the Oxilay server. Check the WordPress URL and connection.';
		process.stdout.write(
			JSON.stringify( {
				jsonrpc: '2.0',
				id: request.id,
				error: { code: -32603, message },
			} ) + '\n'
		);
	}
}

createInterface( { input: process.stdin, crlfDelay: Infinity } ).on(
	'line',
	forward
);
