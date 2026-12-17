<?php
/**
 * Run as a CLI process for both SCRIPT_DEBUG values on a packaged test installation.
 *
 * @package Oxilay
 */

if ( 'cli' !== PHP_SAPI || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
define( 'SCRIPT_DEBUG', 'debug' === ( $argv[1] ?? '' ) );
require getenv( 'OXILAY_WP_LOAD' );
foreach ( array( 'css', 'js' ) as $ext ) {
	$paths = glob( OXILAY_DIR . '/assets/' . $ext . '/*.' . $ext );
	if ( ! $paths ) {
		throw new RuntimeException( 'Missing asset directory.' );
	}
	foreach ( $paths as $asset_path ) {
		if ( false !== strpos( $asset_path, '.min.' ) ) {
			continue;
		}
		$file     = substr( $asset_path, strlen( OXILAY_DIR ) + 1 );
		$url      = oxilay_asset_url( $file );
		$expected = SCRIPT_DEBUG ? $file : substr( $file, 0, -strlen( $ext ) ) . 'min.' . $ext;
		if ( ! is_file( OXILAY_DIR . '/' . $expected ) || OXILAY_URL . $expected !== $url ) {
			throw new RuntimeException( 'Unexpected asset ' . esc_html( $file ) );
		}
	}
}
if ( OXILAY_URL . 'assets/css/unbuilt.css' !== oxilay_asset_url( 'assets/css/unbuilt.css' ) ) {
	throw new RuntimeException( 'Missing source fallback.' );
}
echo SCRIPT_DEBUG ? "Debug sources passed.\n" : "Production assets passed.\n";
