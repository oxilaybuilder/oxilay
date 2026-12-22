<?php
/**
 * Oxilay Frontend.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'the_content',
	static function ( $content ) {
		static $rendering = false;
		$id               = get_the_ID();
		$preview          = oxilay_preview_request();
		$editing          = $preview && $preview['id'] === (int) $id;
		if ( $rendering || ! is_singular( 'page' ) || ! in_the_loop() || ! is_main_query() || ( ! $editing && ( post_password_required( $id ) || ! oxilay_has_document( $id ) ) ) ) {
			return $content;
		}
		$rendering = true;
		try {
			return oxilay_render_document( $id, $id ); } finally {
				$rendering = false;
			}
	},
	99
);
/**
 * Load public styles, palette handling and widget dependencies.
 */
function oxilay_front_assets() {
	add_filter(
		'body_class',
		static function ( $classes ) {
			$classes[] = 'oxilay-site';
			return $classes;
		}
	);
	wp_register_script( 'oxilay-swiper', OXILAY_URL . 'assets/swiper/swiper-bundle.min.js', array(), '12.2.0', true );
	if ( oxilay_preview_request() ) {
		wp_enqueue_script( 'oxilay-swiper' );
	}
	oxilay_enqueue_fonts();
	wp_enqueue_style( 'oxilay-front', oxilay_asset_url( 'assets/css/frontend.css' ), array(), OXILAY_VERSION );
	wp_enqueue_script( 'oxilay-front', oxilay_asset_url( 'assets/js/frontend.js' ), array( 'oxilay-sdk' ), OXILAY_VERSION, true );
	$design  = oxilay_preview_request()['design'] ?? oxilay_design_values();
	$preview = oxilay_preview_request();
	$widgets = array();
	$css     = oxilay_design_css( $design ) . oxilay_page_css( oxilay_front_page_settings() );
	foreach ( oxilay_front_documents() as $id ) {
		$editing = $preview && (int) $id === $preview['id'];
		$doc     = $editing ? $preview['document'] : oxilay_get_document( $id );
		if ( is_wp_error( $doc ) ) {
			continue;
		}
		if ( oxilay_meta( $id, '_oxilay_location' ) ) {
			$css .= oxilay_template_styles( $id, $editing ? $preview['settings'] : oxilay_page_settings( $id ) );
		}
		$rules = oxilay_collect_styles( $doc['blocks'], $id, $design, $widgets );
		if ( ! $editing ) {
			$css .= $rules;
		}
	}
	wp_add_inline_style( 'oxilay-front', str_replace( '<', '\\3c ', $css ) );

	// Apply the visitor's preference in the head. Private previews never use storage.
	$key  = $preview ? '' : 'oxilay:mode:' . md5( home_url( '/' ) );
	$mode = $preview['palette'] ?? '';
	wp_register_script( 'oxilay-palette', false, array(), OXILAY_VERSION, false );
	wp_enqueue_script( 'oxilay-palette' );
	wp_add_inline_script(
		'oxilay-palette',
		'(function(root,key,mode){if(key){root.dataset.oxilayModeKey=key;try{mode=localStorage.getItem(key)}catch(e){}}' .
		'if(mode==="dark"||mode==="light")root.dataset.oxilayMode=mode;})(document.documentElement,' .
		wp_json_encode( $key, JSON_HEX_TAG ) . ',' . wp_json_encode( $mode, JSON_HEX_TAG ) . ');'
	);
	oxilay_widget_assets( $widgets );
}
add_action(
	'wp_enqueue_scripts',
	static function () {
		if ( oxilay_preview_request() || ( is_singular( 'page' ) && oxilay_has_document( get_queried_object_id() ) ) || oxilay_body_template() || oxilay_match( 'header' ) || oxilay_match( 'footer' ) ) {
			oxilay_front_assets();
		}
	}
);
