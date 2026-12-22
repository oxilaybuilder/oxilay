<?php
/**
 * WordPress administration, kept separate from the fullscreen editor.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Load the same local color controls in the editor and Site Settings.
 */
function oxilay_enqueue_color_picker() {
	wp_enqueue_style( 'oxilay-color-picker', oxilay_asset_url( 'assets/css/color-picker.css' ), array(), OXILAY_VERSION );
	wp_enqueue_script( 'oxilay-color-picker', oxilay_asset_url( 'assets/js/color-picker.js' ), array(), OXILAY_VERSION, true );
}

/**
 * Role exclusions can only narrow the permissions WordPress already grants.
 *
 * @return bool
 */
function oxilay_builder_allowed() {
	$denied = (array) get_option( 'oxilay_excluded_roles', array() );
	return ! $denied || current_user_can( 'manage_options' ) || ! array_intersect( $denied, wp_get_current_user()->roles );
}

/**
 * Get screens and their required capabilities.
 *
 * @return array
 */
function oxilay_admin_sections() {
	return array(
		'oxilay'               => array( __( 'Dashboard', 'oxilay' ), 'edit_pages' ),
		'oxilay-theme-builder' => array( __( 'Theme Builder', 'oxilay' ), 'edit_theme_options' ),
		'oxilay-site-settings' => array( __( 'Site Settings', 'oxilay' ), 'edit_theme_options' ),
		'oxilay-mcp'           => array( __( 'AI & MCP', 'oxilay' ), 'manage_options' ),
		'oxilay-settings'      => array( __( 'Settings', 'oxilay' ), 'manage_options' ),
		'oxilay-tools'         => array( __( 'Tools', 'oxilay' ), 'manage_options' ),
	);
}

add_action(
	'admin_menu',
	static function () {
		// WordPress checks for unknown menu slugs before admin_init.
		$page = oxilay_admin_route( 'page' );
		if ( isset( oxilay_admin_sections()[ $page ] ) && ! oxilay_builder_allowed() ) {
			wp_die( esc_html__( 'Your role does not have access to Oxilay. Contact the site administrator.', 'oxilay' ), 403 );
		}
		if ( ! oxilay_builder_allowed() || ! current_user_can( 'edit_pages' ) ) {
			return;
		}
		add_menu_page( 'Oxilay', 'Oxilay', 'edit_pages', 'oxilay', 'oxilay_admin_screen', OXILAY_URL . 'assets/oxilay-logo.svg', 58 );
		foreach ( oxilay_admin_sections() as $slug => $section ) {
			add_submenu_page( 'oxilay', $section[0] . ' · Oxilay', $section[0], $section[1], $slug, 'oxilay_admin_screen' );
		}
	}
);

add_action(
	'admin_enqueue_scripts',
	static function ( $hook ) {
		if ( ! current_user_can( 'edit_pages' ) || ! oxilay_builder_allowed() ) {
			return;
		}
		// The same logo is also used at full size in the editor.
		wp_add_inline_style( 'common', '#adminmenu #toplevel_page_oxilay .wp-menu-image img{width:18px;height:18px;padding-top:8px}' );
		$slug = oxilay_admin_route( 'page' );
		if ( ! isset( oxilay_admin_sections()[ $slug ] ) || ( 'oxilay' === $slug && absint( oxilay_admin_route( 'post' ) ) ) || get_plugin_page_hookname( $slug, 'oxilay' ) !== $hook ) {
			return;
		}
		wp_enqueue_style( 'oxilay-dashboard', oxilay_asset_url( 'assets/css/dashboard.css' ), array( 'dashicons' ), OXILAY_VERSION );
		wp_enqueue_script( 'oxilay-dashboard', oxilay_asset_url( 'assets/js/dashboard.js' ), array(), OXILAY_VERSION, true );
		oxilay_assistant_enqueue();
		if ( 'oxilay-mcp' === $slug && current_user_can( 'manage_options' ) ) {
			wp_enqueue_style( 'oxilay-mcp', oxilay_asset_url( 'assets/css/mcp.css' ), array( 'oxilay-dashboard' ), OXILAY_VERSION . '-ai2' );
			wp_enqueue_script( 'oxilay-mcp', oxilay_asset_url( 'assets/js/mcp.js' ), array( 'oxilay-dashboard', 'wp-i18n' ), OXILAY_VERSION, true );
			wp_set_script_translations( 'oxilay-mcp', 'oxilay' );
			wp_enqueue_script( 'oxilay-mcp-setup', oxilay_asset_url( 'assets/js/mcp-setup.js' ), array( 'oxilay-mcp' ), OXILAY_VERSION, true );
			wp_set_script_translations( 'oxilay-mcp-setup', 'oxilay' );
		}
		if ( 'oxilay-theme-builder' === $slug && current_user_can( 'edit_theme_options' ) ) {
			wp_enqueue_script( 'oxilay-conditions', oxilay_asset_url( 'assets/js/conditions.js' ), array( 'oxilay-dashboard' ), OXILAY_VERSION, true );
			wp_localize_script(
				'oxilay-conditions',
				'oxilayConditions',
				array(
					'endpoint' => rest_url( 'oxilay/v1/conditions/' ),
					'nonce'    => wp_create_nonce( 'wp_rest' ),
				)
			);
		}
		if ( 'oxilay-site-settings' === $slug && current_user_can( 'edit_theme_options' ) ) {
			oxilay_enqueue_color_picker();
			oxilay_enqueue_fonts( true );
			$config = array(
				'fields'   => oxilay_design_fields(),
				'design'   => oxilay_design_data(),
				'endpoint' => rest_url( 'oxilay/v1/site-settings' ),
				'nonce'    => wp_create_nonce( 'wp_rest' ),
			);
					wp_enqueue_script( 'oxilay-admin-design', oxilay_asset_url( 'assets/js/admin-design.js' ), array( 'oxilay-dashboard', 'oxilay-color-picker', 'oxilay-fonts' ), OXILAY_VERSION, true );
					wp_add_inline_script( 'oxilay-admin-design', 'window.oxilayAdminDesign=' . wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . ';', 'before' );
		}
		// Retain the WordPress site link without repeating its title on Oxilay screens.
		add_action(
			'admin_bar_menu',
			static function ( $bar ) {
				if ( $bar->get_node( 'site-name' ) ) {
					$bar->add_node(
						array(
							'id'    => 'site-name',
							'title' => __( 'Visit Site', 'oxilay' ),
						)
					);
				}
			},
			1000
		);
	}
);

/**
 * Resolve a safe internal screen link.
 *
 * @param string $slug Admin screen.
 * @param array  $args Extra link arguments.
 * @return string
 */
function oxilay_dashboard_url( $slug = 'oxilay', $args = array() ) {
	return add_query_arg( array( 'page' => $slug ) + $args, admin_url( 'admin.php' ) );
}

/**
 * Return editable roles with page access. Administrators always retain access.
 *
 * @return array
 */
function oxilay_dashboard_roles() {
	return array_filter(
		get_editable_roles(),
		static function ( $role ) {
			return ! empty( $role['capabilities']['edit_pages'] ) && empty( $role['capabilities']['manage_options'] );
		}
	);
}

add_action(
	'admin_post_oxilay_admin_settings',
	static function () {
		check_admin_referer( 'oxilay_admin_settings' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Access denied.', 'oxilay' ), 403 );
		}
		$theme = sanitize_key( wp_unslash( $_POST['appearance'] ?? '' ) );
		if ( ! in_array( $theme, array( 'auto', 'dark', 'light' ), true ) ) {
			wp_die( esc_html__( 'Invalid appearance.', 'oxilay' ), 400 );
		}
		$roles = array_keys( oxilay_dashboard_roles() );
		$kept  = array_diff( (array) get_option( 'oxilay_excluded_roles', array() ), $roles );
		$allow = array_map( 'sanitize_key', (array) wp_unslash( $_POST['allowed'] ?? array() ) );
		$deny  = array_values( array_merge( $kept, array_diff( $roles, $allow ) ) );
		update_user_meta( get_current_user_id(), oxilay_preference_prefix() . 'editor_theme', $theme );
		update_option( 'oxilay_excluded_roles', $deny );
		$saved = oxilay_editor_theme() === $theme && get_option( 'oxilay_excluded_roles', array() ) === $deny;
		wp_safe_redirect( oxilay_dashboard_url( 'oxilay-settings', array( 'saved' => $saved ? 'yes' : 'no' ) ) );
		exit;
	}
);

// Staged edits leave post_modified untouched. Match its site-local time since
// WordPress may store a zero post_modified_gmt for unpublished drafts.
add_action(
	'oxilay/document/saved',
	static function ( $id ) {
		update_post_meta( $id, '_oxilay_edited_local', current_time( 'mysql' ) );
	}
);

/**
 * Sort only dashboard results by the later of WordPress and Oxilay edit time.
 *
 * @param array    $clauses Query clauses.
 * @param WP_Query $query Current query.
 * @return array
 */
function oxilay_admin_order( $clauses, $query ) {
	global $wpdb;
	if ( $query->get( 'oxilay_activity' ) ) {
		$clauses['join']   .= " LEFT JOIN $wpdb->postmeta AS ox_activity ON ($wpdb->posts.ID = ox_activity.post_id AND ox_activity.meta_key = '_oxilay_edited_local') ";
		$clauses['orderby'] = "GREATEST($wpdb->posts.post_modified, COALESCE(ox_activity.meta_value, '')) DESC, $wpdb->posts.ID DESC";
	}
	return $clauses;
}

/**
 * Run a bounded list query including legacy documents, without reading history.
 *
 * @param bool   $templates Query templates instead of pages.
 * @param string $filter Status or template location.
 * @param string $search Search phrase.
 * @param int    $number Current page.
 * @param int    $limit Page size.
 * @return WP_Query
 */
function oxilay_admin_documents( $templates = false, $filter = '', $search = '', $number = 1, $limit = 5 ) {
	$args = array(
		'post_type'       => $templates ? OXILAY_TEMPLATE_TYPES : 'page',
		'post_status'     => array( 'publish', 'draft', 'pending', 'private', 'future' ),
		'posts_per_page'  => $limit,
		'paged'           => $number,
		'perm'            => 'editable',
		's'               => $search,
		'search_columns'  => array( 'post_title' ),
		'oxilay_activity' => true,
		'meta_query'      => array(), // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Only builder pages and templates, including legacy metadata.
	);
	if ( ! current_user_can( 'edit_others_pages' ) ) {
		$args['author'] = get_current_user_id();
	}
	if ( $templates ) {
		if ( 'published' === $filter ) {
			$args['post_status'] = array( 'publish' );
		} elseif ( isset( oxilay_locations()[ $filter ] ) ) {
			$args['meta_query'][] = array(
				'key'         => array( '_oxilay_location', OXILAY_LEGACY_META['_oxilay_location'] ),
				'compare_key' => 'IN',
				'value'       => $filter,
			);
		}
	} else {
		$keys = array( '_oxilay_draft', OXILAY_LEGACY_META['_oxilay_draft'] );
		if ( 'changes' !== $filter ) {
			$keys = array_merge( $keys, array( OXILAY_META_KEY, OXILAY_LEGACY_META[ OXILAY_META_KEY ], '_oxilay_started' ) );
		}
		if ( 'draft' === $filter ) {
			$args['post_status'] = array( 'draft', 'pending' );
		}
		$args['meta_query'][] = array(
			'key'         => $keys,
			'compare_key' => 'IN',
		);
	}
	add_filter( 'posts_clauses', 'oxilay_admin_order', 10, 2 );
	try {
		return new WP_Query( $args );
	} finally {
		remove_filter( 'posts_clauses', 'oxilay_admin_order' );
	}
}

/**
 * Describe only the editable pages in the recent list, regardless of the active tab.
 *
 * @param int $drafts Drafts and pending pages.
 * @param int $changes Pages with staged changes.
 * @return string
 */
function oxilay_recent_summary( $drafts, $changes ) {
	$total = $drafts + $changes;
	if ( ! $total ) {
		return __( 'Your recent pages are up to date.', 'oxilay' );
	}
	$words = array( '', __( 'One', 'oxilay' ), __( 'Two', 'oxilay' ), __( 'Three', 'oxilay' ), __( 'Four', 'oxilay' ), __( 'Five', 'oxilay' ) );
	$count = $words[ $total ] ?? number_format_i18n( $total );
	if ( ! $changes ) {
		/* translators: %s: number of recently edited pages, in words. */
		return sprintf( _n( '%s recent page is still a draft.', '%s recent pages are still drafts.', $drafts, 'oxilay' ), $count );
	}
	if ( ! $drafts ) {
		/* translators: %s: number of recently edited pages, in words. */
		return sprintf( _n( '%s page has unpublished changes.', '%s pages have unpublished changes.', $changes, 'oxilay' ), $count );
	}
	/* translators: %s: total number of recent pages requiring attention. */
	$summary = sprintf( __( '%s pages need you.', 'oxilay' ), $count );
	/* translators: %s: number of drafts in words. */
	$pending = sprintf( _n( '%s is still a draft', '%s are still drafts', $drafts, 'oxilay' ), $words[ $drafts ] ?? number_format_i18n( $drafts ) );
	/* translators: 1: summary, 2: draft count phrase, 3: number of pages with unpublished edits. */
	return sprintf( _n( '%1$s %2$s, %3$s has changes nobody can see yet.', '%1$s %2$s, %3$s have changes nobody can see yet.', $changes, 'oxilay' ), $summary, $pending, 1 === $changes ? __( 'one', 'oxilay' ) : number_format_i18n( $changes ) );
}

/**
 * Render the requested non-editor screen.
 */
function oxilay_dashboard() {
	$oxilay_slug    = oxilay_admin_route( 'page' );
	$oxilay_section = oxilay_admin_sections()[ $oxilay_slug ] ?? null;
	if ( ! $oxilay_section || ! oxilay_builder_allowed() || ! current_user_can( 'edit_pages' ) || ! current_user_can( $oxilay_section[1] ) ) {
		wp_die( esc_html__( 'Access denied.', 'oxilay' ), 403 );
	}
	$oxilay_filter    = oxilay_admin_route( 'filter' );
	$oxilay_number    = max( 1, absint( oxilay_admin_route( 'paged' ) ) );
	$oxilay_search    = sanitize_text_field( wp_unslash( $_GET['ox_search'] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only search.
	$oxilay_templates = 'oxilay-theme-builder' === $oxilay_slug;
	$oxilay_all       = 'oxilay' === $oxilay_slug && 'pages' === oxilay_admin_route( 'view' );
	$oxilay_can_style = current_user_can( 'edit_theme_options' );
	$oxilay_title     = $oxilay_all ? __( 'Oxilay pages', 'oxilay' ) : $oxilay_section[0];
	require OXILAY_DIR . '/views/dashboard.php';
}


// Share the editor preference without requiring a page to already exist.
add_action(
	'wp_ajax_oxilay_appearance',
	static function () {
		check_ajax_referer( 'oxilay_appearance', 'nonce' );
		if ( ! current_user_can( 'edit_pages' ) || ! oxilay_builder_allowed() ) {
			wp_send_json_error( null, 403 );
		}
		$choice = sanitize_key( wp_unslash( $_POST['appearance'] ?? '' ) );
		if ( ! in_array( $choice, array( 'light', 'dark', 'auto' ), true ) ) {
			wp_send_json_error( null, 400 );
		}
		update_user_meta( get_current_user_id(), oxilay_preference_prefix() . 'editor_theme', $choice );
		if ( oxilay_editor_theme() !== $choice ) {
			wp_send_json_error( null, 500 );
		}
		wp_send_json_success( $choice );
	}
);

/**
 * Readable display conditions for a template.
 *
 * @param int        $id Template ID.
 * @param array|null $rules Optional staged rules.
 * @return string
 */
function oxilay_admin_conditions( $id, $rules = null ) {
	$location   = oxilay_meta( $id, '_oxilay_location' );
	$all        = array(
		'single' => __( 'All posts', 'oxilay' ),
		'404'    => __( '404 requests', 'oxilay' ),
	);
	$conditions = array();
	foreach ( ( $rules ?? oxilay_rules( $id ) ) as $rule ) {
		$label  = $all[ $location ] ?? __( 'Entire site', 'oxilay' );
		$target = absint( $rule['id'] ?? 0 );
		if ( 'entry' === $rule['target'] ) {
			$label = current_user_can( 'read_post', $target ) ? get_the_title( $target ) : '#' . $target;
		} elseif ( 'category' === $rule['target'] ) {
			$label = get_cat_name( $target );
		}
		$conditions[] = ( 'exclude' === $rule['mode'] ? __( 'Exclude', 'oxilay' ) : __( 'Include', 'oxilay' ) ) . ' · ' . ( $label ? $label : '#' . $target );
	}
	return implode( ' / ', $conditions );
}
