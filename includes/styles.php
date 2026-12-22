<?php
/**
 * Collect scoped public styles before WordPress prints the head.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Compile component and user declarations in cascade order.
 *
 * @param array      $b Validated block.
 * @param int        $owner Document ID.
 * @param array|null $design Site settings.
 * @return array
 */
function oxilay_element_styles( $b, $owner, $design ) {
	$type   = $b['type'];
	$key    = absint( $owner ) . '-' . $b['id'];
	$widget = oxilay_elements_manager()->get( $type );
	if ( ! $widget ) {
		return array( '', '' );
	}
	$selector = '.oxilay-document .oxilay-element[data-oxilay-key="' . $key . '"]';
	$css      = oxilay_widget_control_css( $widget->definition()['fields'], (array) $b['props'], $selector );
	if ( 'gallery' === $type ) {
		$props   = (array) $b['props'];
		$columns = absint( $props['columns'] );
		$css    .= $selector . '{gap:' . absint( $props['gap'] ) . 'px;' . ( $columns ? 'grid-template-columns:repeat(' . $columns . ',minmax(0,1fr));' : '' ) . '}';
	}
	if ( in_array( $type, array( 'gallery', 'carousel' ), true ) ) {
		$ratio = ( (array) $b['props'] )['ratio'] ?? 'Original';
		if ( 'Original' !== $ratio ) {
			$css .= $selector . ' [data-slide] img{width:100%;aspect-ratio:' . str_replace( ':', '/', $ratio ) . ';object-fit:cover}';
		}
	}
	$style = oxilay_resolve_presets( $b['style'], $design );
	if ( 'container' === $type ) {
		$style = oxilay_container_widths( $style );
	}
	$user_css = oxilay_block_css( $style, $selector . ( 'tabs' === $type ? '[data-widget="tabs"]' : '' ), $type );
	return array( $css, $user_css );
}

/**
 * Scope template appearance to its wrapper.
 *
 * @param int   $id Template ID.
 * @param array $settings Template settings.
 * @return string
 */
function oxilay_template_styles( $id, $settings ) {
	$settings = oxilay_clean_page_styles( $settings );
	if ( is_wp_error( $settings ) ) {
		return '';
	}
	$scope  = '.oxilay-document[data-document="' . absint( $id ) . '"]';
	$styles = array();
	foreach ( $settings['appearance'] ?? array() as $device => $values ) {
		$styles[ $device ]['root']['normal'] = $values;
	}
	if ( oxilay_valid_css( $settings['background'] ?? '', 'color' ) ) {
		$styles['desktop']['root']['normal']['background-color'] = $settings['background'];
	}
	if ( ! empty( $settings['backgroundImage'] ) ) {
		$styles['desktop']['root']['normal']['background-image'] = 'media:' . absint( $settings['backgroundImage'] );
	}
	if ( 'full' === ( $settings['layout'] ?? '' ) ) {
		$styles['desktop']['root']['normal']['max-width'] = 'none';
	}
	return oxilay_block_css( $styles, $scope ) . oxilay_spacing_css( $settings['spacing'] ?? array(), $scope );
}

/**
 * Compile page settings without emitting markup.
 *
 * @param array $settings Page settings.
 * @return string
 */
function oxilay_page_css( $settings ) {
	$settings = oxilay_clean_page_styles( $settings );
	if ( is_wp_error( $settings ) ) {
		return '';
	}
	$css = '';
	if ( ! empty( $settings['hideTitle'] ) ) {
		$css .= 'body.page .entry-header .entry-title,body.page main > .page-header .entry-title{display:none}';
	}
	$color = $settings['background'] ?? '';
	if ( oxilay_valid_css( $color, 'color' ) ) {
		$css .= 'body.page{background-color:' . $color . '}';
	}
	if ( ! empty( $settings['backgroundImage'] ) ) {
		$css .= 'body.page{background-image:' . oxilay_background_css( 'media:' . absint( $settings['backgroundImage'] ) ) . ';background-size:cover;background-position:center}';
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
		$css     .= oxilay_block_css( $page_rules, $selector );
	}
	if ( ! empty( $settings['spacing'] ) ) {
		$css .= oxilay_spacing_css( $settings['spacing'], 'body.page' );
	}
	return $css;
}

/**
 * Resolve the same slots as the active theme, full width and canvas views.
 *
 * @return array
 */
function oxilay_front_documents() {
	$preview = oxilay_preview_request();
	if ( ! empty( $preview['location'] ) && 'canvas' === $preview['settings']['layout'] ) {
		return array( $preview['id'] );
	}
	$body = oxilay_body_template();
	if ( $body && empty( $preview['location'] ) && 'canvas' === oxilay_page_settings( $body )['layout'] ) {
		return array( $body );
	}
	$page = get_queried_object_id();
	if ( ! $body && is_page() && ( ( $preview['id'] ?? 0 ) === $page || ( oxilay_has_document( $page ) && ! post_password_required( $page ) ) ) ) {
		$body = $page;
	}
	if ( 'canvas' === ( oxilay_front_page_settings()['layout'] ?? '' ) ) {
		return array_filter( array( $body ) );
	}
	return array_unique( array_filter( array( oxilay_match( 'header' ), $body, oxilay_match( 'footer' ) ) ) );
}

/**
 * Walk containers and tab panels before printing styles. Editable blocks
 * carry their own style data so removing a value leaves no stale rule.
 *
 * @param array $blocks Sanitized blocks.
 * @param int   $id Document ID.
 * @param array $design Site settings.
 * @param array $widgets Used widget types.
 * @return string
 */
function oxilay_collect_styles( $blocks, $id, $design, &$widgets ) {
	$css = '';
	foreach ( $blocks as $block ) {
		$type   = $block['type'];
		$widget = oxilay_elements_manager()->get( $type );
		if ( ! $widget ) {
			continue;
		}
		$widgets[ $type ] = $widget;
		if ( 'carousel' === $type ) {
			wp_enqueue_script( 'oxilay-swiper' );
		}
		$css .= implode( '', oxilay_element_styles( $block, $id, $design ) );
		if ( ! empty( $block['children'] ) ) {
			$css .= oxilay_collect_styles( $block['children'], $id, $design, $widgets );
		}
	}
	return $css;
}
