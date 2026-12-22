<?php
/**
 * Oxilay Theme.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * WP Super Cache cannot infer which public URLs depend on an internal template.
 * Refresh this site's page cache only when shared output actually changes.
 */
function oxilay_clear_site_cache() {
	if ( defined( 'WPSC_VERSION_ID' ) && function_exists( 'wp_cache_clear_cache' ) ) {
		wp_cache_clear_cache( is_multisite() ? get_current_blog_id() : 0 );
	}
}

/** Site Settings can affect every published layout. */
add_action( 'add_option_oxilay_design', 'oxilay_clear_site_cache', 10, 0 );
add_action( 'update_option_oxilay_design', 'oxilay_clear_site_cache', 10, 0 );
add_action( 'delete_option_oxilay_design', 'oxilay_clear_site_cache', 10, 0 );

add_action(
	'transition_post_status',
	static function ( $new_status, $old_status, $post ) {
		if ( 'publish' === $old_status && 'publish' !== $new_status && in_array( $post->post_type, OXILAY_TEMPLATE_TYPES, true ) ) {
			oxilay_clear_site_cache();
		}
	},
	10,
	3
);
add_action(
	'deleted_post',
	static function ( $id, $post ) {
		if ( 'publish' === $post->post_status && in_array( $post->post_type, OXILAY_TEMPLATE_TYPES, true ) ) {
			oxilay_clear_site_cache();
		}
	},
	10,
	2
);

/**
 * List supported template locations.
 *
 * @return array
 */
function oxilay_locations() {
	return array(
		'header' => __( 'Header', 'oxilay' ),
		'footer' => __( 'Footer', 'oxilay' ),
		'single' => __( 'Single Post', 'oxilay' ),
		'404'    => __( '404 Page', 'oxilay' ),
	);
}
add_action(
	'init',
	static function () {
		foreach ( OXILAY_TEMPLATE_TYPES as $type ) {
			register_post_type(
				$type,
				array(
					'label'           => 'Theme Templates',
					'public'          => false,
					'show_ui'         => false,
					'supports'        => array( 'title' ),
					'capability_type' => 'page',

					'map_meta_cap'    => true,
				)
			);
		}
	}
);

/**
 * Read template display conditions or include all by default.
 *
 * @param int $id Post or template identifier.
 * @return array
 */
function oxilay_rules( $id ) {
	$value = oxilay_meta( $id, '_oxilay_rules' );
	return is_array( $value ) ? $value : array(
		array(
			'mode'   => 'include',
			'target' => 'all',
			'id'     => 0,
		),
	);
}
/**
 * Fetch published template identifiers for one location.
 *
 * @param string $location Template location.
 * @return array
 */
function oxilay_template_ids( $location ) {
	return get_posts(
		array(
			'post_type'        => OXILAY_TEMPLATE_TYPES,
			'post_status'      => 'publish',
			'numberposts'      => -1,
			'fields'           => 'ids',
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Match current and legacy keys on the template types only.
				'relation' => 'OR',
				array(
					'key'   => '_oxilay_location',
					'value' => $location,
				),
				array(
					'key'   => OXILAY_LEGACY_META['_oxilay_location'],
					'value' => $location,
				),
			),
			'orderby'          => 'ID',

			'order'            => 'ASC',

			'suppress_filters' => false,
		)
	);
}
// A template's score is its most specific matching include. Any matching exclusion wins.
/**
 * Rank the most specific include after applying exclusions.
 *
 * @param array $rules Template conditions.
 * @param int   $post_id Context post identifier.
 * @param array $categories Post category identifiers.
 * @return int
 */
function oxilay_score( $rules, $post_id, $categories ) {
	$score = 0;
	foreach ( $rules as $r ) {
		$weight = 0;
		if ( 'all' === $r['target'] ) {
			$weight = 1;
		}
		if ( 'category' === $r['target'] && in_array( $r['id'], $categories, true ) ) {
			$weight = 2;
		}
		if ( 'entry' === $r['target'] && $post_id && $r['id'] === $post_id ) {
			$weight = 3;
		}
		if ( $weight && 'exclude' === $r['mode'] ) {
			return 0;
		}
		$score = max( $score, $weight );
	}
	return $score;
}
/**
 * Validate display conditions against the selected location.
 *
 * @param mixed  $input Candidate settings.
 * @param string $location Template location.
 * @return array|WP_Error
 */
function oxilay_validate_rules( $input, $location ) {
	if ( ! is_array( $input ) || ! $input ) {
		return new WP_Error( 'conditions', 'Add an include condition.', array( 'status' => 400 ) );
	}
	$rules = array();
	foreach ( $input as $r ) {
		$mode   = $r['mode'] ?? '';
		$target = $r['target'] ?? '';
		$id     = absint( $r['id'] ?? 0 );
		$valid  = 'all' === $target;
		if ( '404' !== $location && 'entry' === $target ) {
			$valid = in_array( get_post_type( $id ), 'single' === $location ? array( 'post' ) : array( 'post', 'page' ), true );
		}
		if ( 'single' === $location && 'category' === $target ) {
			$valid = (bool) term_exists( $id, 'category' );
		}
		if ( ! $valid || ! in_array( $mode, array( 'include', 'exclude' ), true ) ) {
			return new WP_Error( 'conditions', 'Choose a valid display condition.', array( 'status' => 400 ) );
		}
		$rules[] = compact( 'mode', 'target', 'id' );
	}
	if ( ! in_array( 'include', array_column( $rules, 'mode' ), true ) ) {
		return new WP_Error( 'conditions', 'Add an include condition.', array( 'status' => 400 ) );
	}
	return $rules;
}
/**
 * Check for overlapping template priorities before publication.
 *
 * @param int    $id Post or template identifier.
 * @param string $location Template location.
 * @param array  $rules Template conditions.
 * @return bool|WP_Error
 */
function oxilay_check_conflicts( $id, $location, $rules ) {
	foreach ( oxilay_template_ids( $location ) as $other ) {
		if ( $other === $id ) {
			continue;
		}
		$existing = oxilay_rules( $other );
		foreach ( $rules as $a ) {
			foreach ( $existing as $b ) {
				if ( 'include' !== $a['mode'] || 'include' !== $b['mode'] || $a['target'] !== $b['target'] ) {
					continue;
				}
				if ( 'entry' === $a['target'] && $a['id'] !== $b['id'] ) {
					continue;
				}
				$post_id = 'entry' === $a['target'] ? $a['id'] : 0;
				$cats    = 'category' === $a['target'] ? array( $a['id'], $b['id'] ) : ( $post_id ? wp_get_post_categories( $post_id ) : array() );
				$score   = oxilay_score( $rules, $post_id, $cats );
				if ( $score && oxilay_score( $existing, $post_id, $cats ) === $score ) {
					return new WP_Error( 'condition_conflict', 'Overlapping display conditions with “' . get_the_title( $other ) . '”. Change an include or exclusion.', array( 'status' => 409 ) );
				}
			}
		}
	}
	return true;
}
/**
 * Resolve the winning template for this request.
 *
 * @param string $location Template location.
 * @return int
 */
function oxilay_match( $location ) {
	$preview = oxilay_preview_request();
	if ( $preview && $preview['location'] === $location ) {
		return $preview['id'];
	}
	static $cache = array();
	if ( isset( $cache[ $location ] ) ) {
		return $cache[ $location ];
	}
	$id     = is_singular() ? (int) get_queried_object_id() : 0;
	$cats   = $id && is_singular( 'post' ) ? wp_get_post_categories( $id ) : array();
	$winner = 0;
	$best   = 0;
	foreach ( oxilay_template_ids( $location ) as $candidate ) {
		$score = oxilay_score( oxilay_rules( $candidate ), $id, $cats );
		if ( $score > $best ) {
			$best   = $score;
			$winner = $candidate;
		}
	}
	$cache[ $location ] = $winner;
	return $winner;
}
/**
 * Find a matching post or missing-page template.
 *
 * @return int
 */
function oxilay_body_template() {
	$preview = oxilay_preview_request();
	if ( $preview && in_array( $preview['location'], array( 'single', '404' ), true ) ) {
		return $preview['id'];
	}
	if ( is_404() ) {
		return oxilay_match( '404' );
	}
	return is_singular( 'post' ) ? oxilay_match( 'single' ) : 0;
}
/**
 * Resolve a theme part before wp_head() so interactive blocks register their imports.
 * Classic themes use get_header() and get_footer() at their usual positions.
 *
 * @param string $location Header or footer.
 * @return string
 */
function oxilay_shell_part( $location ) {
	$html = oxilay_location_html( $location );
	if ( $html || ! wp_is_block_theme() ) {
		return $html;
	}
	$part = get_block_template( get_stylesheet() . '//' . $location, 'wp_template_part' );
	return empty( $part->content ) ? '' : do_blocks( $part->content );
}

/**
 * Render a header or footer if a published template matches.
 *
 * @param string $location Template location.
 * @return string
 */
function oxilay_location_html( $location ) {
	$id = oxilay_match( $location );
	return $id ? '<' . $location . ' class="oxilay-location">' . oxilay_render_document( $id, is_singular() ? get_queried_object_id() : 0 ) . '</' . $location . '>' : '';
}
add_filter(
	'render_block_core/template-part',
	static function ( $html, $block ) {
		$slug = $block['attrs']['slug'] ?? '';
		$area = $block['attrs']['area'] ?? $slug;
		if ( ! in_array( $area, array( 'header', 'footer' ), true ) && $slug ) {
			$part = get_block_template( ( $block['attrs']['theme'] ?? get_stylesheet() ) . '//' . $slug, 'wp_template_part' );
			$area = $part->area ?? '';
		}
		$replacement = in_array( $area, array( 'header', 'footer' ), true ) ? oxilay_location_html( $area ) : '';
		return $replacement ? $replacement : $html;
	},
	10,
	2
);
add_filter(
	'template_include',
	static function ( $path ) {
		if ( oxilay_body_template() || ( ! wp_is_block_theme() && ( oxilay_match( 'header' ) || oxilay_match( 'footer' ) ) ) ) {
			return OXILAY_DIR . '/views/theme.php';
		}
		return $path;
	},
	99
);
