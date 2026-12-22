<?php
/**
 * Oxilay Controls.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Define native editor controls and server-side sanitizers.
 *
 * @return array
 */
function oxilay_builtin_controls() {
	$text   = static function ( $v ) {
		return is_scalar( $v ) ? sanitize_text_field( (string) $v ) : '';
	};
	$choice = static function ( $v, $f ) {
		if ( ( $f['property'] ?? '' ) === 'font-family' && oxilay_valid_css( $v, oxilay_css_properties()['font-family'] ) ) {
			return $v;
		}
		return is_scalar( $v ) && array_key_exists( (string) $v, $f['options'] ) ? (string) $v : $f['default'];
	};
	$unit   = static function ( $v, $f ) {
		$units = array_intersect( (array) ( $f['size_units'] ?? array( 'px', '%', 'em', 'rem', 'vw', 'vh' ) ), array( 'px', '%', 'em', 'rem', 'vw', 'vh', 'ch' ) );
		$first = reset( $units );
		return in_array( $v, $units, true ) ? $v : ( $first ? $first : 'px' );
	};
	$number = static function ( $v, $f ) {
		if ( ! is_numeric( $v ) || ! is_finite( (float) $v ) ) {
			return $f['default'];
		}
		return max( $f['min'] ?? -PHP_INT_MAX, min( $f['max'] ?? PHP_INT_MAX, $v + 0 ) );
	};
	return array(
		'text'        => array( 'sanitize' => $text ),
		'css-value'   => array(
			'sanitize' => static function ( $v, $field ) {
					$grammar = oxilay_css_properties()[ $field['property'] ?? '' ] ?? null;
					return $grammar && oxilay_valid_css( $v, $grammar ) ? $v : '';
			},
		),
		'icon'        => array(
			'sanitize' => static function ( $v ) use ( $text ) {
					$token = $text( $v );
					return strpos( $token, 'fa:' ) === 0 && ! oxilay_icon_data( $token ) ? '' : $token;
			},
		),
		'textarea'    => array(
			'sanitize' => static function ( $v ) {
								return sanitize_textarea_field( $v );
			},
		),
		'url'         => array(
			'sanitize' => static function ( $v ) {
								return is_string( $v ) ? esc_url_raw( $v ) : '';
			},
		),
		'menu'        => array(
			'default'  => 0,
			'sanitize' => static function ( $v ) {
								return is_scalar( $v ) ? intval( $v ) : 0;
			},
		),
		'image'       => array(
			'default'  => 0,
			'sanitize' => static function ( $v ) {
								return is_scalar( $v ) ? absint( $v ) : 0;
			},
		),
		'number'      => array( 'sanitize' => $number ),
		'select'      => array( 'sanitize' => $choice ),
		'choose'      => array( 'sanitize' => $choice ),
		'multiselect' => array(
			'default'  => array(),
			'sanitize' => static function ( $v, $f ) {
				return array_values(
					array_unique(
						array_filter(
							array_map( 'strval', array_filter( (array) $v, 'is_scalar' ) ),
							static function ( $key ) use ( $f ) {
								return array_key_exists( $key, $f['options'] );
							}
						)
					)
				);
			},
		),
		'color'       => array(
			'sanitize' => static function ( $v ) {
								return oxilay_valid_css( $v, 'color' ) ? $v : '';
			},
		),
		'switcher'    => array(
			'default'  => false,
			'sanitize' => static function ( $v ) {
								return rest_sanitize_boolean( $v );
			},
		),
		'gallery'     => array(
			'default'  => array(),
			'sanitize' => static function ( $v ) {
								return array_values( array_filter( array_map( 'absint', array_filter( (array) $v, 'is_scalar' ) ) ) );
			},
		),
		'slider'      => array(
			'sanitize' => static function ( $v, $f ) use ( $unit, $number ) {
				if ( ! is_array( $v ) || ! is_numeric( $v['size'] ?? null ) ) {
					return '';
				}
				return array(
					'size' => $number( $v['size'], $f ),
					'unit' => $unit( $v['unit'] ?? '', $f ),
				);
			},
		),
		'dimensions'  => array(
			'sanitize' => static function ( $v, $f ) use ( $unit ) {
				if ( ! is_array( $v ) ) {
					return '';
				}
				$out = array( 'unit' => $unit( $v['unit'] ?? '', $f ) );
				foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
					$out[ $side ] = is_numeric( $v[ $side ] ?? null ) ? (float) $v[ $side ] : '';
				}
				return $out;
			},
		),
		'items'       => array(
			'default'  => array(),
			'sanitize' => static function ( $v, $f ) {
				$out = array();
				foreach ( (array) $v as $item ) {
					if ( is_array( $item ) ) {
									$out[] = oxilay_clean_fields( $item, $f['options'] );
					}
				}
				return $out;
			},
		),
		'rich'        => array(
			'sanitize' => 'oxilay_rich_text',
		),
	);
}

/**
 * Map supported properties to validation rules.
 *
 * @return array
 */
function oxilay_css_properties() {
	static $properties;
	if ( null === $properties ) {
		$properties = array_merge( ...array_values( oxilay_controls() ) );
	}
	return $properties;
}

/**
 * Determine whether a control's conditions match.
 *
 * @param array $field Control schema.
 * @param array $props Sanitized widget properties.
 * @return bool
 */
function oxilay_control_visible( $field, $props ) {
	foreach ( $field['condition'] ?? array() as $id => $allowed ) {
		$negated = substr( $id, -1 ) === '!';
		$key     = $negated ? substr( $id, 0, -1 ) : $id;
		if ( in_array( $props[ $key ] ?? null, is_array( $allowed ) ? $allowed : array( $allowed ), true ) === $negated ) {
			return false;
		}
	}
	return true;
}

// Only selectors declared in PHP are compiled. Values still pass the CSS property's grammar.
/**
 * Build CSS from validated addon control selectors.
 *
 * @param array  $fields Control definitions.
 * @param array  $props Sanitized widget properties.
 * @param string $wrapper Scoped widget selector.
 * @return string
 */
function oxilay_widget_control_css( $fields, $props, $wrapper ) {
	$output  = array(
		'desktop' => '',
		'tablet'  => '',
		'mobile'  => '',
	);
	$allowed = oxilay_css_properties();
	foreach ( $fields as $id => $field ) {
		if ( empty( $field['selectors'] ) || ! oxilay_control_visible( $field, $props ) ) {
			continue;
		}
		$value = $props[ $id ] ?? '';
		if ( '' === $value || null === $value ) {
			continue;
		}
		$tokens = array();
		if ( is_scalar( $value ) ) {
			$tokens['{{VALUE}}'] = (string) $value;
		} elseif ( is_array( $value ) ) {
			foreach ( array( 'size', 'unit', 'top', 'right', 'bottom', 'left' ) as $k ) {
				if ( isset( $value[ $k ] ) && is_scalar( $value[ $k ] ) ) {
					$tokens[ '{{' . strtoupper( $k ) . '}}' ] = (string) $value[ $k ];
				}
			}
		}
		foreach ( $field['selectors'] as $selector => $declarations ) {
			if ( strpos( $selector, '{{WRAPPER}}' ) === false ) {
				continue;
			}
			$css = '';
			foreach ( explode( ';', $declarations ) as $declaration ) {
				$pair = explode( ':', $declaration, 2 );
				if ( count( $pair ) !== 2 ) {
					continue;
				}
				$key = trim( $pair[0] );
				$val = trim( strtr( $pair[1], $tokens ) );
				if ( in_array( $key, array( 'padding', 'margin' ), true ) ) {
					$sides = preg_split( '/\s+/', $val );
					if ( count( $sides ) > 4 ) {
						continue;
					}
					foreach ( $sides as $side ) {
						if ( ! oxilay_valid_css( $side, 'length' ) ) {
							continue 2;
						}
					}
					$css .= "$key:$val;";
				} elseif ( isset( $allowed[ $key ] ) && oxilay_valid_css( $val, $allowed[ $key ] ) ) {
					if ( 'background-image' === $key ) {
						$val = oxilay_background_css( $val );
					}
					$css .= "$key:$val;";
				}
			}
			if ( $css ) {
				$output[ $field['device'] ?? 'desktop' ] .= str_replace( '{{WRAPPER}}', $wrapper, $selector ) . '{' . $css . '}';
			}
		}
	}
	return $output['desktop'] . ( $output['tablet'] ? '@media(max-width:1024px){' . $output['tablet'] . '}' : '' ) . ( $output['mobile'] ? '@media(max-width:767px){' . $output['mobile'] . '}' : '' );
}


/**
 * Enforce the rich text format on input and at the HTML output boundary.
 *
 * @param mixed $v Rich text.
 * @return string
 */
function oxilay_rich_text( $v ) {
	return wp_kses(
		is_string( $v ) ? $v : '',
		array(
			'p'          => array(),
			'div'        => array(),
			'br'         => array(),
			'b'          => array(),
			'strong'     => array(),
			'i'          => array(),
			'em'         => array(),
			'ul'         => array(),
			'ol'         => array(),
			'li'         => array(),
			'blockquote' => array(),
			'u'          => array(),
			'a'          => array(
				'href'  => true,
				'title' => true,
			),
		)
	);
}
