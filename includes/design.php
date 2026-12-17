<?php
/**
 * Oxilay Design.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Google Fonts catalog. Each entry contains a family and supported axis tuples.
 *
 * @return array
 */
function oxilay_font_catalog() {
	static $fonts;
	if ( null === $fonts ) {
		$fonts = wp_json_file_decode( OXILAY_DIR . '/assets/google-fonts/catalog.json', array( 'associative' => true ) ) ?? array();
	}
	return $fonts;
}

/**
 * Only explicitly chosen, catalogued families may request remote styles.
 *
 * @param string $css Compiled declarations.
 * @return string
 */
function oxilay_webfont_css( $css ) {
	if ( false === strpos( $css, 'OxGF-' ) ) {
		return $css;
	}
	return preg_replace_callback(
		'/(?<![\w-])OxGF-[A-Za-z0-9-]+(?![\w-])/',
		static function ( $token ) {
			$face = oxilay_font_catalog()[ $token[0] ] ?? null;
			if ( ! $face ) {
				return $token[0];
			}
			$url = 'https://fonts.googleapis.com/css2?family=' . rawurlencode( $face[0] ) . $face[1] . '&display=swap';
			wp_enqueue_style( 'oxilay-' . sanitize_key( $token[0] ), $url, array(), OXILAY_VERSION );
			return '"' . $face[0] . '"';
		},
		$css
	);
}

/**
 * Load local font faces. The browser requests WOFF2 files only for matching text.
 *
 * @param bool $controls Whether this screen also contains font controls.
 */
function oxilay_enqueue_fonts( $controls = false ) {
	wp_enqueue_style( 'oxilay-fonts', OXILAY_URL . 'assets/google-fonts/fonts.css', array(), OXILAY_VERSION );
	if ( $controls ) {
		wp_enqueue_style( 'oxilay-font-picker', oxilay_asset_url( 'assets/css/font-picker.css' ), array(), OXILAY_VERSION );
		$search = oxilay_asset_url( 'assets/js/font-search.js' );
		wp_enqueue_script( 'oxilay-font-search', $search, array(), OXILAY_VERSION, true );
		wp_enqueue_script( 'oxilay-fonts', oxilay_asset_url( 'assets/js/fonts.js' ), array( 'oxilay-font-search' ), OXILAY_VERSION, true );
		wp_add_inline_script( 'oxilay-fonts', 'window.oxilayFamilies=' . wp_json_encode( oxilay_font_catalog() ) . ';window.oxilaySearchUrl=' . wp_json_encode( add_query_arg( 'ver', OXILAY_VERSION, $search ) ) . ';', 'before' );
	}
}

// Shared by the editor, the private preview and every public Oxilay document.
/**
 * Define the site settings, CSS properties and initial values.
 *
 * @return array
 */
function oxilay_design_fields() {
	$fields = array();
	foreach ( array(
		'primary'   => '#6354c7',
		'secondary' => '#37364a',
		'text'      => '#52566a',
		'accent'    => '#eb5b25',
	) as $name => $color ) {
		$fields[ $name ] = array( 'Global Colors', ucfirst( $name ), 'color', $color );
	}
	foreach ( array(
		'primary'   => 'Arial',
		'secondary' => 'Georgia',
		'text'      => 'system-ui',
		'accent'    => 'Verdana',
	) as $name => $family ) {
		$fields[ 'font-' . $name ] = array( 'Global Fonts', ucfirst( $name ), 'font-family', $family );
	}
	return $fields + array(
		'boxed-width'       => array( 'Layout', 'Boxed width', 'max-width', '1140px' ),
		'content-width'     => array( 'Layout', 'Content width', 'max-width', '' ),
		'gap'               => array( 'Layout', 'Container gap', 'row-gap', '' ),
		'background'        => array( 'Layout', 'Canvas background', 'background-color', '' ),
		'body-font'         => array( 'Typography', 'Body font', 'font-family', '' ),
		'body-size'         => array( 'Typography', 'Body size', 'font-size', '' ),
		'body-color'        => array( 'Body', 'Body text color', 'color', '' ),
		'body-background'   => array( 'Body', 'Body background color', 'background-color', '' ),
		'heading-font'      => array( 'Typography', 'Heading font', 'font-family', '' ),
		'heading-color'     => array( 'Typography', 'Heading color', 'color', '' ),
		'link-color'        => array( 'Typography', 'Links', 'color', '' ),
		'link-hover'        => array( 'Typography', 'Links on hover', 'color', '' ),
		'button-font'       => array( 'Buttons', 'Font', 'font-family', '' ),
		'button-color'      => array( 'Buttons', 'Text color', 'color', '' ),
		'button-background' => array( 'Buttons', 'Background', 'background-color', '' ),
		'button-hover'      => array( 'Buttons', 'Hover background', 'background-color', '' ),
		'button-radius'     => array( 'Buttons', 'Border radius', 'border-radius', '' ),
		'image-radius'      => array( 'Images', 'Border radius', 'border-radius', '' ),
		'input-color'       => array( 'Form Fields', 'Text color', 'color', '' ),
		'input-background'  => array( 'Form Fields', 'Background', 'background-color', '' ),
		'input-radius'      => array( 'Form Fields', 'Border radius', 'border-radius', '' ),
	);
}

// References contain a stable ID and the original value as a fallback after deletion.
/**
 * Verify the literal fallback for a global color, font or size.
 *
 * @param string $type Element or control type.
 * @param mixed  $value Submitted value.
 * @return bool
 */
function oxilay_global_value_valid( $type, $value ) {
	if ( ! is_string( $value ) || strlen( $value ) > 64 ) {
		return false;
	}
	if ( 'font' === $type ) {
		return (bool) preg_match( '/^[a-zA-Z][a-zA-Z0-9-]*(?: [a-zA-Z0-9-]+)*$/D', $value );
	}
	if ( 'size' === $type ) {
		return (bool) preg_match( '/^(?:0|(?:\d+|\d*\.\d+)(?:px|em|rem|%|vw|vh|ch))$/D', $value );
	}
	return 'color' === $type && (bool) preg_match( '/^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/iD', $value );
}

/**
 * Normalize custom tokens and verify their stable identifiers.
 *
 * @param mixed $input Candidate settings.
 * @return array|WP_Error
 */
function oxilay_custom_globals( $input ) {
	if ( ! is_array( $input ) || count( $input ) > 500 ) {
		return new WP_Error( 'globals', 'Invalid collection of globals.', array( 'status' => 400 ) );
	}
	$result = array();
	foreach ( $input as $id => $entry ) {
		$name  = is_string( $entry['name'] ?? null ) ? sanitize_text_field( $entry['name'] ) : '';
		$type  = $entry['type'] ?? '';
		$value = $entry['value'] ?? null;
		if ( ! preg_match( '/^g[a-f0-9]{16}$/D', $id ) || '' === $name || strlen( $name ) > 160 || ! oxilay_global_value_valid( $type, $value ) ) {
			return new WP_Error( 'global_value', 'Check the name and value of each custom global.', array( 'status' => 400 ) );
		}
		$result[ $id ] = compact( 'name', 'type', 'value' );
	}
	return $result;
}

// Both global and per-page spacing use the same ordered breakpoints and grammar.
/**
 * Validate responsive page offsets in desktop-first order.
 *
 * @param mixed $input Candidate settings.
 * @return array|WP_Error
 */
function oxilay_clean_spacing( $input ) {
	$spacing = array();
	$error   = new WP_Error( 'page_spacing', 'Use a supported spacing value.', array( 'status' => 400 ) );
	if ( ! is_array( $input ) ) {
		return $error;
	}
	foreach ( array( 'desktop', 'tablet', 'mobile' ) as $device ) {
		if ( ! isset( $input[ $device ] ) ) {
			continue;
		}
		if ( ! is_array( $input[ $device ] ) ) {
			return $error;
		}
		foreach ( array( 'margin', 'padding' ) as $property ) {
			foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
				$key   = "$property-$side";
				$value = $input[ $device ][ $key ] ?? '';
				if ( '' === $value ) {
					continue;
				}
				if ( ! oxilay_valid_css( $value, 'length' ) || 'none' === $value ||
					( 'padding' === $property && ( 'auto' === $value || '-' === $value[0] ) ) ) {
					return $error;
				}
				$spacing[ $device ][ $key ] = $value;
			}
		}
	}
	return $spacing;
}

/**
 * Generate responsive spacing rules for one selector.
 *
 * @param array  $spacing Per-device spacing.
 * @param string $selector Scoped CSS selector.
 * @return string
 */
function oxilay_spacing_css( $spacing, $selector ) {
	$rules = array();
	foreach ( $spacing as $device => $values ) {
		$rules[ $device ]['root']['normal'] = $values;
	}
	return oxilay_block_css( $rules, $selector );
}

/**
 * Read saved site defaults with compatibility fallbacks.
 *
 * @return array
 */
function oxilay_design_values() {
	$defaults = array_map(
		static function ( $field ) {
			return $field[3];
		},
		oxilay_design_fields()
	);
	$values   = oxilay_clean_design( get_option( 'oxilay_design', array() ) );
	return is_wp_error( $values ) ? $defaults + array(
		'pageSpacing' => array(),
		'colorMode'   => 'light',
		'darkColors'  => array(),
		'custom'      => array(),
		'presets'     => oxilay_default_presets(),
	) : $values;
}

/**
 * Validate site styles, global references and dark overrides.
 *
 * @param mixed $input Candidate settings.
 * @return array|WP_Error
 */
function oxilay_clean_design( $input ) {
	if ( ! is_array( $input ) ) {
		return new WP_Error( 'design', 'Invalid site settings.', array( 'status' => 400 ) );
	}
	$values  = array();
	$grammar = oxilay_css_properties();
	foreach ( oxilay_design_fields() as $name => $field ) {
		list($section, $label, $property, $default) = $field;
		$value                                      = $input[ $name ] ?? $default;
		if ( '' === $value ) {
			$value = $default;
		}
		$is_token = 'Global Colors' === $section || 'Global Fonts' === $section;
		if ( '' !== $value && ( ! oxilay_valid_css( $value, $grammar[ $property ] ) ||
			( $is_token && strpos( $value, 'var(' ) === 0 ) ) ) {
			return new WP_Error( 'design_value', "Invalid value for $section / $label.", array( 'status' => 400 ) );
		}
		$values[ $name ] = $value;
	}
	$spacing = oxilay_clean_spacing( $input['pageSpacing'] ?? array() );
	if ( is_wp_error( $spacing ) ) {
		return $spacing;
	}
	$values['pageSpacing'] = $spacing;
	$custom                = oxilay_custom_globals( $input['custom'] ?? array() );
	if ( is_wp_error( $custom ) ) {
		return $custom;
	}
	$values['custom'] = $custom;
	// Existing token values remain the light palette. Only store dark overrides.
	$mode = $input['colorMode'] ?? 'light';
	$dark = $input['darkColors'] ?? array();
	if ( ! in_array( $mode, array( 'light', 'dark', 'system' ), true ) || ! is_array( $dark ) ) {
		return new WP_Error( 'color_mode', 'Invalid site color mode or dark palette.', array( 'status' => 400 ) );
	}
	$fields = oxilay_design_fields();
	foreach ( $dark as $id => $color ) {
		if ( ( ( $fields[ $id ][0] ?? '' ) !== 'Global Colors' && ( $custom[ $id ]['type'] ?? '' ) !== 'color' )
			|| ! oxilay_global_value_valid( 'color', $color ) ) {
			return new WP_Error( 'dark_color', 'Choose a valid global color and hex value for Dark.', array( 'status' => 400 ) );
		}
	}
	$values['colorMode']  = $mode;
	$values['darkColors'] = $dark;
	$presets              = oxilay_clean_presets( $input['presets'] ?? array() );
	if ( is_wp_error( $presets ) ) {
		return $presets;
	}
	$values['presets'] = $presets;
	return $values;
}

/**
 * Pair site settings with their revision hash.
 *
 * @return array
 */
function oxilay_design_data() {
	$values = oxilay_design_values();
	return array(
		'values'   => $values,
		'revision' => hash( 'sha256', wp_json_encode( $values ) ),
	);
}

/**
 * Save site settings if the submitted revision is still current.
 *
 * @param WP_REST_Request $request Authenticated REST request.
 * @return array|WP_Error
 */
function oxilay_save_design( $request ) {
	global $wpdb;
	$input = $request->get_param( 'values' );
	if ( is_array( $input ) ) {
		$saved = oxilay_design_values();
		foreach ( array( 'custom', 'presets', 'colorMode', 'pageSpacing' ) as $key ) {
			if ( ! array_key_exists( $key, $input ) ) {
				$input[ $key ] = $saved[ $key ];
			}
		}
		if ( ! array_key_exists( 'darkColors', $input ) ) {
			$input['darkColors'] = $saved['darkColors'];
			foreach ( $saved['custom'] as $id => $entry ) {
				if ( ( $input['custom'][ $id ]['type'] ?? '' ) !== 'color' ) {
					unset( $input['darkColors'][ $id ] );
				}
			}
		}
	}
	$values = oxilay_clean_design( $input );
	if ( is_wp_error( $values ) ) {
		return $values;
	}
	$lock = 'oxilay-design:' . md5( $wpdb->prefix );
	if ( '1' !== (string) $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 3)', $lock ) ) ) { // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Connection locks must execute on this connection.
		return new WP_Error( 'busy', 'Site settings are being saved. Try again.', array( 'status' => 409 ) );
	}
	try {
		wp_cache_delete( 'oxilay_design', 'options' );
		wp_cache_delete( 'notoptions', 'options' );
		$current = oxilay_design_data();
		if ( $request->get_param( 'revision' ) !== $current['revision'] ) {
			return new WP_Error( 'revision', 'Site settings changed elsewhere. Reload the editor.', array( 'status' => 409 ) );
		}
		if ( $values !== $current['values'] && ! update_option( 'oxilay_design', $values, false ) ) {
			return new WP_Error( 'write', 'Could not save site settings.', array( 'status' => 500 ) );
		}
		return oxilay_design_data();
	} finally {
		$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Connection locks must execute on this connection.
	}
}

add_action(
	'rest_api_init',
	static function () {
		register_rest_route(
			'oxilay/v1',
			'/site-settings',
			array(
				'methods'             => 'POST',
				'callback'            => 'oxilay_save_design',
				'permission_callback' => static function () {
					return oxilay_builder_allowed() && current_user_can( 'edit_theme_options' );
				},
			)
		);
	}
);

/**
 * Compile global tokens, palette overrides and theme rules.
 *
 * @param array $values Validated design values.
 * @return string
 */
function oxilay_design_css( $values ) {
	$rules = array();
	foreach ( $values['custom'] ?? array() as $id => $entry ) {
		$rules[':root'][] = '--oxilay-' . $entry['type'] . '-' . $id . ':' . $entry['value'];
	}
	$selectors = array(
		'content-width'   => '.oxilay-document',
		'gap'             => '.oxilay-document .oxilay-element[data-widget=container]',
		'background'      => '.oxilay-document',
		'body'            => '.oxilay-document',
		'body-color'      => 'body.oxilay-site,.oxilay-document',
		'body-background' => 'body.oxilay-site',
		'heading'         => '.oxilay-document :is(h1,h2,h3,h4,h5,h6)',
		'button'          => '.oxilay-document .oxilay-element [data-part=button]',
		'button-hover'    => '.oxilay-document .oxilay-element [data-part=button]:hover',
		'link-color'      => '.oxilay-document a:not([data-part=button])',
		'link-hover'      => '.oxilay-document a:not([data-part=button]):hover',
		'image'           => '.oxilay-document img',
		'input'           => '.oxilay-document :is(input,textarea,select)',
	);
	foreach ( oxilay_design_fields() as $name => $field ) {
		$value = $values[ $name ];
		if ( '' === $value ) {
			continue;
		}
		$property = $field[2];
		if ( 'boxed-width' === $name ) {
			$rules[':root'][] = '--oxilay-boxed-width:' . $value;
			continue;
		}
		if ( 'Global Colors' === $field[0] || 'Global Fonts' === $field[0] ) {
			$selector = ':root';
			$property = '--oxilay-' . $name;
		} else {
			$selector = $selectors[ $name ] ?? $selectors[ explode( '-', $name )[0] ];
			if ( 'gap' === $name ) {
				$property = 'gap';
			}
		}
		$rules[ $selector ][] = $property . ':' . $value;
		if ( 'content-width' === $name ) {
			$rules[ $selector ][] = 'margin-inline:auto';
		}
	}
	$rules[':root'][] = '--oxilay-default-mode:' . ( $values['colorMode'] ?? 'light' );
	$css              = oxilay_spacing_css( $values['pageSpacing'] ?? array(), 'body.oxilay-site' );
	foreach ( $rules as $selector => $declarations ) {
		$css .= $selector . '{' . implode( ';', $declarations ) . '}';
	}
	if ( ! empty( $values['darkColors'] ) ) {
		$dark = array();
		foreach ( $values['darkColors'] as $id => $color ) {
			$dark[] = '--oxilay-' . ( isset( $values['custom'][ $id ] ) ? 'color-' : '' ) . $id . ':' . $color;
		}
		$declarations = '{' . implode( ';', $dark ) . '}';
		$selector     = ':root[data-oxilay-mode="dark"]';
		$fallback     = ':root:not([data-oxilay-mode])';
		if ( 'dark' === $values['colorMode'] ) {
			$selector .= ',' . $fallback;
		}
		$css .= $selector . $declarations;
		if ( 'system' === $values['colorMode'] ) {
			$css .= '@media (prefers-color-scheme: dark){' . $fallback . $declarations . '}';
		}
	}
	foreach ( $values['presets'] ?? array() as $id => $preset ) {
		if ( empty( $preset['apply'] ) || ! preg_match( '/^h[1-6]$/D', $id ) ) {
			continue;
		}
		foreach ( array(
			'desktop' => 0,
			'tablet'  => 1024,
			'mobile'  => 767,
		) as $device => $limit ) {
			$declarations = $preset['styles'][ $device ] ?? array();
			if ( ! $declarations ) {
				continue;
			}
			$rule = '.oxilay-document ' . $id . '{';
			foreach ( $declarations as $key => $value ) {
				$rule .= $key . ':' . $value . ';';
			}
			$rule .= '}';
			$css  .= $limit ? '@media(max-width:' . $limit . 'px){' . $rule . '}' : $rule;
		}
	}
	return oxilay_webfont_css( $css );
}
