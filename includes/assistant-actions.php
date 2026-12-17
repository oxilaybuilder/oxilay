<?php
/**
 * Assistant intents. Model replies can suggest actions but cannot write or supply URLs.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/** Available destinations for the signed-in administrator. */
function oxilay_assistant_locations() {
	return array( 'page' => __( 'Page', 'oxilay' ) ) + ( current_user_can( 'edit_theme_options' ) ? oxilay_locations() : array() );
}

/**
 * Resolve navigation via WordPress rather than trusting a model-supplied link.
 *
 * @param string $target Requested section.
 */
function oxilay_assistant_navigation( $target ) {
	$sections = oxilay_admin_sections();
	$slug     = 'oxilay-' . $target;
	if ( 'pages' === $target ) {
		$link = array(
			'label' => __( 'Pages', 'oxilay' ),
			'url'   => oxilay_dashboard_url( 'oxilay', array( 'view' => 'pages' ) ),
		);
	} else {
		if ( 'dashboard' === $target ) {
			$slug = 'oxilay';
		}
		if ( ! isset( $sections[ $slug ] ) || ! current_user_can( $sections[ $slug ][1] ) ) {
			return new WP_Error( 'target', __( 'This section is unavailable.', 'oxilay' ), array( 'status' => 404 ) );
		}
		$link = array(
			'label' => $sections[ $slug ][0],
			'url'   => oxilay_dashboard_url( $slug ),
		);
	}
	return array(
		'message' => __( 'Open this section in Oxilay.', 'oxilay' ),
		'links'   => array( $link ),
	);
}

/**
 * Load a layout locally. The document is never sent to the model by this action.
 *
 * @param int $id Selected document.
 */
function oxilay_assistant_reuse( $id ) {
	if ( ! $id || ! oxilay_mcp_can_read( $id, array( 'scope' => 'draft' ) ) ) {
		return new WP_Error( 'source', __( 'This layout is unavailable.', 'oxilay' ), array( 'status' => 404 ) );
	}
	$current = oxilay_editor_data( $id );
	if ( is_wp_error( $current ) ) {
		return $current;
	}
	$title  = get_the_title( $id );
	$layout = oxilay_assistant_proposal(
		wp_json_encode(
			array(
				'message' => $title,
				'blocks'  => $current['document']['blocks'],
			)
		),
		false
	);
	if ( is_wp_error( $layout ) ) {
		return $layout;
	}
	return array(
		/* translators: %s is the source layout title. */
		'title'    => sprintf( __( 'Copy of %s', 'oxilay' ), $title ),
		'location' => 'page',
		'source'   => array(
			'id'       => $id,
			'revision' => $current['revision'],
			'title'    => $title,
			'location' => $current['location'] ? $current['location'] : 'page',
		),
	) + $layout;
}

/**
 * Return only editable, non-password-protected Oxilay documents.
 *
 * @param string $kind Document filter.
 * @param string $query Optional search terms.
 * @param bool   $copy Whether to prepare a copy.
 * @param string $title Proposed new title.
 */
function oxilay_assistant_search( $kind, $query, $copy = false, $title = '' ) {
	$types = array( 'page' );
	if ( current_user_can( 'edit_theme_options' ) && 'page' !== $kind ) {
		$types = 'template' === $kind ? OXILAY_TEMPLATE_TYPES : array_merge( $types, OXILAY_TEMPLATE_TYPES );
	}
	$posts = get_posts(
		array(
			'post_type'      => $types,
			'post_status'    => 'draft' === $kind ? 'draft' : array( 'draft', 'publish' ),
			'has_password'   => false,
			'posts_per_page' => 30,
			'orderby'        => 'modified',
			's'              => wp_html_excerpt( $query, 120 ),
			'search_columns' => array( 'post_title' ),
		)
	);
	$items = array();
	foreach ( $posts as $entry ) {
		$id = $entry->ID;
		if ( ! oxilay_can_edit( $id ) ) {
			continue;
		}
		$reuse = oxilay_mcp_can_read( $id, array( 'scope' => 'draft' ) );
		if ( $copy && ! $reuse ) {
			continue;
		}
		$items[] = array(
			'id'       => $id,
			'title'    => $entry->post_title ? get_the_title( $id ) : '#' . $id,
			'location' => 'page' === $entry->post_type ? 'page' : oxilay_meta( $id, '_oxilay_location' ),
			'status'   => get_post_status_object( $entry->post_status )->label,
			'editor'   => oxilay_edit_url( $id ),
			'reuse'    => $reuse,
		);
		if ( count( $items ) >= 10 ) {
			break;
		}
	}
	if ( $copy && $query ) {
		$exact = array_filter(
			$items,
			static function ( $item ) use ( $query ) {
				return 0 === strcasecmp( $item['title'], $query );
			}
		);
		if ( 1 === count( $exact ) ) {
			$items = array_values( $exact );
		}
	}
	if ( $copy && 1 === count( $items ) ) {
		$result = oxilay_assistant_reuse( $items[0]['id'] );
		if ( $title && ! is_wp_error( $result ) ) {
			$result['title'] = $title;
		}
		return $result;
	}
	return array(
		'message' => $items ? __( 'Choose a result to open or reuse.', 'oxilay' ) : __( 'No matches. Try a shorter title or ask me to create a new layout.', 'oxilay' ),
		'items'   => $items,
		'title'   => $title,
	);
}

/**
 * Resolve common requests without an API round trip or disclosure of local search results.
 *
 * @param string $prompt Client prompt.
 */
function oxilay_assistant_local( $prompt ) {
	$data = json_decode( $prompt, true );
	$text = trim( is_string( $data['request'] ?? null ) ? $data['request'] : $prompt, " \t\r\n.!?" );
	if ( preg_match( '/^(?:open|go to|buka|ke|arahkan ke) (dashboard|pages|theme builder|site settings|settings|tools|ai & mcp|mcp|pengaturan situs|pengaturan|alat)$/i', $text, $match ) ) {
		$target = strtolower( $match[1] );
		$names  = array(
			'ai & mcp'         => 'mcp',
			'pengaturan situs' => 'site-settings',
			'pengaturan'       => 'settings',
			'alat'             => 'tools',
		);
		return oxilay_assistant_navigation( $names[ $target ] ?? str_replace( ' ', '-', $target ) );
	}
	if ( preg_match( '/^(?:show|list|find|open|tampilkan|lihat|cari|buka)(?: my| semua)? (drafts?|draf|pages?|halaman|templates?)(?: (.+))?$/i', $text, $match ) ) {
		$type = strtolower( $match[1] );
		$kind = 'd' === $type[0] ? 'draft' : ( 't' === $type[0] ? 'template' : 'page' );
		return oxilay_assistant_search( $kind, sanitize_text_field( $match[2] ?? '' ) );
	}
	if ( preg_match( '/^(?:buat(?:kan)? halaman(?: baru)? dari|create (?:a )?page from|copy|salin) (template|halaman|page) ["“]?([^"”]+?)["”]?(?: (?:dengan judul|berjudul|named|called) ["“]?([^"”]+)["”]?)?$/iu', $text, $match ) && ! in_array( strtolower( $match[2] ), array( 'ini', 'this', 'di atas' ), true ) ) {
		return oxilay_assistant_search( 'template' === strtolower( $match[1] ) ? 'template' : 'page', sanitize_text_field( $match[2] ), true, sanitize_text_field( $match[3] ?? '' ) );
	}
	return null;
}

/**
 * Recover only complete top-level siblings from a truncated build.
 * Never invent missing properties or promote children of an unfinished container.
 *
 * @param string $json Untrusted provider output without Markdown delimiters.
 */
function oxilay_assistant_complete_sections( $json ) {
	$stack  = array();
	$quoted = false;
	$end    = 0;
	$length = strlen( $json );
	for ( $i = 0; $i < $length; ++$i ) {
		$char = $json[ $i ];
		if ( $quoted ) {
			if ( '\\' === $char ) {
				++$i;
			} elseif ( '"' === $char ) {
				$quoted = false;
			}
			continue;
		}
		if ( '"' === $char ) {
			$quoted = true;
		} elseif ( '{' === $char || '[' === $char ) {
			if ( count( $stack ) >= 160 ) {
				return null;
			}
			$stack[] = '{' === $char ? '}' : ']';
		} elseif ( '}' === $char || ']' === $char ) {
			if ( array_pop( $stack ) !== $char ) {
				return null;
			}
			if ( ! $stack ) {
				// The complete object may have a trailing Markdown fence or explanatory prose.
				return json_decode( substr( $json, 0, $i + 1 ), true, 160 );
			}
			if ( '}' === $char && array( '}', ']' ) === $stack ) {
				$end = $i + 1;
			}
		}
	}
	if ( ! $end || count( $stack ) < 1 ) {
		return null;
	}
	$prefix = json_decode( substr( $json, 0, $end ) . ']}', true, 160 );
	if ( ! is_array( $prefix ) || 'build' !== ( $prefix['action'] ?? 'build' ) || empty( $prefix['blocks'] ) || 'blocks' !== array_key_last( $prefix ) ) {
		return null;
	}
	$prefix['more']    = true;
	$prefix['message'] = __( 'Partial layout. Only complete sections are shown. Continue to generate the rest.', 'oxilay' );
	return $prefix;
}

/**
 * Combine already validated sections with the next proposal, checking the total document again.
 *
 * @param array $previous Prior sections, kept out of the provider request.
 * @param array $next New proposal.
 */
function oxilay_assistant_combine( $previous, $next ) {
	if ( empty( $next['document']['blocks'] ) ) {
		return new WP_Error( 'continuation', __( 'No new section was returned. Your previous layout is still available.', 'oxilay' ), array( 'status' => 422 ) );
	}
	$blocks = array_merge( $previous, json_decode( wp_json_encode( $next['document']['blocks'] ), true ) );
	$layout = oxilay_mcp_layout( $blocks );
	if ( is_wp_error( $layout ) ) {
		$layout->add_data( array( 'status' => 422 ) );
		return $layout;
	}
	return $layout + $next;
}

/**
 * Interpret a single response. Only a separate authenticated confirmation can create a draft.
 *
 * @param string $answer Model output.
 */
function oxilay_assistant_result( $answer ) {
	$json = trim( preg_replace( '/^\x60{3}(?:json)?\s*|\s*\x60{3}$/i', '', trim( $answer ) ) );
	$data = json_decode( $json, true, 160 );
	if ( ! is_array( $data ) && in_array( $json[0] ?? '', array( '{', '[' ), true ) ) {
		$data = oxilay_assistant_complete_sections( $json );
		if ( ! is_array( $data ) ) {
			return new WP_Error( 'incomplete_layout', __( 'The provider did not return a complete section. Your prompt is still here. Try the first section only or choose another model.', 'oxilay' ), array( 'status' => 422 ) );
		}
	}
	if ( ! is_array( $data ) ) {
		return array( 'message' => $answer );
	}
	if ( isset( $data[0]['type'] ) && array_values( $data ) === $data ) {
		$data = array( 'blocks' => $data );
	}
	$field  = static function ( $name ) use ( $data ) {
		return is_string( $data[ $name ] ?? null ) ? sanitize_text_field( $data[ $name ] ) : '';
	};
	$action = $field( 'action' );
	$title  = wp_html_excerpt( $field( 'title' ), 120 );
	if ( in_array( $action, array( 'update', 'draft', 'publish', 'delete', 'save' ), true ) ) {
		return new WP_Error( 'action', __( 'Nothing was saved. Ask for a layout to review first.', 'oxilay' ), array( 'status' => 422 ) );
	}
	if ( 'navigate' === $action ) {
		return oxilay_assistant_navigation( $field( 'target' ) );
	}
	if ( in_array( $action, array( 'search', 'copy' ), true ) ) {
		return oxilay_assistant_search( $field( 'kind' ), $field( 'query' ), 'copy' === $action, $title );
	}
	if ( 'build' === $action || isset( $data['blocks'] ) ) {
		$proposal = oxilay_assistant_proposal( wp_json_encode( $data ) );
		if ( is_wp_error( $proposal ) ) {
			return $proposal;
		}
		$location = $field( 'location' );
		return array(
			'title'    => $title,
			'partial'  => true === ( $data['more'] ?? false ),
			'location' => isset( oxilay_assistant_locations()[ $location ] ) ? $location : 'page',
		) + $proposal;
	}
	if ( is_string( $data['message'] ?? null ) && trim( $data['message'] ) ) {
		return array( 'message' => sanitize_textarea_field( $data['message'] ) );
	}
	return new WP_Error( 'format', __( 'No answer or editable layout was returned.', 'oxilay' ), array( 'status' => 422 ) );
}

/**
 * Stage a reviewed layout under the same permission, revision and lock checks as the editor.
 *
 * @param array $data Explicit request from the review card, never from the model.
 */
function oxilay_assistant_update( $data ) {
	$id = $data['id'] ?? null;
	if ( ! is_int( $id ) || $id < 1 || ! oxilay_mcp_can_read( $id, array( 'scope' => 'draft' ) ) ) {
		return new WP_Error( 'source', __( 'This layout is unavailable.', 'oxilay' ), array( 'status' => 404 ) );
	}
	if ( empty( $data['blocks'] ) || ! is_array( $data['blocks'] ) ) {
		return new WP_Error( 'layout', __( 'A layout is required.', 'oxilay' ), array( 'status' => 400 ) );
	}
	$layout = oxilay_mcp_layout( $data['blocks'] );
	if ( is_wp_error( $layout ) ) {
		$layout->add_data( array( 'status' => 422 ) );
		return $layout;
	}
	$save = new WP_REST_Request( 'POST' );
	$save->set_body_params(
		array(
			'id'       => $id,
			'intent'   => 'draft',
			'revision' => $data['revision'] ?? '',
			'document' => json_decode( wp_json_encode( $layout['document'] ), true ),
		)
	);
	$result = oxilay_rest_save( $save );
	if ( is_wp_error( $result ) ) {
		return $result;
	}
	return array(
		'editor' => oxilay_edit_url( $id ),
		'title'  => $result['title'],
		'status' => $result['published'] ? 'staged' : 'draft',
	);
}
