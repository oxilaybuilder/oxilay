<?php
/**
 * Oxilay Presets.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

// Only properties declared by the corresponding Oxilay control group are linkable.
/**
 * List properties permitted in each style preset.
 *
 * @return array
 */
function oxilay_preset_groups() {
	static $groups;
	if ( isset( $groups ) ) {
		return $groups;
	}
	$groups = array_map( 'array_keys', oxilay_group_controls() );
	unset( $groups['image-size'] );
	foreach ( array( 'flex-container', 'grid-container' ) as $id ) {
		$groups[ $id ] = array_values( array_diff( $groups[ $id ], array( 'display' ) ) );
	}
	$groups['spacing'] = array();
	foreach ( array( 'margin', 'padding' ) as $key ) {
		foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
			$groups['spacing'][] = "$key-$side";
		}
	}
	return $groups;
}

/**
 * Define the built-in typography presets.
 *
 * @return array
 */
function oxilay_default_presets() {
	$presets = array();
	foreach ( array( 'primary', 'secondary', 'text', 'accent' ) as $id ) {
		$presets[ $id ] = array(
			'name'   => ucfirst( $id ),
			'group'  => 'typography',
			'styles' => array( 'desktop' => array( 'font-family' => "var(--oxilay-font-$id)" ) ),
		);
	}
	// Existing sites keep their theme headings until the designer opts in.
	foreach ( array( 48, 40, 32, 26, 22, 18 ) as $index => $size ) {
		$id             = 'h' . ( $index + 1 );
		$presets[ $id ] = array(
			'name'   => strtoupper( $id ),
			'group'  => 'typography',
			'styles' => array(
				'desktop' => array(
					'font-size'   => $size . 'px',
					'font-weight' => '700',
					'line-height' => '1.2',
				),
			),
			'apply'  => false,
		);
	}
	return $presets;
}

/**
 * Validate the device values of a preset.
 *
 * @param string $group Style group.
 * @param mixed  $input Candidate settings.
 * @return array|null
 */
function oxilay_preset_styles( $group, $input ) {
	$groups = oxilay_preset_groups();
	if ( ! is_string( $group ) || ! isset( $groups[ $group ] ) || ! is_array( $input ) ) {
		return null;
	}
	$css = oxilay_css_properties();
	$out = array();
	foreach ( $input as $device => $rules ) {
		if ( ! in_array( $device, array( 'desktop', 'tablet', 'mobile' ), true ) || ! is_array( $rules ) ) {
			return null;
		}
		foreach ( $rules as $key => $value ) {
			if ( ! in_array( $key, $groups[ $group ], true ) || ! oxilay_valid_css( $value, $css[ $key ] ) ) {
				return null;
			}
			$out[ $device ][ $key ] = $value;
		}
	}
	return $out;
}

/**
 * Validate a collection of named site styles.
 *
 * @param mixed $input Candidate settings.
 * @return array|WP_Error
 */
function oxilay_clean_presets( $input ) {
	$error = new WP_Error( 'invalid_presets', 'Check global style names and property values.', array( 'status' => 400 ) );
	if ( ! is_array( $input ) || count( $input ) > 510 ) {
		return $error;
	}
	$out = oxilay_default_presets();
	foreach ( $input as $id => $item ) {
		$system = isset( $out[ $id ] );
		if ( ! is_array( $item ) || ( ! $system && ! preg_match( '/^p[a-f0-9]{16}$/D', $id ) ) ) {
			return $error;
		}
		$group = $item['group'] ?? '';
		if ( $system && 'typography' !== $group ) {
			return $error;
		}
		$name   = $system ? $out[ $id ]['name'] : ( is_string( $item['name'] ?? null ) ? sanitize_text_field( $item['name'] ) : '' );
		$styles = oxilay_preset_styles( $group, $item['styles'] ?? null );
		if ( null === $styles || '' === $name || strlen( $name ) > 192 ) {
			return $error;
		}
		$out[ $id ] = compact( 'name', 'group', 'styles' );
		if ( preg_match( '/^h[1-6]$/D', $id ) ) {
			$out[ $id ]['apply'] = true === ( $item['apply'] ?? false );
		}
	}
	return $out;
}

// A reference is scoped to one part and state. Its snapshot survives preset deletion.
/**
 * Verify the preset reference and its local fallback.
 *
 * @param string $group Style group.
 * @param mixed  $value Submitted value.
 * @param array  $allowed Permitted properties.
 * @return array|null
 */
function oxilay_preset_link( $group, $value, $allowed ) {
	$keys = oxilay_preset_groups()[ $group ] ?? null;
	$id   = $value['id'] ?? null;
	if ( ! $keys || array_diff( $keys, array_keys( $allowed ) ) || ! is_string( $id ) ) {
		return null;
	}
	if ( ! preg_match( '/^p[a-f0-9]{16}$/D', $id ) && ( 'typography' !== $group || ! isset( oxilay_default_presets()[ $id ] ) ) ) {
		return null;
	}
	$fallback = oxilay_preset_styles( $group, $value['fallback'] ?? null );
	return null === $fallback ? null : compact( 'id', 'fallback' );
}

/**
 * Merge referenced styles and device-specific overrides.
 *
 * @param array      $style Responsive declarations.
 * @param array|null $design Site settings, or null to resolve automatically.
 * @return array
 */
function oxilay_resolve_presets( $style, $design = null ) {
	$style = (array) $style;
	foreach ( $style['desktop'] ?? array() as $part => $states ) {
		foreach ( $states as $state => $props ) {
			foreach ( $props as $key => $link ) {
				if ( substr( $key, 0, 1 ) !== '@' ) {
					continue;
				}
				unset( $style['desktop'][ $part ][ $state ][ $key ] );
				if ( null === $design ) {
					$design = oxilay_preview_request()['design'] ?? oxilay_design_values();
				}
				$preset = $design['presets'][ $link['id'] ] ?? null;
				$styles = ( $preset['group'] ?? '' ) === substr( $key, 1 ) ? $preset['styles'] : $link['fallback'];
				foreach ( $styles as $device => $values ) {
					$style[ $device ][ $part ][ $state ] = ( $style[ $device ][ $part ][ $state ] ?? array() ) + $values;
				}
			}
		}
	}
	return array_intersect_key(
		array_replace(
			array(
				'desktop' => array(),
				'tablet'  => array(),
				'mobile'  => array(),
			),
			$style
		),
		$style
	);
}
