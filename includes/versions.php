<?php
/**
 * Oxilay Versions.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

// Keep snapshots out of the post_meta cache used by visitor requests.
/**
 * Build the private version history option key.
 *
 * @param int $id Post or template identifier.
 * @return string
 */
function oxilay_version_key( $id ) {
	return 'oxilay_versions_' . absint( $id );
}
/**
 * Extract restorable fields from the editor model.
 *
 * @param array $data Editor state.
 * @return array
 */
function oxilay_snapshot( $data ) {
	return array_intersect_key( $data, array_flip( array( 'document', 'settings', 'rules' ) ) );
}

/**
 * Record a bounded history while coalescing consecutive autosaves.
 *
 * @param int    $id Post or template identifier.
 * @param array  $before Previous editor state.
 * @param array  $after Updated editor state.
 * @param string $kind Save intent.
 * @throws RuntimeException On a failed write during persistence.
 */
function oxilay_record_versions( $id, $before, $after, $kind ) {
	$key      = oxilay_version_key( $id );
	$original = get_option( $key, array() );
	$rows     = $original;
	$user     = wp_get_current_user();
	$baseline = $before['published'] && ! $before['hasDraft'] ? 'published' : 'draft';
	foreach ( array( array( $before, $baseline, true ), array( $after, $kind, false ) ) as list($data, $type, $prior) ) {
		$snapshot = oxilay_snapshot( $data );
		$hash     = hash( 'sha256', wp_json_encode( $snapshot ) );
		$last     = $rows[0] ?? array();
		if ( ( $last['hash'] ?? '' ) === $hash ) {
			if ( $prior || $type === $last['kind'] || 'autosave' === $type ) {
				continue;
			}
		}
		// Frequent autosaves from one author occupy a single slot between explicit saves.
		if ( ! $prior && 'autosave' === $type && ( $last['kind'] ?? '' ) === 'autosave' && $last['author'] === $user->ID ) {
			array_shift( $rows );
		}
		array_unshift(
			$rows,
			array(
				'id'       => wp_generate_uuid4(),
				'kind'     => $type,
				'hash'     => $hash,
				'time'     => time(),
				'author'   => $prior ? 0 : $user->ID,
				'name'     => $prior ? 'Previous version' : $user->display_name,
				'snapshot' => json_decode( wp_json_encode( $snapshot ), true ),
			)
		);
	}
	$rows = array_slice( $rows, 0, 20 );
	// Bound the storage of large pages as well as the number of versions.
	while ( isset( $rows[2] ) ) {
		$bytes = strlen( maybe_serialize( $rows ) );
		if ( $bytes <= 4194304 ) {
			break;
		}
		array_pop( $rows );
	}
	if ( $rows !== $original && ! update_option( $key, $rows, false ) ) {
		throw new RuntimeException( 'Could not save version history.' );
	}
}

/**
 * Return version summaries or a sanitized snapshot.
 *
 * @param WP_REST_Request $request Authenticated REST request.
 * @return array|WP_Error
 */
function oxilay_read_versions( $request ) {
	$id     = absint( $request['id'] );
	$rows   = get_option( oxilay_version_key( $id ), array() );
	$wanted = $request->get_param( 'version_id' );
	$list   = array();
	foreach ( $rows as $record ) {
		if ( $wanted === $record['id'] ) {
			$snapshot = $record['snapshot'];
			$doc      = oxilay_sanitize_document( $snapshot['document'] );
			if ( is_wp_error( $doc ) ) {
				return $doc;
			}
			$snapshot['document'] = $doc;
			return $snapshot;
		}
		$blocks = $record['snapshot']['document']['blocks'];
		$first  = $blocks[0] ?? array();
		while ( ! empty( $first['children'][0] ) ) {
			$first = $first['children'][0];
		}
		$label             = $first['props']['text'] ?? $first['props']['title'] ?? $first['type'] ?? '';
		$record['summary'] = $blocks ? wp_html_excerpt( wp_strip_all_tags( is_string( $label ) ? $label : '' ), 48, '…' ) : 'Empty document';
		unset( $record['snapshot'], $record['hash'], $record['author'] );
		$list[] = $record;
	}
	return null === $wanted ? $list : new WP_Error( 'version_missing', 'This version is no longer available.', array( 'status' => 404 ) );
}
add_action(
	'rest_api_init',
	static function () {
		register_rest_route(
			'oxilay/v1',
			'/versions/(?P<id>\d+)',
			array(
				'methods'             => 'GET',
				'callback'            => 'oxilay_read_versions',
				'permission_callback' => static function ( $r ) {
					return oxilay_can_edit( absint( $r['id'] ) );
				},
			)
		);
	}
);
add_action(
	'deleted_post',
	static function ( $id, $post ) {
		if ( 'page' === $post->post_type || in_array( $post->post_type, OXILAY_TEMPLATE_TYPES, true ) ) {
			delete_option( oxilay_version_key( $id ) );
		}
	},
	10,
	2
);

// Only the authenticated editor can renew its own REST and preview tokens.
add_action(
	'wp_ajax_oxilay_editor_session',
	static function () {
		check_ajax_referer( 'oxilay_editor_session', 'sessionNonce' );
		$id = absint( $_POST['document'] ?? 0 );
		if ( 'refresh' !== sanitize_key( wp_unslash( $_SERVER['HTTP_X_OXILAY_SESSION'] ?? '' ) ) || ! oxilay_can_edit( $id )
		|| absint( $_POST['user'] ?? 0 ) !== get_current_user_id() ) {
			wp_send_json_error( null, 403 );
		}
		wp_send_json_success(
			array(
				'sessionNonce' => wp_create_nonce( 'oxilay_editor_session' ),
				'nonce'        => wp_create_nonce( 'wp_rest' ),
				'previewToken' => wp_create_nonce( 'oxilay_preview_' . $id ),
			)
		);
	}
);
