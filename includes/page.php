<?php
/**
 * Oxilay Page.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Read the page fields and responsive layout settings.
 *
 * @param int $id Post or template identifier.
 * @return array
 */
function oxilay_page_settings( $id ) {
	$post       = get_post( $id );
	$appearance = (array) oxilay_meta( $id, '_oxilay_page' );
	return array(
		'title'           => $post->post_title,
		'excerpt'         => $post->post_excerpt,
		'featuredImage'   => (int) get_post_thumbnail_id( $id ),
		'layout'          => $appearance['layout'] ?? ( in_array( oxilay_meta( $id, '_oxilay_location' ), array( 'header', 'footer' ), true ) ? 'canvas' : 'theme' ),
		'hideTitle'       => ! empty( $appearance['hideTitle'] ),
		'background'      => $appearance['background'] ?? '',
		'appearance'      => $appearance['appearance'] ?? array(),
		'backgroundImage' => (int) ( $appearance['backgroundImage'] ?? 0 ),
		'spacing'         => $appearance['spacing'] ?? array(),
	);
}

/**
 * Validate page metadata, images, appearance and spacing.
 *
 * @param mixed $input Candidate settings.
 * @param array $defaults Fallback page settings.
 * @return array|WP_Error
 */
function oxilay_clean_page_settings( $input, $defaults ) {
	if ( ! is_array( $input ) ) {
		return new WP_Error( 'page_settings', 'Invalid page settings.', array( 'status' => 400 ) );
	}
	$settings = array_merge( $defaults, array_intersect_key( $input, $defaults ) );
	$color    = $settings['background'];
	$image    = absint( $settings['featuredImage'] );
	if ( ! in_array( $settings['layout'], array( 'theme', 'full', 'canvas' ), true )
		|| ! is_string( $color ) || ( '' !== $color && ! oxilay_valid_css( $color, 'color' ) )
		|| ( $image && $image !== $defaults['featuredImage'] && ! wp_attachment_is_image( $image ) ) ) {
		return new WP_Error( 'page_settings', 'Choose a valid layout, background color and image.', array( 'status' => 400 ) );
	}
	$settings['hideTitle']       = rest_sanitize_boolean( $settings['hideTitle'] );
	$settings['featuredImage']   = $image;
	$settings['title']           = sanitize_text_field( $settings['title'] );
	$settings['excerpt']         = sanitize_textarea_field( $settings['excerpt'] );
	$settings['backgroundImage'] = absint( $settings['backgroundImage'] );
	if ( $settings['backgroundImage'] && ! wp_attachment_is_image( $settings['backgroundImage'] ) ) {
		return new WP_Error( 'page_image', 'Choose a valid background image.', array( 'status' => 400 ) );
	}
	$allowed    = array_intersect_key( oxilay_css_properties(), array_flip( array( 'max-width', 'color', 'font-size', 'font-family', 'line-height' ) ) );
	$appearance = array();
	foreach ( array( 'desktop', 'tablet', 'mobile' ) as $device ) {
		foreach ( $allowed as $key => $kind ) {
			$value = $settings['appearance'][ $device ][ $key ] ?? '';
			if ( oxilay_valid_css( $value, $kind ) ) {
				$appearance[ $device ][ $key ] = $value;
			}
		}
	}
	$settings['appearance'] = $appearance;
	$spacing                = oxilay_clean_spacing( $settings['spacing'] );
	if ( is_wp_error( $spacing ) ) {
		return $spacing;
	}
	$settings['spacing'] = $spacing;
	return $settings;
}

// A preview is a private POST to the real permalink. All overrides last one request.
/**
 * Retrieve the authorized overrides for this frontend request.
 *
 * @return array|null
 */
function oxilay_preview_request() {
	return $GLOBALS['oxilay_front_preview'] ?? null;
}
/**
 * Resolve preview and live settings for the queried page.
 *
 * @return array
 */
function oxilay_front_page_settings() {
	if ( ! is_page() || ! empty( oxilay_preview_request()['location'] ) ) {
		return array();
	}
	$preview = oxilay_preview_request();
	if ( ! empty( $preview['settings'] ) ) {
		return $preview['settings'];
	}
	$settings = (array) oxilay_meta( get_queried_object_id(), '_oxilay_page' );
	// A canvas homepage has no header/footer slot. Use the full-width shell to edit those locations.
	if ( $preview && in_array( $preview['location'], array( 'header', 'footer' ), true ) && 'canvas' === ( $settings['layout'] ?? '' ) ) {
		$settings['layout'] = 'full';
	}
	return $settings;
}
/**
 * Apply temporary post field overrides to the current preview.
 *
 * @param int   $id Post or template identifier.
 * @param array $settings Page settings.
 */
function oxilay_preview_post_fields( $id, $settings ) {
	add_filter(
		'the_title',
		static function ( $title, $post_id ) use ( $id, $settings ) {
			return (int) $post_id === $id ? $settings['title'] : $title;
		},
		10,
		2
	);
	add_filter(
		'get_the_excerpt',
		static function ( $excerpt, $post ) use ( $id, $settings ) {
			return $post && $post->ID === $id ? $settings['excerpt'] : $excerpt;
		},
		9,
		2
	);
	add_filter(
		'post_thumbnail_id',
		static function ( $thumbnail, $post ) use ( $id, $settings ) {
			return $post && $post->ID === $id ? $settings['featuredImage'] : $thumbnail;
		},
		10,
		2
	);
}
add_action(
	'wp',
	static function () {
		if ( ! isset( $_GET['oxilay_canvas'] ) ) {
			return;
		}
		$id = absint( $_GET['oxilay_canvas'] ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- The ID forms the nonce action below.
		if ( 'POST' !== sanitize_text_field( wp_unslash( $_SERVER['REQUEST_METHOD'] ?? '' ) ) || ! oxilay_can_edit( $id )
		|| ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['oxilay_token'] ?? '' ) ), 'oxilay_preview_' . $id ) ) {
			wp_die( 'Preview access denied.', '', array( 'response' => 403 ) );
		}
		if ( ! isset( $_POST['oxilay_snapshot'] ) || ! is_string( $_POST['oxilay_snapshot'] ) ) {
			wp_die( 'Invalid preview data.', '', array( 'response' => 400 ) );
		}
		$payload  = json_decode( wp_unslash( $_POST['oxilay_snapshot'] ), true ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Validate the decoded document, page and design separately below.
		$document = oxilay_sanitize_document( $payload['document'] ?? null );
		if ( is_wp_error( $document ) ) {
			wp_die( 'Invalid preview document.', '', array( 'response' => 400 ) );
		}
		$location = oxilay_meta( $id, '_oxilay_location' );
		$settings = null;
		if ( $location || 'page' === get_post_type( $id ) ) {
			if ( ! $location && ! is_page( $id ) ) {
				wp_die( 'The requested page could not be opened.', '', array( 'response' => 404 ) );
			}
			$settings = oxilay_clean_page_settings( $payload['settings'] ?? array(), oxilay_page_settings( $id ) );
			if ( is_wp_error( $settings ) ) {
				wp_die( esc_html( $settings->get_error_message() ), '', array( 'response' => 400 ) );
			}
		}
		$design = null;
		if ( isset( $payload['design'] ) && current_user_can( 'edit_theme_options' ) ) {
			$design = oxilay_clean_design( $payload['design'] );
			if ( is_wp_error( $design ) ) {
				wp_die( esc_html( $design->get_error_message() ), '', array( 'response' => 400 ) );
			}
		}
		$palette                         = in_array( $payload['palette'] ?? '', array( 'light', 'dark' ), true ) ? $payload['palette'] : '';
		$GLOBALS['oxilay_front_preview'] = compact( 'id', 'document', 'settings', 'location', 'design', 'palette' );
		show_admin_bar( false );
		nocache_headers();
		header( 'X-Robots-Tag: noindex, nofollow' );
		remove_action( 'template_redirect', 'redirect_canonical' );
		remove_action( 'template_redirect', 'wp_old_slug_redirect' );
		if ( $settings && ! $location ) {
			oxilay_preview_post_fields( $id, $settings );
			add_filter(
				'document_title_parts',
				static function ( $parts ) use ( $settings ) {
					$parts['title'] = $settings['title'];
					return $parts;
				}
			);
		}
	},
	0
);

add_filter(
	'template_include',
	static function ( $path ) {
		$preview = oxilay_preview_request();
		if ( ! empty( $preview['location'] ) ) {
			return 'canvas' === $preview['settings']['layout'] ? OXILAY_DIR . '/views/template-canvas.php' : $path;
		}
		$body = oxilay_body_template();
		if ( $body && 'canvas' === oxilay_page_settings( $body )['layout'] ) {
			return OXILAY_DIR . '/views/template-canvas.php';
		}
		$settings = oxilay_front_page_settings();
		return in_array( $settings['layout'] ?? 'theme', array( 'canvas', 'full' ), true ) ? OXILAY_DIR . '/views/page-layout.php' : $path;
	},
	100
);
add_filter(
	'hello_elementor_page_title',
	static function ( $visible ) {
		return empty( oxilay_front_page_settings()['hideTitle'] ) && $visible;
	}
);
add_filter(
	'render_block_core/post-title',
	static function ( $html, $block, $instance ) {
		if ( empty( oxilay_front_page_settings()['hideTitle'] ) ) {
			return $html;
		}
		return ( $instance->context['postId'] ?? get_the_ID() ) === get_queried_object_id() ? '' : $html;
	},
	10,
	3
);
add_action(
	'wp_head',
	static function () {
		$settings = oxilay_front_page_settings();
		if ( ! empty( $settings['hideTitle'] ) ) {
			echo '<style>body.page .entry-header .entry-title,body.page main > .page-header .entry-title{display:none}</style>';
		}
		$color = $settings['background'] ?? '';
		if ( oxilay_valid_css( $color, 'color' ) ) {
			echo '<style>body.page{background-color:' . esc_html( $color ) . '}</style>';
		}
		if ( ! empty( $settings['backgroundImage'] ) ) {
			$url = wp_get_attachment_image_url( $settings['backgroundImage'], 'full' );
			if ( $url ) {
				echo '<style>body.page{background-image:url("' . esc_url( $url ) . '");background-size:cover;background-position:center}</style>';
			}
		}
		$page_rules = array();
		foreach ( $settings['appearance'] ?? array() as $device => $values ) {
			if ( isset( $values['max-width'] ) ) {
				$values['margin-inline'] = 'auto';
			}
			$page_rules[ $device ]['root']['normal'] = $values;
		}
		if ( $page_rules ) {
			$selector = 'body.page .oxilay-document[data-document="' . absint( get_queried_object_id() ) . '"]';
			echo '<style>' . wp_kses( oxilay_block_css( $page_rules, $selector ), array() ) . '</style>';
		}
		if ( ! empty( $settings['spacing'] ) ) {
			echo '<style>' . wp_kses( oxilay_spacing_css( $settings['spacing'], 'body.page' ), array() ) . '</style>';
		}
	},
	100
);
