<?php
/**
 * Oxilay Api.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

// Keep private documents, credentials and previews out of shared HTTP caches.
add_filter(
	'rest_post_dispatch',
	static function ( $response, $server, $request ) {
		if ( preg_match( '#^/(?:oxilay/v1/|(?:dacsora-builder|rustpress)/v1/(?:document|render)/)#i', $request->get_route() ) ) {
			$response->header( 'Cache-Control', 'private, no-store, max-age=0' );
		}
		return $response;
	},
	10,
	3
);

/**
 * Check post access and template management capabilities.
 *
 * @param int $id Post or template identifier.
 * @return bool
 */
function oxilay_can_edit( $id ) {
	$type = get_post_type( $id );
	return oxilay_builder_allowed() && ( 'page' === $type || in_array( $type, OXILAY_TEMPLATE_TYPES, true ) ) && current_user_can( 'edit_post', $id )
		&& ( 'page' === $type || current_user_can( 'edit_theme_options' ) );
}
/**
 * Assemble live and staged data with a conflict detection hash.
 *
 * @param int $id Post or template identifier.
 * @return array|WP_Error
 */
function oxilay_editor_data( $id ) {
	$draft = oxilay_meta( $id, '_oxilay_draft' );
	if ( metadata_exists( 'post', $id, oxilay_meta_key( $id, '_oxilay_draft' ) ) && ( ! is_array( $draft ) || ! isset( $draft['document'] ) || ! is_array( $draft['rules'] ?? array() ) || ! is_array( $draft['settings'] ?? array() ) ) ) {
		return new WP_Error( 'invalid_draft', 'Cannot read the existing draft. Restore a backup before saving.', array( 'status' => 409 ) );
	}
	$doc = isset( $draft['document'] ) ? oxilay_sanitize_document( $draft['document'] ) : oxilay_get_document( $id );
	if ( is_wp_error( $doc ) ) {
		return $doc;
	}
	$rules    = $draft['rules'] ?? oxilay_rules( $id );
	$live     = oxilay_page_settings( $id );
	$settings = $live ? array_replace( $live, $draft['settings'] ?? array() ) : null;
	return array(
		'document'  => $doc,
		'rules'     => $rules,
		'settings'  => $settings,
		'location'  => oxilay_meta( $id, '_oxilay_location' ),
		'hasDraft'  => isset( $draft['document'] ),
		'published' => 'publish' === get_post_status( $id ),
		'title'     => get_the_title( $id ),
		'permalink' => get_permalink( $id ),
		'revision'  => hash( 'sha256', wp_json_encode( array( $doc, $rules, $settings, $live, get_post_status( $id ), isset( $draft['document'] ) ) ) ),
	);
}
/**
 * Validate and persist one revision under a document lock.
 *
 * @param WP_REST_Request $request Authenticated REST request.
 * @param bool            $conditions_only Update only the template rules.
 * @return array|WP_Error
 * @throws RuntimeException On a failed write during persistence.
 */
function oxilay_rest_save( $request, $conditions_only = false ) {
	global $wpdb;
	$id       = absint( $request['id'] );
	$location = oxilay_meta( $id, '_oxilay_location' );
	$action   = $conditions_only ? 'save' : ( $request->get_param( 'intent' ) ?? 'save' );
	if ( ! in_array( $action, array( 'save', 'draft', 'publish' ), true ) ) {
		return new WP_Error( 'intent', 'Invalid save action.', array( 'status' => 400 ) );
	}
	$doc = $conditions_only ? null : oxilay_sanitize_document( apply_filters( 'oxilay/document/before_validate', $request->get_param( 'document' ), $id ) ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
	if ( is_wp_error( $doc ) ) {
		return $doc;
	}
	if ( 'publish' === $action && ! current_user_can( 'publish_pages' ) ) {
		return new WP_Error( 'publish', 'Publishing permission required.', array( 'status' => 403 ) );
	}
	$lock = 'oxilay:' . md5( $wpdb->prefix . ':' . ( $location ? $location : $id ) );
	if ( '1' !== (string) $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 3)', $lock ) ) ) { // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Connection locks must execute on this connection.
		return new WP_Error( 'busy', 'Another save is in progress. Try again.', array( 'status' => 409 ) );
	}
	try {
		wp_cache_delete( $id, 'posts' );
		wp_cache_delete( $id, 'post_meta' );
		wp_cache_delete( oxilay_version_key( $id ), 'options' );
		wp_cache_delete( 'notoptions', 'options' );
		$current = oxilay_editor_data( $id );
		if ( is_wp_error( $current ) ) {
			return $current;
		}
		if ( $conditions_only ) {
			$doc    = $current['document'];
			$action = $current['hasDraft'] ? 'draft' : 'save';
			if ( ! $location || ! is_array( $request['rules'] ) ) {
				return new WP_Error( 'conditions', 'Template rules required.', array( 'status' => 400 ) );
			}
			if ( $current['published'] && ! $current['hasDraft'] && ! current_user_can( 'publish_pages' ) ) {
				return new WP_Error( 'publish', 'Publishing permission required.', array( 'status' => 403 ) );
			}
		}
		if ( ! is_string( $request['revision'] ) || '' === $request['revision'] ) {
			return new WP_Error( 'revision_required', 'Read the latest document before saving.', array( 'status' => 428 ) );
		}
		if ( $request['revision'] !== $current['revision'] ) {
			return new WP_Error( 'revision', 'This document changed in another editor. Reload before saving.', array( 'status' => 409 ) );
		}
		$rules = $location ? oxilay_validate_rules( $request['rules'] ?? $current['rules'], $location ) : array();
		if ( is_wp_error( $rules ) ) {
			return $rules;
		}
		$settings = $current['settings'];
		if ( ! $conditions_only && $settings && $request->has_param( 'settings' ) && ! ( $location && null === $request['settings'] ) ) {
			$settings = oxilay_clean_page_settings( $request['settings'], $settings );
			if ( is_wp_error( $settings ) ) {
				return $settings;
			}
		}
		$staged = $conditions_only ? $current['hasDraft'] : ( 'draft' === $action && ! in_array( get_post_status( $id ), array( 'draft', 'auto-draft' ), true ) );
		if ( $location && ! $staged && ( $current['published'] || 'publish' === $action ) ) {
			$valid = oxilay_check_conflicts( $id, $location, $rules );
			if ( is_wp_error( $valid ) ) {
				return $valid;
			}
		}
		if ( false === $wpdb->query( 'START TRANSACTION' ) ) { // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- WordPress has no transaction wrapper.
			return new WP_Error( 'transaction', 'Could not begin the save.', array( 'status' => 500 ) );
		}
		try {
			$values = $staged ? array(
				'_oxilay_draft' => array(
					'document' => $doc,
					'rules'    => $rules,
					'settings' => $settings,
				),
			) : array( OXILAY_META_KEY => $doc );
			if ( $settings && ! $staged ) {
				$values['_oxilay_page'] = array_intersect_key( $settings, array_flip( array( 'layout', 'hideTitle', 'background', 'spacing', 'appearance', 'backgroundImage' ) ) );
				if ( (int) get_post_thumbnail_id( $id ) !== $settings['featuredImage'] ) {
					$values['_thumbnail_id'] = $settings['featuredImage'];
				}
			}
			if ( $location && ! $staged ) {
				$values['_oxilay_rules'] = $rules;
			}
			if ( $conditions_only ) {
				// Keep the exact document and page metadata, even for older schemas.
				$values = $staged ? array( '_oxilay_draft' => array_replace( oxilay_meta( $id, '_oxilay_draft' ), array( 'rules' => $rules ) ) ) : array( '_oxilay_rules' => $rules );
			}
			foreach ( $values as $key => $value ) {
				$key = oxilay_meta_key( $id, $key );
				// Slashing JSON strings in WP metadata requires arrays rather than nested objects.
				$encoded = wp_json_encode( $value );
				if ( false === $encoded ) {
					throw new RuntimeException( 'Document encoding failed.' );
				}
				$value = json_decode( $encoded, true );
				if ( maybe_serialize( get_post_meta( $id, $key, true ) ) !== maybe_serialize( $value ) && ! update_post_meta( $id, $key, wp_slash( $value ) ) ) {
					throw new RuntimeException( 'Document write failed.' );
				}
			}
			if ( ! $conditions_only && ! $staged ) {
				// Clear both generations so an older draft cannot reappear after publishing.
				foreach ( array( '_oxilay_draft', OXILAY_LEGACY_META['_oxilay_draft'] ) as $draft_key ) {
					if ( metadata_exists( 'post', $id, $draft_key ) && ! delete_post_meta( $id, $draft_key ) ) {
						throw new RuntimeException( 'Draft update failed.' );
					}
				}
			}
			$status      = get_post_status( $id );
			$next_status = 'publish' === $action ? 'publish' : ( 'auto-draft' === $status ? 'draft' : $status );
			$post_fields = array(
				'ID'          => $id,
				'post_status' => $next_status,
			);
			if ( $settings && ! $staged ) {
				$post_fields['post_title']   = $settings['title'];
				$post_fields['post_excerpt'] = $settings['excerpt'];
			}
			if ( ! $conditions_only && ( $next_status !== $status || 'publish' === $action || ( $settings && ! $staged ) ) ) {
				$result = wp_update_post( wp_slash( $post_fields ), true );
				if ( is_wp_error( $result ) ) {
					throw new RuntimeException( $result->get_error_message() );
				}
			}
			$updated = oxilay_editor_data( $id );
			if ( is_wp_error( $updated ) ) {
				throw new RuntimeException( $updated->get_error_message() );
			}
			$kind = $updated['published'] && ! $updated['hasDraft'] ? 'published' : 'draft';
			if ( 'draft' === $action && true === $request->get_param( 'autosave' ) ) {
				$kind = 'autosave';
			}
			oxilay_record_versions( $id, $current, $updated, $kind );
			if ( false === $wpdb->query( 'COMMIT' ) ) { // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- WordPress has no transaction wrapper.
				throw new RuntimeException( 'Could not commit document.' );
			}
		} catch ( Throwable $error ) {
			$wpdb->query( 'ROLLBACK' ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- WordPress has no transaction wrapper.
			wp_cache_delete( oxilay_version_key( $id ), 'options' );
			clean_post_cache( $id );
			return new WP_Error( 'save_failed', $error->getMessage(), array( 'status' => 500 ) );
		}
		// Purge only after a successful commit, including conditions-only changes.
		if ( $location && ! $staged && $updated['published'] && $updated['revision'] !== $current['revision'] ) {
			oxilay_clear_site_cache();
		}
		do_action( 'oxilay/document/saved', $id, $doc, $action ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		return array_merge( $updated, array( 'saved' => true ) );
	} finally {
		$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Connection locks must execute on this connection.
	}
}
/**
 * Render selected blocks without writing a document.
 *
 * @param WP_REST_Request $request Authenticated REST request.
 * @return array|WP_Error
 */
function oxilay_rest_render( $request ) {
	$id      = absint( $request['id'] );
	$context = absint( $request['context'] );
	if ( $context && ! ( $context === $id && 'page' === get_post_type( $id ) ) && ( 'post' !== get_post_type( $context ) || 'publish' !== get_post_status( $context ) ) ) {
		return new WP_Error( 'context', 'Select a published article.', array( 'status' => 400 ) );
	}
	$doc = oxilay_sanitize_document(
		array(
			'version' => 2,
			'blocks'  => $request['blocks'],
		)
	);
	if ( is_wp_error( $doc ) ) {
		return $doc;
	}
	if ( $request->get_param( 'validateOnly' ) ) {
		return array( 'blocks' => $doc['blocks'] );
	}
	if ( $context === $id && 'page' === get_post_type( $id ) && $request->has_param( 'settings' ) ) {
		$settings = oxilay_clean_page_settings( $request['settings'], oxilay_page_settings( $id ) );
		if ( is_wp_error( $settings ) ) {
			return $settings;
		}
		oxilay_preview_post_fields( $id, $settings );
	}
	$design = null;
	if ( $request->has_param( 'design' ) && current_user_can( 'edit_theme_options' ) ) {
		$design = oxilay_clean_design( $request['design'] );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
	}
	$html = '';
	foreach ( $doc['blocks'] as $b ) {
		$html .= oxilay_render_block( $b, $id, $context, $design, true );
	}
	return array( 'html' => $html );
}
add_action(
	'rest_api_init',
	static function () {
		$allowed = static function ( $r ) {
			return oxilay_can_edit( absint( $r['id'] ) );
		};
		register_rest_route(
			'oxilay/v1',
			'/conditions/(?P<id>\d+)',
			array(
				'methods'             => array( 'GET', 'POST' ),
				'permission_callback' => static function ( $r ) {
					$id = absint( $r['id'] );
					return in_array( get_post_type( $id ), OXILAY_TEMPLATE_TYPES, true ) && oxilay_can_edit( $id );
				},
				'callback'            => static function ( $r ) {
					$id = absint( $r['id'] );
					$reading = 'GET' === $r->get_method();
					$data = $reading ? oxilay_editor_data( $id ) : oxilay_rest_save( $r, true );
					if ( is_wp_error( $data ) ) {
						return $data;
					}
					$result = array_intersect_key( $data, array_flip( array( 'location', 'rules', 'revision', 'hasDraft', 'published', 'title' ) ) );
					$result['summary'] = oxilay_admin_conditions( $id, $data['rules'] );
					if ( $reading && '404' !== $data['location'] ) {
						$result['entries'] = oxilay_condition_entries();
						$result['categories'] = 'single' === $data['location'] ? wp_list_pluck( get_categories( array( 'hide_empty' => false ) ), 'name', 'term_id' ) : array();
					}
					return $result;
				},
			)
		);
		$routes = array(
			array(
				'methods'             => 'GET',
				'permission_callback' => $allowed,
				'callback'            => static function ( $r ) {
								return oxilay_editor_data( absint( $r['id'] ) );
				},
			),
			array(
				'methods'             => WP_REST_Server::EDITABLE,
				'permission_callback' => $allowed,
				'callback'            => 'oxilay_rest_save',
			),
		);
		foreach ( array( 'oxilay/v1', 'dacsora-builder/v1', 'rustpress/v1' ) as $namespace ) {
			register_rest_route( $namespace, '/document/(?P<id>\d+)', $routes );
		}
		foreach ( array( 'oxilay/v1', 'dacsora-builder/v1' ) as $namespace ) {
			register_rest_route(
				$namespace,
				'/render/(?P<id>\d+)',
				array(
					'methods'             => 'POST',
					'permission_callback' => $allowed,
					'callback'            => 'oxilay_rest_render',
				)
			);
		}
	}
);
