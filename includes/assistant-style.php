<?php
/**
 * Convert common model output to editor declarations before normal document validation.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Record a bounded list of property names for review. Never include CSS values.
 *
 * @param array  $warnings Unique issues by path.
 * @param string $type Widget type.
 * @param string $path Style path.
 */
function oxilay_assistant_style_warning( &$warnings, $type, $path ) {
	if ( count( $warnings ) < 10 ) {
		$name                              = preg_match( '/^[a-zA-Z0-9@._-]{1,90}$/D', $path ) ? $path : 'style';
		$warnings[ $type . ' · ' . $name ] = true;
	}
}

/**
 * Expand common shorthand declarations into registered editor properties.
 * These values must still pass oxilay_styles() before use.
 *
 * @param string $key Property name.
 * @param mixed  $value Proposed CSS value.
 * @return array
 */
function oxilay_assistant_declarations( $key, $value ) {
	if ( 0 === strpos( $key, '@' ) && is_array( $value ) ) {
		return array( $key => $value );
	}
	if ( ! is_string( $value ) && ! is_int( $value ) && ! is_float( $value ) ) {
		return array();
	}
	$value = trim( (string) $value );
	if ( '' === $value || strlen( $value ) > 200 ) {
		return array();
	}
	$value = preg_replace( '/\s+/', ' ', $value );
	// The editor stores alpha in the last two hex digits, including for shadows.
	$value  = preg_replace_callback(
		'/\brgba?\( *(\d{1,3}) *, *(\d{1,3}) *, *(\d{1,3})(?: *, *(0|1|0?\.\d{1,4}|1\.0+))? *\)/i',
		static function ( $m ) {
			if ( max( (int) $m[1], (int) $m[2], (int) $m[3] ) > 255 ) {
				return $m[0];
			}
			return sprintf( '#%02x%02x%02x', $m[1], $m[2], $m[3] ) . ( isset( $m[4] ) ? sprintf( '%02x', round( 255 * (float) $m[4] ) ) : '' );
		},
		$value
	);
	$values = explode( ' ', $value );
	if ( in_array( $key, array( 'padding', 'margin' ), true ) && count( $values ) <= 4 ) {
		return array(
			$key . '-top'    => $values[0],
			$key . '-right'  => $values[1] ?? $values[0],
			$key . '-bottom' => $values[2] ?? $values[0],
			$key . '-left'   => $values[3] ?? $values[1] ?? $values[0],
		);
	}
	if ( 'gap' === $key && count( $values ) <= 2 ) {
		return array(
			'row-gap'    => $values[0],
			'column-gap' => $values[1] ?? $values[0],
		);
	}
	if ( 'border' === $key ) {
		if ( 'none' === $value ) {
			return array( 'border-style' => 'none' );
		}
		if ( 3 === count( $values ) && oxilay_valid_css( $values[0], 'length' ) && oxilay_valid_css( $values[1], oxilay_css_properties()['border-style'] ) && oxilay_valid_css( $values[2], 'color' ) ) {
			return array_combine( array( 'border-width', 'border-style', 'border-color' ), $values );
		}
	}
	if ( 'background' === $key ) {
		$key = oxilay_valid_css( $value, 'color' ) ? 'background-color' : 'background-image';
	}
	if ( 'background-image' === $key || 'grid-template-columns' === $key || 'grid-template-rows' === $key ) {
		$value = str_replace( ', ', ',', $value );
	}
	return array( $key => $value );
}

/**
 * Accept explicit editor paths, dotted paths and declarations with missing levels.
 * Unknown groups never get interpreted as a different device, part or state.
 *
 * @param mixed  $input Untrusted AI style object.
 * @param string $type Registered widget type.
 * @param array  $parts Registered style parts.
 * @param array  $warnings Review notes.
 * @return array
 */
function oxilay_assistant_style( $input, $type, $parts, &$warnings ) {
	if ( ! is_array( $input ) ) {
		oxilay_assistant_style_warning( $warnings, $type, 'style' );
		return array();
	}
	$properties = oxilay_css_properties();
	$aliases    = array(
		'heading' => 'title',
		'text'    => 'body',
		'button'  => 'button',
		'image'   => 'image',
		'icon'    => 'icon',
	);
	$output     = array();
	$walk       = static function ( $entries, $path ) use ( &$walk, &$output, &$warnings, $type, $parts, $properties, $aliases ) {
		foreach ( $entries as $raw => $value ) {
			if ( ! is_string( $raw ) || strlen( $raw ) > 120 ) {
				oxilay_assistant_style_warning( $warnings, $type, 'style' );
				continue;
			}
			$tokens = explode( '.', $raw );
			$group  = is_array( $value ) && 0 !== strpos( $raw, '@' );
			$key    = $group ? '' : array_pop( $tokens );
			$target = $path;
			foreach ( $tokens as $token ) {
				$token = strtolower( $token );
				if ( in_array( $token, array( 'desktop', 'tablet', 'mobile' ), true ) ) {
					$level = 'device';
				} elseif ( in_array( $token, array( 'normal', 'hover', 'active' ), true ) ) {
					$level = 'state';
				} elseif ( 'root' === $token || in_array( $token, $parts, true ) ) {
					$level = 'part';
				} elseif ( $token === $type && isset( $aliases[ $type ] ) ) {
					$level = 'part';
					$token = $aliases[ $type ];
				} else {
					oxilay_assistant_style_warning( $warnings, $type, $raw );
					continue 2;
				}
				if ( isset( $target[ $level ] ) ) {
					oxilay_assistant_style_warning( $warnings, $type, $raw );
					continue 2;
				}
				$target[ $level ] = $token;
			}
			if ( $group ) {
				$walk( $value, $target );
				continue;
			}
			$key          = strtolower( preg_replace( '/([a-z0-9])([A-Z])/', '$1-$2', str_replace( '_', '-', $key ) ) );
			$declarations = oxilay_assistant_declarations( $key, $value );
			if ( ! $declarations ) {
				oxilay_assistant_style_warning( $warnings, $type, $key );
				continue;
			}
			$device = $target['device'] ?? 'desktop';
			$state  = $target['state'] ?? 'normal';
			foreach ( $declarations as $property => $css ) {
				$part = $target['part'] ?? 'root';
				if ( ! isset( $target['part'] ) && isset( $aliases[ $type ] ) && ( 'button' === $type || preg_match( '/^(color$|font-|text-|letter-spacing|line-height|word-spacing|object-fit)/', $property ) ) ) {
					$part = $aliases[ $type ];
				}
				if ( is_string( $css ) && in_array( $properties[ $property ] ?? '', array( 'length', 'edges' ), true ) && preg_match( '/^-?(?:\d+|\d*\.\d+)$/D', $css ) && '0' !== $css ) {
					$css .= 'px';
				}
				$output[ $device ][ $part ][ $state ][ $property ] = $css;
			}
		}
	};
	$walk( $input, array() );
	return $output;
}
