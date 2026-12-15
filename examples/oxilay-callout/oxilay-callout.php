<?php
/**
 * Plugin Name: Oxilay Callout
 * Description: Example widget and reusable tone control for Oxilay.
 * Version: 1.0.0
 * License: GPL-2.0-or-later
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'oxilay/register_assets',
	static function () {
		wp_register_script( 'oxilay-callout-control', plugins_url( 'control.js', __FILE__ ), array( 'oxilay-sdk' ), '1.0.0', true );
		wp_register_script( 'oxilay-callout-view', plugins_url( 'view.js', __FILE__ ), array( 'oxilay-sdk' ), '1.0.0', true );
		wp_register_style( 'oxilay-callout', plugins_url( 'callout.css', __FILE__ ), array(), '1.0.0' );
	}
);

add_action(
	'oxilay/controls/register',
	static function () {
		oxilay_register_control(
			'agency-tone',
			array(
				'default'  => 'info',
				'sanitize' => static function ( $value ) {
					return in_array( $value, array( 'info', 'success', 'warning' ), true ) ? $value : 'info';
				},
				'enqueue'  => static function () {
					wp_enqueue_script( 'oxilay-callout-control' );
				},
			)
		);
	}
);

add_action(
	'oxilay/elements/register',
	static function ( $elements ) {
		require_once __DIR__ . '/class-callout.php';
		$elements->register( new Oxilay_Callout_Widget() );
	}
);
