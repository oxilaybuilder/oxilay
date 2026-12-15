<?php
/**
 * Oxilay Icons.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

// Font Awesome Free 6.7.2 by Fonticons, Inc. (CC BY 4.0). Only use our bundled paths.
/**
 * Read a matching path from the bundled Font Awesome collection.
 *
 * @param string $token Icon identifier.
 * @return array|null
 */
function oxilay_icon_data( $token ) {
	static $sets = array();
	if ( ! is_string( $token ) || ! preg_match( '/^fa:(solid|regular|brands):([a-z0-9-]+)$/D', $token, $parts ) ) {
		return null;
	}
	$style = $parts[1];
	if ( ! isset( $sets[ $style ] ) ) {
		$sets[ $style ] = wp_json_file_decode( OXILAY_DIR . '/assets/fontawesome/' . $style . '.json', array( 'associative' => true ) );
	}
	return $sets[ $style ][ $parts[2] ] ?? null;
}

/**
 * Render an accessible SVG or escaped legacy glyph.
 *
 * @param mixed $value Submitted value.
 * @return string
 */
function oxilay_icon_html( $value ) {
	if ( '' === $value ) {
		return '';
	}
	$data = oxilay_icon_data( $value );
	// Legacy documents may store a literal glyph.
	if ( ! $data ) {
		return esc_html( $value );
	}
	return '<svg class="oxilay-fa" aria-hidden="true" focusable="false" viewBox="0 0 ' . absint( $data[0] ) . ' 512" width="1em" height="1em" fill="currentColor"><path d="' . esc_attr( $data[1] ) . '"/></svg>';
}
