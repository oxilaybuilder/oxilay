<?php
/**
 * Access boundaries on a disposable loopback installation. Never calls a provider.
 *
 * @package Oxilay
 */

if ( 'cli' !== PHP_SAPI || '1' !== getenv( 'OXILAY_DESIGN_TEST' ) || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
if ( '127.0.0.1' !== wp_parse_url( home_url(), PHP_URL_HOST ) ) {
	exit( 1 );
}
$check_access = static function ( $ok, $message ) {
	if ( ! $ok ) {
		throw new RuntimeException( esc_html( $message ) );
	}
};
wp_set_current_user( 0 );
foreach ( array( 'oxilay/v1/document/1', 'rustpress/v1/document/1', 'dacsora-builder/v1/document/1', 'oxilay/v1/versions/1', 'oxilay/v1/conditions/1', 'oxilay/v1/mcp', 'oxilay/v1/assistant', 'oxilay/v1/site-settings' ) as $route ) {
	$method = in_array( $route, array( 'oxilay/v1/assistant', 'oxilay/v1/site-settings', 'oxilay/v1/mcp' ), true ) ? 'POST' : 'GET';
	$req    = new WP_REST_Request( $method, '/' . $route );
	$res    = rest_do_request( $req );
	$check_access( in_array( $res->get_status(), array( 401, 403 ), true ), $route );
	$res = apply_filters( 'rest_post_dispatch', $res, rest_get_server(), $req );
	$check_access( false !== strpos( $res->get_headers()['Cache-Control'] ?? '', 'no-store' ), 'Private responses must not be cached.' );
}
wp_set_current_user( 1 );
$check_access( current_user_can( 'manage_options' ), 'Administrator fixture missing.' );
$check_access( 401 === rest_do_request( new WP_REST_Request( 'POST', '/oxilay/v1/mcp' ) )->get_status(), 'WordPress login cannot replace the MCP credential.' );
$record = array(
	'owner'   => 1,
	'id'      => wp_generate_uuid4(),
	'expires' => time() + 60,
	'scope'   => 'new',
	'hash'    => hash( 'sha256', wp_generate_uuid4() ),
);
$mock   = static function () use ( &$record ) {
	return $record;
};
add_filter( 'pre_option_oxilay_mcp_key', $mock );
try {
	$check_access( oxilay_mcp_connection() === $record, 'Expected a valid temporary record.' );
	foreach ( array(
		'expires' => time() - 1,
		'hash'    => false,
		'owner'   => 0,
		'scope'   => 'unknown',
		'id'      => '',
	) as $field => $invalid ) {
		$original         = $record[ $field ];
		$record[ $field ] = $invalid;
		$check_access( ! oxilay_mcp_connection(), 'Invalid connection field ' . $field );
		$record[ $field ] = $original;
	}
} finally {
	remove_filter( 'pre_option_oxilay_mcp_key', $mock );
}
if ( function_exists( 'sodium_crypto_secretbox' ) && function_exists( 'sodium_crypto_secretbox_open' ) ) {
	$admin_id = get_current_user_id();
	$url      = 'https://provider.example.com/v1';
	$nonce    = random_bytes( 24 );
	$dummy    = wp_generate_uuid4();
	$profile  = array(
		'url'    => $url,
		'cipher' => bin2hex( $nonce . sodium_crypto_secretbox( $dummy, $nonce, oxilay_provider_secret( $url ) ) ),
	);
	$check_access( oxilay_provider_open( $profile ) === $dummy, 'Key round trip.' );
	$check_access( ! isset( oxilay_provider_public( $profile )['cipher'] ), 'Do not expose encrypted keys.' );
	wp_set_current_user( 0 );
	$check_access( ! oxilay_provider_open( $profile ), 'Key must belong to this administrator.' );
	wp_set_current_user( $admin_id );
	$profile['url'] = 'https://another.example.com/v1';
	$check_access( ! oxilay_provider_open( $profile ), 'Key must belong to its destination.' );
}
echo "Access and privacy checks passed.\n";
