<?php
/**
 * Integration checks for Addon Sdk.
 *
 * @package Oxilay
 */

// Run in a separate PHP process against a WordPress test installation.
if ( 'cli' !== PHP_SAPI || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );

/**
 * Assert an integration test expectation.
 *
 * @param bool   $condition Test result.
 * @param string $message Failure message.
 * @throws RuntimeException On a failed test assertion.
 */
function oxilay_expect( $condition, $message ) {
	if ( ! $condition ) {
		throw new RuntimeException( esc_html( $message ) );
	}
}
use Oxilay\Builder\Control_Base;
use Oxilay\Builder\Repeater;

$control = new class() extends Control_Base {
	/**
	 * Return the public control type.
	 *
	 * @return string
	 */
	public function get_type() {
		return 'test-emphasis';
	}
	/**
	 * Return the initial field value.
	 *
	 * @return mixed
	 */
	public function get_default_value() {
		return 'quiet';
	}
	/**
	 * Validate the submitted value against the field definition.
	 *
	 * @param mixed $value Submitted value.
	 * @param array $field Control schema.
	 * @return mixed
	 */
	public function sanitize_value( $value, array $field ) {
		return 'loud' === $value ? 'loud' : ( $field['default'] ?? 'quiet' );
	}
};
oxilay_expect( oxilay_register_control( $control ) === true, 'Register class-based control' );
oxilay_expect( is_wp_error( oxilay_register_control( $control ) ), 'Reject duplicate control' );
add_action(
	'oxilay/element/section_end',
	static function ( $widget, $section ) {
		if ( 'test-message' === $widget->get_name() && 'content' === $section ) {
			$widget->add_control( 'second', array( 'type' => 'test-emphasis' ) );
		}
	},
	10,
	2
);
$result = oxilay_register_element(
	'test-message',
	array(
		'controls' => static function ( $widget ) {
			$widget->start_controls_section( 'content' );
			$list = new Repeater();
			$list->add_control( 'title', array( 'type' => 'text' ) );
			$list->add_control( 'emphasis', array( 'type' => 'test-emphasis' ) );
			$widget->add_control(
				'items',
				array(
					'type'   => 'items',
					'fields' => $list->get_controls(),
				)
			);
			$widget->add_control( 'tone', array( 'type' => 'test-emphasis' ) );
			$widget->add_responsive_control(
				'spacing',
				array(
					'type'      => 'dimensions',
					'selectors' => array( '{{WRAPPER}}' => 'padding: {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}}' ),
				)
			);
			$widget->add_group_control( 'typography', array( 'name' => 'type' ) );
			$widget->add_group_control(
				'background',
				array(
					'name'    => 'fill',
					'exclude' => array( 'background-position' ),
				)
			);
			$widget->add_group_control(
				'box-shadow',
				array(
					'name'       => 'shadow',
					'responsive' => false,
				)
			);
			$widget->add_group_control(
				'spacing',
				array(
					'name'    => 'frame',
					'include' => array( 'padding' ),
				)
			);
			$widget->add_control(
				'color',
				array(
					'type'      => 'color',
					'condition' => array( 'tone!' => 'quiet' ),
					'selectors' => array( '{{WRAPPER}}' => 'color: {{VALUE}}' ),
				)
			);
			$widget->end_controls_section();
		},
		'render'   => static function ( $p ) {
			return esc_html( $p['items'][0]['title'] );
		},
	)
);
oxilay_expect( true === $result, 'Register functional widget' );
oxilay_expect( is_wp_error( oxilay_register_element( oxilay_elements_manager()->get( 'test-message' ) ) ), 'Reject duplicate element' );
$fields = oxilay_elements_manager()->get( 'test-message' )->definition()['fields'];
oxilay_expect( 'fill' === $fields['fill_background_image']['group'] && isset( $fields['fill_background_size_mobile'] ), 'Group metadata' );
oxilay_expect( ! isset( $fields['fill_background_position'] ) && ! isset( $fields['shadow_box_shadow_tablet'] ) && ! isset( $fields['frame_margin'] ), 'Group filters' );
$raw = array(
	'id'    => 'example',
	'type'  => 'test-message',
	'props' => array(
		'items'                 => array(
			array(
				'title'    => 'Hello',
				'emphasis' => 'invalid',
			),
		),
		'tone'                  => 'loud',
		'color'                 => '#224466',
		'spacing_mobile'        => array(
			'top'    => 1,
			'bottom' => 3,
			'left'   => 4,
			'right'  => 2,
			'unit'   => 'px',
		),
		'type_font_size'        => array(
			'size' => 18,
			'unit' => 'px',
		),
		'type_font_family'      => 'var(--oxilay-font-g0123456789abcdef,Open Sans)',
		'fill_background_image' => 'linear-gradient(30deg,#123456,#abcdef)',
		'shadow_box_shadow'     => '0px 2px 8px #0003',
		'frame_padding'         => array(
			'top'    => 9,
			'right'  => 8,
			'bottom' => 7,
			'left'   => 6,
			'unit'   => 'px',
		),
	),
);
$doc = oxilay_sanitize_document(
	array(
		'version' => 2,
		'blocks'  => array( $raw ),
	)
);
oxilay_expect( ! is_wp_error( $doc ), 'Sanitize registered element' );
$node = $doc['blocks'][0];
$p    = (array) $node['props'];
oxilay_expect( 'quiet' === $p['second'] && 'quiet' === $p['items'][0]['emphasis'], 'Injection, reusable sanitizer and repeater' );
add_filter(
	'oxilay/widget/html',
	static function ( $html, $widget ) {
		return 'test-message' === $widget->get_name() ? $html . ' filtered' : $html;
	},
	10,
	2
);
$html = oxilay_render_block( $node, 8, 0 );
oxilay_expect( false === strpos( $html, '<style' ) && false === strpos( $html, 'data-oxilay-user-css' ), 'No private style data on public nodes' );
$html .= implode( '', oxilay_element_styles( $node, 8, null ) );
foreach ( array(
	'Hello filtered',
	'@media(max-width:767px)',
	'padding:1px 2px 3px 4px',
	'font-size:18px',
	'color:#224466',
	'font-family:var(--oxilay-font-g0123456789abcdef,Open Sans)',
	'linear-gradient(30deg,#123456,#abcdef)',
	'box-shadow:0px 2px 8px #0003',
	'padding:9px 8px 7px 6px',
) as $expected ) {
	oxilay_expect( strpos( $html, $expected ) !== false, 'Render ' . $expected );
}
$raw['props']['tone'] = 'quiet';
$doc                  = oxilay_sanitize_document(
	array(
		'version' => 2,
		'blocks'  => array( $raw ),
	)
);
oxilay_expect( strpos( implode( '', oxilay_element_styles( $doc['blocks'][0], 8, null ) ), 'color:#224466' ) === false, 'Condition suppresses CSS' );
$raw['type'] = 'test-inactive';
$doc         = oxilay_sanitize_document(
	array(
		'version' => 2,
		'blocks'  => array( $raw ),
	)
);
oxilay_expect( (array) $doc['blocks'][0]['props'] === $raw['props'], 'Preserve inactive widget settings' );
oxilay_expect( oxilay_render_block( $doc['blocks'][0], 8, 0 ) === '', 'Skip inactive widget on public page' );
echo "Addon registration, collision handling, injection, validation, CSS, rendering and inactive widget checks passed.\n";
