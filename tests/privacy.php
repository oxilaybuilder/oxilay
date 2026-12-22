<?php
/**
 * Personal data tools on a disposable loopback installation.
 *
 * @package Oxilay
 */

if ( 'cli' !== PHP_SAPI || '1' !== getenv( 'OXILAY_DESIGN_TEST' ) || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
if ( '127.0.0.1' !== wp_parse_url( home_url(), PHP_URL_HOST ) || get_option( 'oxilay_mcp_key' ) || get_option( 'oxilay_mcp_last' ) ) {
	exit( 1 );
}
require_once ABSPATH . 'wp-admin/includes/user.php';
$oxilay_user = wp_create_user( 'oxilay_test_' . wp_rand(), wp_generate_password(), 'test-' . wp_rand() . '@example.invalid' );
if ( is_wp_error( $oxilay_user ) ) {
	exit( 1 );
}
$oxilay_email = get_userdata( $oxilay_user )->user_email;
$oxilay_other = '_oxilay_site_87654321_grid_1_desktop';
$oxilay_grid  = oxilay_preference_prefix() . 'grid_1_desktop';
try {
	update_user_meta( $oxilay_user, $oxilay_grid, array( 'columns' => 12 ) );
	update_user_meta( $oxilay_user, $oxilay_other, 'unrelated' );
	update_user_meta(
		$oxilay_user,
		oxilay_provider_meta(),
		array(
			'model'  => 'example-model',
			'cipher' => 'private-cipher',
		)
	);
	update_option(
		'oxilay_mcp_key',
		array(
			'owner' => $oxilay_user,
			'scope' => 'draft',
			'hash'  => 'private-hash',
			'id'    => 'private-id',
		)
	);
	update_option(
		'oxilay_mcp_last',
		array(
			'tool' => 'example-tool',
			'id'   => 'private-id',
		)
	);
	$oxilay_exporters = apply_filters( 'wp_privacy_personal_data_exporters', array() );
	$oxilay_erasers   = apply_filters( 'wp_privacy_personal_data_erasers', array() );
	$oxilay_json      = wp_json_encode( call_user_func( $oxilay_exporters['oxilay']['callback'], $oxilay_email ) );
	foreach ( array( 'private-', 'unrelated' ) as $oxilay_protected ) {
		if ( false !== strpos( $oxilay_json, $oxilay_protected ) ) {
			throw new RuntimeException( 'Sensitive or unrelated export.' );
		}
	}
	foreach ( array( 'example-model', 'draft', 'example-tool', 'columns' ) as $oxilay_expected ) {
		if ( false === strpos( $oxilay_json, $oxilay_expected ) ) {
			throw new RuntimeException( 'Missing privacy field.' );
		}
	}
	if ( oxilay_mcp_connection() ) {
		throw new RuntimeException( 'Subscriber cannot own an active credential.' );
	}
	$oxilay_removed = call_user_func( $oxilay_erasers['oxilay']['callback'], $oxilay_email );
	if ( ! $oxilay_removed['items_removed'] || $oxilay_removed['items_retained'] || get_option( 'oxilay_mcp_key' ) || get_option( 'oxilay_mcp_last' ) || metadata_exists( 'user', $oxilay_user, oxilay_provider_meta() ) || metadata_exists( 'user', $oxilay_user, $oxilay_grid ) || ! metadata_exists( 'user', $oxilay_user, $oxilay_other ) || oxilay_privacy_erase( $oxilay_email )['items_removed'] ) {
		throw new RuntimeException( 'Personal data erasure failed.' );
	}
	echo "Privacy export, credential exclusion, site isolation and repeat erasure passed.\n";
} finally {
	delete_option( 'oxilay_mcp_key' );
	delete_option( 'oxilay_mcp_last' );
	wp_delete_user( $oxilay_user );
}
