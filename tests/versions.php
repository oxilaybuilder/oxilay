<?php
/**
 * Integration checks for Versions.
 *
 * @package Oxilay
 */

// CLI only. Creates and then removes a private set of WordPress fixtures.
if ( 'cli' !== PHP_SAPI || ! getenv( 'OXILAY_WP_LOAD' ) || '1' !== getenv( 'OXILAY_DESIGN_TEST' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
/**
 * Assert an integration test expectation.
 *
 * @param bool   $ok Test result.
 * @param string $msg Failure message.
 * @throws RuntimeException On a failed test assertion.
 */
function assert_version( $ok, $msg ) {
	if ( ! $ok ) {
		throw new RuntimeException( esc_html( $msg ) );
	}
}
/**
 * Dispatch a local version history test request.
 *
 * @param mixed      $test_id Input data.
 * @param string     $route REST endpoint.
 * @param array|null $body Optional request data.
 * @return WP_REST_Response
 */
function version_request( $test_id, $route, $body = null ) {
	$request = new WP_REST_Request( null === $body ? 'GET' : 'POST', "/oxilay/v1/$route/$test_id" );
	if ( null !== $body ) {
		$request->set_body_params( $body );
	}
	return rest_do_request( $request );
}
wp_set_current_user( 1 );
assert_version( current_user_can( 'manage_options' ), 'Use a disposable WordPress site with test admin ID 1.' );
foreach ( array( 'page', 'oxilay_template' ) as $test_type ) {
	$test_id = wp_insert_post(
		array(
			'post_title'  => 'Version test',
			'post_type'   => $test_type,
			'post_status' => 'publish',
		)
	);
	assert_version( $test_id, 'Unable to create test fixture' );
	try {
		if ( 'oxilay_template' === $test_type ) {
			update_post_meta( $test_id, '_oxilay_location', 'header' );
		}
		$read            = static function () use ( $test_id ) {
			return version_request( $test_id, 'document' )->get_data();
		};
		$versions        = static function () use ( $test_id ) {
			return version_request( $test_id, 'versions' )->get_data();
		};
		$base            = $read();
		$send            = static function ( $name, $auto = false, $intent = 'draft' ) use ( $test_id, $read ) {
			$data                       = $read();
			$data['intent']             = $intent;
			$data['autosave']           = $auto;
			$data['document']['blocks'] = array(
				array(
					'type'  => 'heading',
					'id'    => 'one',
					'name'  => 'Hero',
					'props' => array( 'text' => $name ),
				),
			);
			return version_request( $test_id, 'document', $data );
		};
				$invalid = $base;
		unset( $invalid['revision'] );
		assert_version( 428 === version_request( $test_id, 'document', $invalid )->get_status(), 'Reject missing revision' );
		$invalid['revision'] = '';
		assert_version( 428 === version_request( $test_id, 'document', $invalid )->get_status(), 'Reject blank revision' );
		$invalid                       = $base;
		$invalid['document']['blocks'] = array(
			array(
				'type'     => 'container',
				'id'       => 'bad',
				'children' => 'truncated',
			),
		);
		assert_version( 400 === version_request( $test_id, 'document', $invalid )->get_status(), 'Reject truncated children' );
		assert_version( $base['revision'] === $read()['revision'], 'Rejected saves cannot change document' );
		assert_version( $send( 'First', true )->get_status() === 200, 'Save autosave' );
		assert_version( $send( 'Second', true )->get_status() === 200, 'Update autosave' );
		assert_version( count( $versions() ) === 2, 'Coalesce autosaves' );
		// Reject the final history write after the post and metadata have changed.
		$before_failure = $read();
		$stop_write     = static function ( $new_value, $old_value ) {
			return $old_value;
		};
		$hook           = 'pre_update_option_' . oxilay_version_key( $test_id );
		add_filter( $hook, $stop_write, 10, 2 );
		try {
			assert_version( 500 === $send( 'Must roll back', false, 'publish' )->get_status(), 'Detect failed version write' );
		} finally {
			remove_filter( $hook, $stop_write );
		}
		assert_version( $before_failure['revision'] === $read()['revision'], 'Restore exact staged revision after failed publish' );
		assert_version( count( $versions() ) === 2, 'Keep previous history on rollback' );
		assert_version( array() === oxilay_get_document( $test_id )['blocks'], 'Draft must not alter live page' );
		$base['intent'] = 'publish';
		assert_version( version_request( $test_id, 'document', $base )->get_status() === 409, 'Reject stale save' );
		wp_set_current_user( 0 );
		assert_version( in_array( version_request( $test_id, 'versions' )->get_status(), array( 401, 403 ), true ), 'Deny anonymous history' );
		wp_set_current_user( 1 );
		for ( $i = 0;$i < 22;$i++ ) {
			assert_version( $send( 'Draft ' . $i )->get_status() === 200, 'Manual save' );
		}
		assert_version( count( $versions() ) === 20, 'Retention bound' );
		assert_version( ! isset( $versions()[0]['snapshot'] ), 'List has no full documents' );
		$req = new WP_REST_Request( 'GET', "/oxilay/v1/versions/$test_id" );
		$req->set_param( 'version_id', $versions()[1]['id'] );
		$previous = rest_do_request( $req )->get_data();
		assert_version( 'Draft 20' === $previous['document']['blocks'][0]['props']->text, 'Read selected version' );
		assert_version( 'Hero' === $previous['document']['blocks'][0]['name'], 'Structure label persisted' );
		update_post_meta( $test_id, '_dcb_draft', array( 'document' => $base['document'] ) );
		assert_version( $send( 'Published', false, 'publish' )->get_status() === 200, 'Explicit publish' );
		assert_version( ! $read()['hasDraft'] && 'Published' === oxilay_get_document( $test_id )['blocks'][0]['props']->text, 'Live version' );
	} finally {
		wp_set_current_user( 1 );
		wp_delete_post( $test_id, true );
	}
	assert_version( false === get_option( oxilay_version_key( $test_id ) ), 'Clean up on permanent delete' );
}
echo "Version access, conflicts, draft isolation, retention, cleanup and template saves passed.\n";
