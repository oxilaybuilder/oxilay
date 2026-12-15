<?php
/**
 * Cross-version save, upgrade and rollback on an isolated WordPress database.
 *
 * @package Oxilay
 */

if ( 'cli' !== PHP_SAPI || '1' !== getenv( 'OXILAY_DESIGN_TEST' ) || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
if ( getenv( 'OXILAY_TEST_PLUGINS' ) ) {
	define( 'WP_PLUGIN_DIR', getenv( 'OXILAY_TEST_PLUGINS' ) );
}
require getenv( 'OXILAY_WP_LOAD' );
wp_set_current_user( 1 );
if ( ! current_user_can( 'manage_options' ) || OXILAY_VERSION !== getenv( 'OXILAY_TEST_VERSION' ) ) {
	exit( 1 );
}
$phase = $argv[1] ?? '';
if ( 'create' === $phase ) {
	$test_id = wp_insert_post(
		array(
			'post_title'  => 'Oxilay upgrade test',
			'post_type'   => 'page',
			'post_status' => 'publish',
		)
	);
	if ( ! $test_id ) {
		exit( 1 );
	}
	update_post_meta( $test_id, '_oxilay_upgrade_fixture', 'yes' );
	update_post_meta(
		$test_id,
		'_rpb_document',
		array(
			'version' => 1,
			'blocks'  => array(
				array(
					'type'  => 'heading',
					'id'    => 'hero',
					'props' => array( 'text' => 'Original heading' ),
				),
			),
		)
	);
} else {
	$test_id = absint( $argv[2] ?? 0 );
	if ( 'yes' !== get_post_meta( $test_id, '_oxilay_upgrade_fixture', true ) ) {
		exit( 1 );
	}
}
$state = json_decode( wp_json_encode( oxilay_editor_data( $test_id ) ), true );
$live  = oxilay_get_document( $test_id );
if ( 'remove' === $phase ) {
	wp_delete_post( $test_id, true );
	exit;
}
if ( 'Original heading' !== $live['blocks'][0]['props']->text || 1 !== get_post_meta( $test_id, '_rpb_document', true )['version'] ) {
	throw new RuntimeException( 'Read or draft save changed the legacy public page.' );
}
$expected = array(
	'create'   => 'Original heading',
	'upgrade'  => 'Existing draft',
	'rollback' => 'Updated draft',
	'verify'   => 'Updated draft',
);
if ( $expected[ $phase ] !== $state['document']['blocks'][0]['props']['text'] ) {
	throw new RuntimeException( 'Draft content was lost.' );
}
if ( in_array( $phase, array( 'rollback', 'verify' ), true ) && '#11223380' !== $state['document']['blocks'][0]['style']['mobile']['title']['normal']['color'] ) {
	throw new RuntimeException( 'Responsive style was lost.' );
}
if ( 'rollback' !== $phase ) {
	$state['intent']                                 = 'verify' === $phase ? 'publish' : 'draft';
	$state['document']['blocks'][0]['props']['text'] = 'create' === $phase ? 'Existing draft' : 'Updated draft';
	if ( 'upgrade' === $phase ) {
		$state['document']['blocks'][0]['style']['mobile']['title']['normal']['color'] = '#11223380';
	}
	$request = new WP_REST_Request( 'POST', '/oxilay/v1/document/' . $test_id );
	$request->set_body_params( $state );
	$result = rest_do_request( $request );
	if ( 200 !== $result->get_status() ) {
		throw new RuntimeException( 'Cannot persist the version test.' );
	}
}
if ( 'verify' === $phase ) {
	$final = get_post_meta( $test_id, '_rpb_document', true );
	if ( 2 !== $final['version'] || 'Updated draft' !== $final['blocks'][0]['props']['text'] || metadata_exists( 'post', $test_id, OXILAY_META_KEY ) || oxilay_editor_data( $test_id )['hasDraft'] ) {
		throw new RuntimeException( 'Failed to migrate in place on publish.' );
	}
}
echo intval( $test_id );
