<?php
/**
 * Oxilay Admin.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
/**
 * Read a navigation key without changing the requested document.
 *
 * @param string $key Field or registry key.
 * @return string
 */
function oxilay_admin_route( $key ) {
	// Read-only navigation. Document capabilities are checked separately.
	return sanitize_key( wp_unslash( $_GET[ $key ] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- No mutation on GET.
}

/**
 * Build the editor URL for a page or template.
 *
 * @param int $id Post or template identifier.
 * @return string
 */
function oxilay_edit_url( $id ) {
	return add_query_arg(
		array(
			'page' => 'oxilay',
			'post' => absint( $id ),
		),
		admin_url( 'admin.php' )
	);
}
add_filter(
	'page_row_actions',
	static function ( $actions, $post ) {
		if ( oxilay_can_edit( $post->ID ) ) {
			$actions['oxilay'] = '<a href="' . esc_url( oxilay_edit_url( $post->ID ) ) . '">Edit with Oxilay</a>';
		}
		return $actions;
	},
	10,
	2
);
add_filter(
	'display_post_states',
	static function ( $states, $post ) {
		if ( 'page' === $post->post_type && ( oxilay_has_document( $post->ID ) || isset( oxilay_meta( $post->ID, '_oxilay_draft' )['document'] ) ) ) {
			$states['oxilay'] = 'Oxilay';
		}
		return $states;
	},
	10,
	2
);
add_action(
	'enqueue_block_editor_assets',
	static function () {
		global $post;
		if ( $post instanceof WP_Post && 'page' === $post->post_type && oxilay_can_edit( $post->ID ) ) {
			wp_enqueue_script( 'oxilay-open', oxilay_asset_url( 'assets/js/page-button.js' ), array( 'wp-dom-ready', 'wp-data', 'wp-i18n', 'wp-element', 'wp-plugins', 'wp-components', 'wp-edit-post' ), OXILAY_VERSION, true );
			wp_set_script_translations( 'oxilay-open', 'oxilay' );
			wp_localize_script( 'oxilay-open', 'oxilayPage', array( 'url' => oxilay_edit_url( $post->ID ) ) );
		}
	}
);
add_action(
	'edit_form_after_title',
	static function ( $post ) {
		if ( 'page' === $post->post_type && oxilay_can_edit( $post->ID ) ) {
			echo '<p><a class="button button-primary button-hero" href="' . esc_url( oxilay_edit_url( $post->ID ) ) . '">Edit with Oxilay</a></p>';
		}
	}
);
add_action(
	'add_meta_boxes_page',
	static function () {
		add_meta_box(
			'oxilay-open',
			'Oxilay',
			static function ( $post ) {
				if ( oxilay_can_edit( $post->ID ) ) {
					echo '<a class="button button-primary" href="' . esc_url( oxilay_edit_url( $post->ID ) ) . '">Edit with Oxilay</a>';
				}
			},
			'page',
			'side',
			'high',
			array( '__back_compat_meta_box' => true )
		);
	}
);
add_action(
	'admin_init',
	static function () {
		$page = oxilay_admin_route( 'page' );
		if ( 'dcb-theme-builder' === $page ) {
			wp_safe_redirect( admin_url( 'admin.php?page=oxilay-theme-builder' ) );
			exit;
		}
		if ( in_array( $page, array( 'rustpress-builder', 'dacsora-builder' ), true ) ) {
			wp_safe_redirect( oxilay_edit_url( absint( oxilay_admin_route( 'post' ) ) ) );
			exit;
		}
	}
);
add_action(
	'admin_post_oxilay_create',
	static function () {
		check_admin_referer( 'oxilay_create' );
		$location = sanitize_key( wp_unslash( $_POST['location'] ?? '' ) );
		$type     = $location ? 'oxilay_template' : 'page';
		if ( ! oxilay_builder_allowed() || ! current_user_can( 'edit_pages' ) || ( $location && ( ! current_user_can( 'edit_theme_options' ) || ! isset( oxilay_locations()[ $location ] ) ) ) ) {
			wp_die( 'Access denied.' );
		}
		$title = sanitize_text_field( wp_unslash( $_POST['title'] ?? '' ) );
		$id    = wp_insert_post(
			array(
				'post_type'   => $type,
				'post_status' => 'draft',
				'post_title'  => $title ? $title : 'Untitled',
			),
			true
		);
		if ( is_wp_error( $id ) ) {
			wp_die( esc_html( $id->get_error_message() ) );
		}
		if ( $location ) {
			update_post_meta( $id, '_oxilay_location', $location );
		}
		$url = oxilay_edit_url( $id );
		if ( ! $location ) {
			update_post_meta( $id, '_oxilay_started', 1 );
			if ( ! empty( $_POST['design'] ) && current_user_can( 'edit_theme_options' ) ) {
				$url = add_query_arg( 'panel', 'design', $url );
			}
		}
		wp_safe_redirect( $url );
		exit;
	}
);
add_action(
	'admin_post_oxilay_unpublish_template',
	static function () {
		$id = absint( $_POST['template_id'] ?? 0 );
		check_admin_referer( 'oxilay_unpublish_' . $id );
		if ( ! in_array( get_post_type( $id ), OXILAY_TEMPLATE_TYPES, true ) || ! oxilay_can_edit( $id ) ) {
			wp_die( 'Access denied.' );
		}
		$result = wp_update_post(
			array(
				'ID'          => $id,
				'post_status' => 'draft',
			),
			true
		);
		if ( is_wp_error( $result ) ) {
			wp_die( esc_html( $result->get_error_message() ) );
		}
		wp_safe_redirect( admin_url( 'admin.php?page=oxilay-theme-builder' ) );
		exit;
	}
);
/**
 * Resolve the current user's editor theme.
 *
 * @return string
 */
function oxilay_editor_theme() {
	$theme = get_user_meta( get_current_user_id(), oxilay_preference_prefix() . 'editor_theme', true );
	return in_array( $theme, array( 'light', 'dark', 'auto' ), true ) ? $theme : 'light';
}

// Layout guides belong to the current designer, never to the published page.
/**
 * Load the current user's per-device layout guides.
 *
 * @param int $id Post or template identifier.
 * @return array
 */
function oxilay_grid_preferences( $id ) {
	$preferences = array();
	foreach ( array(
		'desktop' => 12,
		'tablet'  => 8,
		'mobile'  => 4,
	) as $device => $columns ) {
		$defaults               = array(
			'enabled' => false,
			'columns' => $columns,
			'gutter'  => $columns * 2,
			'margin'  => 16,
			'width'   => 0,
			'color'   => '#eb5b25',
			'opacity' => 12,
		);
		$saved                  = get_user_meta( get_current_user_id(), oxilay_preference_prefix() . 'grid_' . absint( $id ) . '_' . $device, true );
		$preferences[ $device ] = is_array( $saved ) ? array_replace( $defaults, array_intersect_key( $saved, $defaults ) ) : $defaults;
	}
	return $preferences;
}

add_action(
	'rest_api_init',
	static function () {
		register_rest_route(
			'oxilay/v1',
			'/layout-grid',
			array(
				'methods'             => 'POST',
				'permission_callback' => static function ( $request ) {
					return is_user_logged_in() && oxilay_can_edit( absint( $request['document'] ) );
				},
				'args'                => array(
					'document' => array(
						'type'     => 'integer',
						'required' => true,
						'minimum'  => 1,
					),
					'device'   => array(
						'type'     => 'string',
						'required' => true,
						'enum'     => array( 'desktop', 'tablet', 'mobile' ),
					),
					'enabled'  => array(
						'type'     => 'boolean',
						'required' => true,
					),
					'columns'  => array(
						'type'     => 'integer',
						'required' => true,
						'minimum'  => 1,
						'maximum'  => 24,
					),
					'gutter'   => array(
						'type'     => 'integer',
						'required' => true,
						'minimum'  => 0,
						'maximum'  => 200,
					),
					'margin'   => array(
						'type'     => 'integer',
						'required' => true,
						'minimum'  => 0,
						'maximum'  => 500,
					),
					'width'    => array(
						'type'     => 'integer',
						'required' => true,
						'minimum'  => 0,
						'maximum'  => 3840,
					),
					'color'    => array(
						'type'     => 'string',
						'required' => true,
						'pattern'  => '^#(?:[a-fA-F0-9]{3,4}|[a-fA-F0-9]{6}|[a-fA-F0-9]{8})$',
					),
					'opacity'  => array(
						'type'     => 'integer',
						'required' => true,
						'minimum'  => 1,
						'maximum'  => 80,
					),
				),
				'callback'            => static function ( $request ) {
					$key = oxilay_preference_prefix() . 'grid_' . $request['document'] . '_' . $request['device'];
					$grid = array_intersect_key( $request->get_params(), array_flip( array( 'enabled', 'columns', 'gutter', 'margin', 'width', 'color', 'opacity' ) ) );
					$user = get_current_user_id();
					update_user_meta( $user, $key, $grid );
					if ( get_user_meta( $user, $key, true ) !== $grid ) {
						return new WP_Error( 'grid', 'Could not save layout grid.', array( 'status' => 500 ) );
					}
					return $grid;
				},
			)
		);
		register_rest_route(
			'oxilay/v1',
			'/editor-preferences',
			array(
				'methods'             => 'POST',
				'permission_callback' => static function ( $request ) {
					return is_user_logged_in() && oxilay_can_edit( absint( $request['document'] ) );
				},
				'args'                => array(
					'document' => array(
						'type'     => 'integer',
						'required' => true,
						'minimum'  => 1,
					),
					'theme'    => array(
						'type'     => 'string',
						'required' => true,
						'enum'     => array( 'light', 'dark', 'auto' ),
					),
				),
				'callback'            => static function ( $request ) {
					$theme = $request['theme'];
					if ( oxilay_editor_theme() !== $theme ) {
						update_user_meta( get_current_user_id(), oxilay_preference_prefix() . 'editor_theme', $theme );
					}
					if ( oxilay_editor_theme() !== $theme ) {
						return new WP_Error( 'preferences', 'Could not save editor preferences.', array( 'status' => 500 ) );
					}
					return array( 'theme' => $theme );
				},
			)
		);
	}
);

/**
 * Render the builder dashboard or fullscreen editor mount point.
 */
function oxilay_admin_screen() {
	$id = 'oxilay' === oxilay_admin_route( 'page' ) ? absint( oxilay_admin_route( 'post' ) ) : 0;
	if ( $id ) {
		if ( ! oxilay_can_edit( $id ) ) {
			wp_die( 'Access denied.' );
		}
		$spinner = OXILAY_URL . 'assets/oxilay-spinner-wave.svg?ver=' . OXILAY_VERSION;
		?>
		<div id="oxilay-editor" data-theme="<?php echo esc_attr( oxilay_editor_theme() ); ?>">
			<div class="oxilay-loader" role="status" aria-live="polite">
				<img src="<?php echo esc_url( $spinner ); ?>" width="64" height="64" alt="" fetchpriority="high">
				<span class="screen-reader-text">Opening Oxilay…</span>
			</div>
		</div>
		<?php
		return;
	}
	oxilay_dashboard();
}
add_action(
	'admin_enqueue_scripts',
	static function ( $hook ) {
		$id = absint( oxilay_admin_route( 'post' ) );
		if ( 'toplevel_page_oxilay' !== $hook || ! $id || ! oxilay_can_edit( $id ) ) {
			return;
		}
		// The fullscreen editor has no Elementor admin toolbar. Avoid its remote font request here only.
		add_action(
			'admin_print_styles',
			static function () {
				wp_dequeue_style( 'elementor-one-admin-fonts' );
				wp_dequeue_style( 'elementor-admin-top-bar-fonts' );
			},
			1
		);
		wp_enqueue_media( array( 'post' => $id ) );
		wp_enqueue_style( 'oxilay-editor', oxilay_asset_url( 'assets/css/editor.css' ), array( 'dashicons' ), OXILAY_VERSION );
		oxilay_enqueue_color_picker();
		oxilay_enqueue_fonts( true );
		wp_enqueue_script( 'oxilay-store', oxilay_asset_url( 'assets/js/store.js' ), array(), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-icons', OXILAY_URL . 'assets/fontawesome/ui.js', array(), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-inspector', oxilay_asset_url( 'assets/js/inspector.js' ), array( 'oxilay-sdk', 'oxilay-icons', 'oxilay-fonts' ), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-design', oxilay_asset_url( 'assets/js/design.js' ), array( 'oxilay-inspector', 'oxilay-color-picker' ), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-live-preview', oxilay_asset_url( 'assets/js/live-preview.js' ), array(), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-presets', oxilay_asset_url( 'assets/js/presets.js' ), array( 'oxilay-design' ), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-recovery', oxilay_asset_url( 'assets/js/recovery.js' ), array( 'oxilay-inspector' ), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-instant', oxilay_asset_url( 'assets/js/instant.js' ), array( 'oxilay-presets', 'oxilay-sdk' ), OXILAY_VERSION, true );
		oxilay_assistant_enqueue();
		wp_enqueue_script( 'oxilay-editor', oxilay_asset_url( 'assets/js/editor.js' ), array( 'oxilay-store', 'oxilay-instant', 'oxilay-live-preview', 'oxilay-recovery', 'wp-i18n' ), OXILAY_VERSION, true );
		wp_set_script_translations( 'oxilay-editor', 'oxilay' );
		foreach ( oxilay_controls_manager()->all() as $control ) {
			$control->enqueue();
		}
		do_action( 'oxilay/editor/enqueue', $id ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		$location = oxilay_meta( $id, '_oxilay_location' );
		$entries  = $location ? oxilay_condition_entries() : array();
		$config   = array(
			'id'                  => $id,
			'widgets'             => oxilay_catalog(),
			'controls'            => oxilay_controls(),
			'groups'              => array_map( 'array_keys', oxilay_group_controls() ),
			'patterns'            => oxilay_css_patterns(),
			'entries'             => $entries,
			'userId'              => get_current_user_id(),
			'siteKey'             => home_url( '/' ),
			'versionsEndpoint'    => rest_url( "oxilay/v1/versions/$id" ),
			'sessionEndpoint'     => admin_url( 'admin-ajax.php' ),
			'loginUrl'            => wp_login_url( admin_url() ),
			'iconBase'            => OXILAY_URL . 'assets/fontawesome/',
			'version'             => OXILAY_VERSION,
			'gridEndpoint'        => rest_url( 'oxilay/v1/layout-grid' ),
			'grid'                => oxilay_grid_preferences( $id ),
			'preferencesEndpoint' => rest_url( 'oxilay/v1/editor-preferences' ),
			'theme'               => oxilay_editor_theme(),
			'initialPanel'        => oxilay_admin_route( 'panel' ),
			'design'              => oxilay_design_data(),
			'designFields'        => oxilay_design_fields(),
			'presetGroups'        => oxilay_preset_groups(),
			'designEndpoint'      => current_user_can( 'edit_theme_options' ) ? rest_url( 'oxilay/v1/site-settings' ) : '',
			'logo'                => OXILAY_URL . 'assets/oxilay-logo.svg?ver=' . OXILAY_VERSION,
			'themeBuilder'        => current_user_can( 'edit_theme_options' ) ? admin_url( 'admin.php?page=oxilay-theme-builder' ) : '',
			'wpEditor'            => $location ? '' : get_edit_post_link( $id, 'raw' ),
			'canvasCss'           => oxilay_asset_url( 'assets/css/canvas.css' ) . '?ver=' . OXILAY_VERSION,
			'menus'               => wp_list_pluck( wp_get_nav_menus(), 'name', 'term_id' ),
			'canPublish'          => current_user_can( 'publish_pages' ),
			'sessionNonce'        => wp_create_nonce( 'oxilay_editor_session' ),
			'nonce'               => wp_create_nonce( 'wp_rest' ),
			'endpoint'            => rest_url( "oxilay/v1/document/$id" ),
			'render'              => rest_url( "oxilay/v1/render/$id" ),
			'wasm'                => OXILAY_URL . 'assets/wasm/oxilay_core.wasm?ver=' . OXILAY_VERSION,
			'previewToken'        => wp_create_nonce( 'oxilay_preview_' . $id ),
			'canvas'              => $location ? home_url( '/' ) : ( 'publish' === get_post_status( $id ) ? get_permalink( $id ) : get_preview_post_link( $id ) ),
			'exit'                => admin_url( 'admin.php?page=' . ( $location ? 'oxilay-theme-builder' : 'oxilay' ) ),
		);
		foreach ( get_posts(
			array(
				'post_type'   => 'wp_navigation',
				'post_status' => 'publish',
				'numberposts' => -1,
			)
		) as $menu ) {
			$config['menus'][ -$menu->ID ] = $menu->post_title;
		}
		$config['categories'] = $location ? wp_list_pluck( get_categories( array( 'hide_empty' => false ) ), 'name', 'term_id' ) : array();
		wp_add_inline_script( 'oxilay-design', 'window.oxilayConfig=' . wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . ';', 'before' );
	}
);

/**
 * Published targets for the template editor and dashboard.
 *
 * @return array
 */
function oxilay_condition_entries() {
	$entries = array();
	foreach ( get_posts(
		array(
			'post_type'   => array( 'post', 'page' ),
			'post_status' => 'publish',
			'numberposts' => -1,
		)
	) as $p ) {
				$entries[] = array(
					'id'    => $p->ID,
					'label' => $p->post_title,
					'type'  => $p->post_type,
					'url'   => get_permalink( $p ),
				);
	}

	return $entries;
}
