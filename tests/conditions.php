<?php
/**
 * Protect template content when saving display rules through the dashboard.
 *
 * @package Oxilay
 */

if ( 'cli' !== PHP_SAPI || '1' !== getenv( 'OXILAY_DESIGN_TEST' ) || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
wp_set_current_user( 1 );
$fixtures = array();
$create   = static function ( $type ) use ( &$fixtures ) {
	$id         = wp_insert_post(
		array(
			'post_type'   => $type,
			'post_title'  => 'QA conditions',
			'post_status' => 'publish',
		)
	);
	$fixtures[] = $id;
	if ( 'oxilay_template' === $type ) {
		update_post_meta( $id, '_oxilay_location', 'footer' );
	}
	return $id;
};
$check    = static function ( $ok, $message ) {
	if ( ! $ok ) {
		throw new RuntimeException( esc_html( $message ) );
	}
};
$request  = static function ( $id, $body = null ) {
	$r = new WP_REST_Request( null === $body ? 'GET' : 'POST', "/oxilay/v1/conditions/$id" );
	if ( null !== $body ) {
		$r->set_body_params( $body );
	}
	return rest_do_request( $r );
};
try {
	$page_id     = $create( 'page' );
	$template_id = $create( 'oxilay_template' );
	$check( 403 === $request( $page_id )->get_status(), 'Pages must not accept template rules.' );
	wp_set_current_user( 0 );
	$check( 401 === $request( $template_id )->get_status(), 'Require authentication.' );
	wp_set_current_user( 1 );
	$data    = $request( $template_id )->get_data();
	$live    = oxilay_meta( $template_id, OXILAY_META_KEY );
	$editing = array(
		'revision' => $data['revision'],
		'rules'    => array(
			array(
				'mode'   => 'include',
				'target' => 'entry',
				'id'     => $page_id,
			),
		),
	);
	$check( 200 === $request( $template_id, $editing )->get_status(), 'Live rule save.' );
	$check( 409 === $request( $template_id, $editing )->get_status(), 'Reject stale rules.' );
	$check( oxilay_meta( $template_id, OXILAY_META_KEY ) === $live, 'Leave document unchanged.' );
	$other               = $create( 'oxilay_template' );
	$editing['revision'] = $request( $other )->get_data()['revision'];
	$check( 409 === $request( $other, $editing )->get_status(), 'Detect overlapping rules.' );
	$editor = oxilay_editor_data( $template_id );
	$draft  = array(
		'document' => $editor['document'],
		'settings' => $editor['settings'],
		'rules'    => $editor['rules'],
	);
	update_post_meta( $template_id, '_oxilay_draft', $draft );
	$saved               = oxilay_meta( $template_id, '_oxilay_draft' );
	$editing['revision'] = $request( $template_id )->get_data()['revision'];
	$editing['rules']    = $data['rules'];
	$check( 200 === $request( $template_id, $editing )->get_status(), 'Save staged rules.' );
	$check( oxilay_rules( $template_id ) === $editor['rules'], 'Keep live rules unchanged.' );
	$saved['rules'] = $editing['rules'];
	$check( wp_json_encode( $saved ) === wp_json_encode( oxilay_meta( $template_id, '_oxilay_draft' ) ), 'Keep staged document and settings.' );
	echo "Conditions permissions, revision, conflict and draft separation passed.\n";
} finally {
	wp_set_current_user( 1 );
	foreach ( $fixtures as $fixture_id ) {
		wp_delete_post( $fixture_id, true );
	}
}
