<?php
/**
 * Package the bundled HTTP bridge for Claude Desktop.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/** Return a site-specific bundle with a password prompt and no credentials. */
function oxilay_mcp_bundle() {
	check_ajax_referer( 'oxilay_mcp_access', 'nonce' );
	if ( ! current_user_can( 'manage_options' ) || ! current_user_can( 'edit_pages' ) || ! oxilay_mcp_secure() || ! oxilay_mcp_connection() ) {
		wp_send_json_error( null, 403 );
	}

	$url  = rest_url( 'oxilay/v1/mcp' );
	$host = wp_parse_url( $url, PHP_URL_HOST );
	if ( ! $host || wp_parse_url( $url, PHP_URL_USER ) || false !== strpos( $url, '${' ) ) {
		wp_send_json_error( null, 400 );
	}
	$manifest = array(
		'manifest_version' => '0.3',
		'name'             => 'oxilay-' . substr( hash( 'sha256', $url ), 0, 12 ),
		'display_name'     => 'Oxilay · ' . $host,
		'version'          => OXILAY_VERSION,
		'description'      => 'Review and build WordPress layouts with Oxilay at ' . $url,
		'author'           => array( 'name' => 'Oxilay' ),
		'server'           => array(
			'type'        => 'node',
			'entry_point' => 'server/index.js',
			'mcp_config'  => array(
				'command' => 'node',
				'args'    => array( '${__dirname}/server/index.js' ),
				'env'     => array(
					'OXILAY_MCP_URL' => $url,
					'OXILAY_MCP_KEY' => '${user_config.access_key}',
				),
			),
		),
		'user_config'      => array(
			'access_key' => array(
				'type'        => 'string',
				'title'       => 'Oxilay access key',
				'description' => 'Paste your access key from Oxilay → AI & MCP for ' . $host . '.',
				'required'    => true,
				'sensitive'   => true,
			),
		),
	);
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/class-pclzip.php';
	$file = wp_tempnam( 'oxilay.mcpb' );
	if ( ! $file ) {
		wp_send_json_error( null, 500 );
	}
	$zip     = new PclZip( $file );
	$created = $zip->create(
		array(
			array(
				PCLZIP_ATT_FILE_NAME    => 'manifest.json',
				PCLZIP_ATT_FILE_CONTENT => wp_json_encode( $manifest, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT ),
			),
			array(
				PCLZIP_ATT_FILE_NAME          => OXILAY_DIR . '/assets/mcp/claude.js',
				PCLZIP_ATT_FILE_NEW_FULL_NAME => 'server/index.js',
			),
		)
	);
	if ( ! $created ) {
		wp_delete_file( $file );
		wp_send_json_error( null, 500 );
	}
	nocache_headers();
	header( 'Content-Type: application/octet-stream' );
	header( 'Content-Disposition: attachment; filename="oxilay.mcpb"' );
	readfile( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_readfile -- Only stream the temporary extension we just created.
	wp_delete_file( $file );
	exit;
}
add_action( 'wp_ajax_oxilay_mcp_bundle', 'oxilay_mcp_bundle' );
