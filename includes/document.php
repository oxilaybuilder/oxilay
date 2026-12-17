<?php
/**
 * Oxilay Document.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Sanitize widget properties using registered control definitions.
 *
 * @param array $raw Submitted field values.
 * @param array $fields Control definitions.
 * @return array
 * @throws InvalidArgumentException If the requested control definition is invalid.
 */
function oxilay_clean_fields( $raw, $fields ) {
	$out = array();
	foreach ( $fields as $key => $field ) {
		$value   = $raw[ $key ] ?? $field['default'];
		$control = oxilay_controls_manager()->get( $field['kind'] );
		if ( ! $control ) {
			throw new InvalidArgumentException( esc_html( 'Missing control type: ' . $field['kind'] ) );
		}
		$out[ $key ] = isset( $field['device'] ) && '' === $value ? '' : $control->sanitize_value( $value, $field );
	}
	return $out;
}

/**
 * Provide the allowed CSS grammar for each property type.
 *
 * @return array
 */
function oxilay_css_patterns() {
	$percent = '(?:[0-9]{1,2}|1[0-9]{2}|200)%';
	$track   = '(?:auto|min-content|max-content|(?:\d{1,4}|\d{0,4}\.\d{1,3})(?:px|%|fr|rem|em|vw|vh))';
	return array(
		'filter'      => '/^(?:none|blur\((?:\d(?:\.\d)?|10)px\) brightness\(' . $percent . '\) contrast\(' . $percent . '\) saturate\(' . $percent . '\) hue-rotate\((?:[0-9]{1,2}|[12][0-9]{2}|3[0-5][0-9]|360)deg\))$/D',
		'tracks'      => '/^(?:none|repeat\((?:[1-9]|1[0-9]|2[0-4]),minmax\(0,1fr\)\)|' . $track . '(?: ' . $track . '){0,23})$/D',
		'background'  => '/^(?:none|media:[1-9]\d{0,17}|radial-gradient\(circle,#[a-f\d]{6}(?:[a-f\d]{2})?,#[a-f\d]{6}(?:[a-f\d]{2})?\)|linear-gradient\(\d{1,3}deg,#[a-f\d]{6}(?:[a-f\d]{2})?,#[a-f\d]{6}(?:[a-f\d]{2})?\))$/iD',
		'line-height' => '/^(?:\d+|\d*\.\d+)(?:px|%|rem|em|vh|vw|ch)?$/D',
		'length'      => '/^(?:auto|none|0|-?(?:\d+|\d*\.\d+)(?:px|%|rem|em|vw|vh|ch))$/D',
		'color'       => '/^(?:#[a-f\d]{3,4}|#[a-f\d]{6}|#[a-f\d]{8}|transparent|inherit)$/iD',
		'integer'     => '/^-?\d{1,6}$/D',
		'number'      => '/^(?:\d+|\d*\.\d+)$/D',
		'time'        => '/^\d+(?:\.\d+)?m?s$/D',
		'shadow'      => '/^(?:none|(?:inset )?(?:-?\d+(?:px)? ){2,4}#[a-f\d]{3,8})$/iD',
		'text-shadow' => '/^(?:none|(?:-?\d+(?:px)? ){2,3}#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8}))$/iD',
		'transform'   => '/^(?:none|(?:(?:rotate\(-?\d+(?:\.\d+)?deg\)|scale\(\d+(?:\.\d+)?\)|translate[XY]\(-?\d+(?:px|%)\))\s*)+)$/D',
	);
}

/**
 * Check a CSS value or typed global reference.
 *
 * @param mixed  $value Submitted value.
 * @param string $kind Value type.
 * @return bool
 */
function oxilay_valid_css( $value, $kind ) {
	if ( ! is_string( $value ) || strlen( $value ) > 140 ) {
		return false;
	}
	if ( 'edges' === $kind ) {
		$parts = explode( ' ', $value );
		if ( count( $parts ) > 4 ) {
			return false;
		}
		foreach ( $parts as $part ) {
			if ( ! oxilay_valid_css( $part, 'length' ) || in_array( $part, array( 'auto', 'none' ), true ) || substr( $part, 0, 1 ) === '-' ) {
				return false;
			}
		}
		return true;
	}
	if ( oxilay_css_properties()['font-family'] === $kind && oxilay_global_value_valid( 'font', $value ) ) {
		return true;
	}
	if ( preg_match( '/^var\(--oxilay-(color|font|size)-g[a-f0-9]{16},([^()]+)\)$/D', $value, $ref ) ) {
		$kinds = array(
			'color' => 'color',
			'font'  => oxilay_css_properties()['font-family'],
			'size'  => 'length',
		);
		return $kind === $kinds[ $ref[1] ] && oxilay_global_value_valid( $ref[1], $ref[2] );
	}
	if ( 'color' === $kind && preg_match( '/^var\(--oxilay-(primary|secondary|text|accent)\)$/D', $value ) ) {
		return true;
	}
	if ( oxilay_css_properties()['font-family'] === $kind && preg_match( '/^var\(--oxilay-font-(primary|secondary|text|accent)\)$/D', $value ) ) {
		return true;
	}
	$patterns = oxilay_css_patterns();
	return isset( $patterns[ $kind ] ) ? (bool) preg_match( $patterns[ $kind ], $value ) : in_array( $value, explode( '|', $kind ), true );
}

/**
 * Keep allowed responsive styles, states and preset references.
 *
 * @param mixed  $input Candidate settings.
 * @param string $type Element or control type.
 * @return array
 */
function oxilay_styles( $input, $type ) {
	if ( empty( $input ) ) {
		return array();
	}
	$groups = oxilay_controls();
	$parts  = oxilay_elements_manager()->get( $type )->definition()['parts'];
	$output = array();
	foreach ( array( 'desktop', 'tablet', 'mobile' ) as $device ) {
		foreach ( array_merge( array( 'root' ), $parts ) as $part ) {
			$allowed = $groups['Style'];
			if ( 'root' !== $part ) {
				if ( 'color-mode' === $type && 'group' === $part ) {
					$allowed += array_intersect_key( $groups['Layout'], array_flip( array( 'flex-direction', 'column-gap', 'row-gap' ) ) );
				} elseif ( ( 'mode-toggle' === $type && 'button' === $part ) || ( 'color-mode' === $type && 'option' === $part ) ) {
					$allowed['column-gap'] = $groups['Layout']['column-gap'];
				}
				$allowed += array_intersect_key( $groups['Advanced'], array_flip( array( 'width', 'height', 'max-width', 'min-height', 'transition-duration' ) ) );
				foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
					$allowed[ 'margin-' . $side ]  = 'length';
					$allowed[ 'padding-' . $side ] = 'length';
				}
			} else {
				$allowed += $groups['Advanced'];
				if ( 'container' === $type ) {
					$allowed += $groups['Layout'];
				}
				if ( 'gallery' === $type ) {
					$allowed += array_intersect_key( $groups['Layout'], oxilay_group_controls()['grid-container'] );
				}
			}
			foreach ( array( 'normal', 'hover', 'active' ) as $state ) {
				foreach ( (array) ( $input[ $device ][ $part ][ $state ] ?? array() ) as $key => $value ) {
					if ( 'desktop' === $device && substr( $key, 0, 1 ) === '@' ) {
						$link = oxilay_preset_link( substr( $key, 1 ), $value, $allowed );
						if ( $link ) {
							$output[ $device ][ $part ][ $state ][ $key ] = $link;
						}
						continue;
					}
					if ( 'animation-name' === $key && in_array( $value, array( 'dcb-fade', 'dcb-slide' ), true ) ) {
						$value = str_replace( 'dcb-', 'oxilay-', $value );
					}
					if ( isset( $allowed[ $key ] ) && oxilay_valid_css( $value, $allowed[ $key ] ) ) {
						$output[ $device ][ $part ][ $state ][ $key ] = $value;
					}
				}
			}
		}
	}
	return $output;
}

/**
 * Convert a legacy element without writing the source document.
 *
 * @param array $b Element data.
 * @return array
 */
function oxilay_upgrade_block( $b ) {
	$p = $b['props'] ?? array();
	$s = array();
	$t = $b['type'];
	if ( 'container' === $t ) {
		foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
			$s['desktop']['root']['normal'][ "padding-$side" ] = intval( $p['padding'] ?? 32 ) . 'px';
		}
		$s['desktop']['root']['normal']['background-color'] = $p['background'] ?? '#f1f5f9';
		$b['children']                                      = array_map( 'oxilay_upgrade_block', $b['children'] ?? array() );
	} else {
		$part                                     = array(
			'heading' => 'title',
			'button'  => 'button',
			'text'    => 'body',
		)[ $t ] ?? 'root';
		$s['desktop'][ $part ]['normal']['color'] = $p['color'] ?? '#0f172a';
		$s['desktop']['root']['normal']['text-align'] = $p['align'] ?? 'left';
		if ( 'button' === $t ) {
			$s['desktop']['button']['normal']['background-color'] = $p['background'] ?? '#2563eb';
		}
		if ( 'text' === $t ) {
			$b['props']['text'] = nl2br( esc_html( $p['text'] ?? '' ) );
		}
	}
	$b['style']     = $s;
	$b['className'] = 'oxilay-legacy';
	return $b;
}

/**
 * Normalize the element tree and enforce nesting and ID constraints.
 *
 * @param mixed $doc Document payload.
 * @return array|WP_Error
 */
function oxilay_sanitize_document( $doc ) {
	if ( ! is_array( $doc ) || ! is_array( $doc['blocks'] ?? null ) || ! in_array( $doc['version'] ?? 1, array( 1, 2 ), true ) ) {
		return new WP_Error( 'oxilay_document', 'Unsupported document.', array( 'status' => 400 ) );
	}
	$catalog = oxilay_catalog();
	$seen    = array();
	$clean   = static function ( $b, $depth ) use ( &$clean, &$seen, $catalog ) {
		if ( ! is_array( $b ) || ( array_key_exists( 'children', $b ) && ! is_array( $b['children'] ) ) ) {
			throw new InvalidArgumentException( 'Invalid child collection.' );
		}
		$type = $b['type'] ?? '';
		$id   = $b['id'] ?? '';
		if ( ! is_string( $type ) || ! preg_match( '/^[a-z][a-z0-9_-]*$/D', $type ) || ! is_string( $id ) || ! preg_match( '/^[a-zA-Z0-9_-]{1,100}$/D', $id ) || isset( $seen[ $id ] ) || $depth > 40 ) {
			throw new InvalidArgumentException( 'Invalid element, duplicate ID, or excessive nesting.' );
		}
		if ( ! in_array( $type, array( 'container', 'tabs' ), true ) && ! empty( $b['children'] ) ) {
			throw new InvalidArgumentException( 'Only containers and tabs can hold child elements.' );
		}
		$seen[ $id ] = true;
		$label       = is_string( $b['name'] ?? null ) ? wp_html_excerpt( sanitize_text_field( $b['name'] ), 80, '' ) : '';
		if ( ! isset( $catalog[ $type ] ) ) {
			// Keep an inactive addon's data opaque until its schema is available again.
			return array(
				'id'        => $id,
				'type'      => $type,
				'name'      => $label,
				'props'     => (object) (array) ( $b['props'] ?? array() ),
				'style'     => (object) (array) ( $b['style'] ?? array() ),
				'cssId'     => sanitize_html_class( $b['cssId'] ?? '' ),
				'className' => sanitize_text_field( $b['className'] ?? '' ),
			);
		}
		$classes = preg_split( '/\s+/', (string) ( $b['className'] ?? '' ), -1, PREG_SPLIT_NO_EMPTY );
		foreach ( array_keys( $classes, 'dcb-legacy', true ) as $index ) {
			$classes[ $index ] = 'oxilay-legacy';
		}
		$out = array(
			'id'        => $id,
			'type'      => $type,
			'props'     => (object) oxilay_clean_fields( (array) ( $b['props'] ?? array() ), $catalog[ $type ]['fields'] ),
			'style'     => (object) oxilay_styles( $b['style'] ?? array(), $type ),
			'cssId'     => sanitize_html_class( $b['cssId'] ?? '' ),
			'className' => implode( ' ', array_map( 'sanitize_html_class', $classes ) ),
		);
		if ( 'tabs' === $type ) {
			$panels = array_values( $b['children'] ?? array() );
			$items  = $out['props']->items;
			if ( $panels && count( $panels ) !== count( $items ) ) {
				throw new InvalidArgumentException( 'Tab panels do not match the tab list.' );
			}
			$out['children'] = array();
			foreach ( $items as $i => $item ) {
				// Stable IDs let old text tabs open without changing revision hashes on every request.
				$panel = $panels[ $i ] ?? array(
					'type' => 'container',
					'id'   => 'panel-' . md5( $id . '-' . $i ),
				);
				if ( 'container' !== ( $panel['type'] ?? '' ) ) {
					throw new InvalidArgumentException( 'Each tab requires a panel container.' );
				}
				$out['children'][] = $clean( $panel, $depth + 1 );
			}
		}
		if ( 'container' === $type ) {
			$out['children'] = array();
			foreach ( $b['children'] ?? array() as $child ) {
				$out['children'][] = $clean( $child, $depth + 1 );
			}
		}
		if ( '' !== $label ) {
			$out['name'] = $label;
		}
		return $out;
	};
	try {
		$blocks = array();
		foreach ( $doc['blocks'] as $block ) {
			$blocks[] = $clean( ( $doc['version'] ?? 1 ) === 1 ? oxilay_upgrade_block( $block ) : $block, 0 );
		}
		return array(
			'version' => 2,
			'blocks'  => $blocks,
		);
	} catch ( Throwable $error ) {
		return new WP_Error( 'oxilay_element', $error->getMessage(), array( 'status' => 400 ) );
	}
}

/**
 * Read and validate a stored document.
 *
 * @param int $id Post or template identifier.
 * @return array|WP_Error
 */
function oxilay_get_document( $id ) {
	$raw = oxilay_meta( $id, OXILAY_META_KEY );
	// WordPress meta can store object-valued empty maps. Normalize them at the boundary.
	return oxilay_sanitize_document(
		oxilay_has_document( $id ) ? json_decode( wp_json_encode( $raw ), true ) : array(
			'version' => 2,
			'blocks'  => array(),
		)
	);
}
