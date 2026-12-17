<?php
/**
 * Oxilay Sdk.
 *
 * @package Oxilay
 */

use Oxilay\Builder\Callback_Control;
use Oxilay\Builder\Callback_Widget;
use Oxilay\Builder\Controls_Manager;
use Oxilay\Builder\Elements_Manager;

defined( 'ABSPATH' ) || exit;
require_once __DIR__ . '/sdk/registry.php';
require_once __DIR__ . '/sdk/widget.php';
require_once __DIR__ . '/sdk/controls.php';

/**
 * Return the shared registry of control types.
 *
 * @return Controls_Manager
 */
function oxilay_controls_manager() {
	static $manager;
	if ( ! $manager ) {
		$manager = new Controls_Manager();
		foreach ( oxilay_builtin_controls() as $type => $args ) {
			$manager->register( new Callback_Control( $type, $args ) );
		}
	}
	return $manager;
}
/**
 * Return the shared registry of widget definitions.
 *
 * @return Elements_Manager
 */
function oxilay_elements_manager() {
	static $manager;
	if ( ! $manager ) {
		$manager = new Elements_Manager();
		foreach ( oxilay_builtin_widgets() as $type => $definition ) {
			$definition['render'] = static function ( $settings, $widget ) use ( $type ) {
				return oxilay_widget_html( $type, $settings, $widget->get_context_id(), $settings['_oxilay_panels'] ?? array() );
			};
			$manager->register( new Callback_Widget( $type, $definition ) );
		}
	}
	return $manager;
}

/**
 * Register a control instance or callbacks by type.
 *
 * @param string|Control_Base $control Control name or instance.
 * @param array               $args Registration options.
 * @return bool|WP_Error
 */
function oxilay_register_control( $control, array $args = array() ) {
	if ( is_string( $control ) ) {
		if ( ! is_callable( $args['sanitize'] ?? null ) ) {
			return new WP_Error( 'oxilay_control', 'Provide a sanitize callback.' );
		}
		$control = new Callback_Control( $control, $args );
	}
	return oxilay_controls_manager()->register( $control );
}
/**
 * Register a widget instance or callbacks by name.
 *
 * @param string|Widget_Base $widget Widget name or instance.
 * @param array              $args Registration options.
 * @return bool|WP_Error
 */
function oxilay_register_element( $widget, array $args = array() ) {
	if ( is_string( $widget ) ) {
		if ( ! is_callable( $args['render'] ?? null ) ) {
			return new WP_Error( 'oxilay_element', 'Provide a render callback.' );
		}
		$widget = new Callback_Widget( $widget, $args );
	}
	return oxilay_elements_manager()->register( $widget );
}

/**
 * Resolve the schema for one registered control.
 *
 * @param string $id Control or section identifier.
 * @param array  $args Registration options.
 * @return array
 * @throws InvalidArgumentException If the requested control definition is invalid.
 */
function oxilay_field_definition( $id, array $args ) {
	if ( ! preg_match( '/^[a-zA-Z][a-zA-Z0-9_-]*$/D', $id ) || in_array( $id, array( 'constructor', 'prototype' ), true ) ) {
		throw new InvalidArgumentException( esc_html( "Invalid control ID: $id" ) );
	}
	$type    = $args['type'] ?? $args['kind'] ?? 'text';
	$control = oxilay_controls_manager()->get( $type );
	if ( ! $control ) {
		throw new InvalidArgumentException( esc_html( "Unregistered control type: $type" ) );
	}
	if ( isset( $args['fields'] ) ) {
		$args['options'] = array();
		foreach ( $args['fields'] as $key => $field ) {
			$args['options'][ $key ] = oxilay_field_definition( $key, $field );
		}
		unset( $args['fields'] );
	}
	return array_merge(
		$args,
		array(
			'kind'    => $type,
			'default' => $args['default'] ?? $control->get_default_value(),
			'options' => $args['options'] ?? array(),
		)
	);
}

/**
 * Export registered widget schemas to the inspector.
 *
 * @return array
 */
function oxilay_catalog() {
	return array_map(
		static function ( $widget ) {
			return $widget->definition();
		},
		oxilay_elements_manager()->all()
	);
}

add_action(
	'init',
	static function () {
		wp_register_script( 'oxilay-sdk', oxilay_asset_url( 'assets/js/sdk.js' ), array( 'wp-hooks' ), OXILAY_VERSION, true );
		do_action( 'oxilay/controls/register', oxilay_controls_manager() ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		do_action( 'oxilay/elements/register', oxilay_elements_manager() ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		do_action( 'oxilay/register_assets' ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		do_action( 'oxilay/init' ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
	},
	5
);

// A preview can receive a previously unused widget through drag-and-drop.
/**
 * Enqueue dependencies for the widgets in the current request.
 */
function oxilay_widget_assets() {
	$manager = oxilay_elements_manager();
	if ( oxilay_preview_request() ) {
		$widgets = $manager->all();
	} else {
		$ids     = array_filter( array( is_singular( 'page' ) ? get_queried_object_id() : 0, oxilay_body_template(), oxilay_match( 'header' ), oxilay_match( 'footer' ) ) );
		$widgets = array();
		$collect = static function ( $blocks ) use ( &$collect, &$widgets, $manager ) {
			foreach ( $blocks as $b ) {
				$type = $b['type'] ?? '';
				if ( is_string( $type ) && $manager->get( $type ) ) {
					$widgets[ $type ] = $manager->get( $type );
				}
				if ( ! empty( $b['children'] ) && is_array( $b['children'] ) ) {
					$collect( $b['children'] );
				}
			}
		};
		foreach ( array_unique( $ids ) as $id ) {
			$doc = oxilay_meta( $id, OXILAY_META_KEY );
			if ( is_array( $doc ) ) {
				$collect( $doc['blocks'] ?? array() );
			}
		}
	}
	foreach ( $widgets as $widget ) {
		foreach ( $widget->get_script_depends() as $handle ) {
			wp_enqueue_script( $handle );
		}
		foreach ( $widget->get_style_depends() as $handle ) {
			wp_enqueue_style( $handle );
		}
	}
	do_action( 'oxilay/frontend/enqueue' ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
}
