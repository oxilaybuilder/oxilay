<?php
/**
 * Oxilay Oxilay Callout Widget.
 *
 * @package Oxilay
 */

use Oxilay\Builder\Widget_Base;
use Oxilay\Builder\Controls_Manager as Controls;

defined( 'ABSPATH' ) || exit;

/**
 * Oxilay Callout Widget implementation for the builder SDK.
 */
final class Oxilay_Callout_Widget extends Widget_Base {
	/**
	 * Return the public widget identifier.
	 *
	 * @return string
	 */
	public function get_name() {
		return 'agency-callout';
	}
	/**
	 * Return the widget label shown in the editor.
	 *
	 * @return string
	 */
	public function get_title() {
		return 'Agency Callout';
	}
	/**
	 * Return the widget library icon name.
	 *
	 * @return string
	 */
	public function get_icon() {
		return 'megaphone';
	}
	/**
	 * List required script handles.
	 *
	 * @return array
	 */
	public function get_script_depends() {
		return array( 'oxilay-callout-view' );
	}
	/**
	 * List required stylesheet handles.
	 *
	 * @return array
	 */
	public function get_style_depends() {
		return array( 'oxilay-callout' );
	}
	/**
	 * List the independently styled widget parts.
	 *
	 * @return array
	 */
	public function get_style_parts() {
		return array( 'message' );
	}

	/**
	 * Define the widget's sections and settings.
	 */
	protected function register_controls() {
		$this->start_controls_section( 'message', array( 'label' => 'Message' ) );
		$this->add_control(
			'message',
			array(
				'type'    => Controls::TEXT,
				'label'   => 'Message text',
				'default' => 'Your project is ready.',
			)
		);
		$this->add_control(
			'tone',
			array(
				'type'  => 'agency-tone',
				'label' => 'Tone',
			)
		);
		$this->add_control(
			'dismissible',
			array(
				'type'  => Controls::SWITCHER,
				'label' => 'Allow dismissal',
			)
		);
		$this->add_control(
			'dismiss_text',
			array(
				'type'      => Controls::TEXT,
				'label'     => 'Dismiss label',
				'default'   => 'Dismiss',
				'condition' => array( 'dismissible' => true ),
			)
		);
		$this->end_controls_section();

		$this->start_controls_section(
			'appearance',
			array(
				'label' => 'Message appearance',
				'tab'   => Controls::TAB_STYLE,
			)
		);
		$this->add_responsive_control(
			'message_color',
			array(
				'type'      => Controls::COLOR,
				'label'     => 'Message color',
				'selectors' => array( '{{WRAPPER}} [data-part="message"]' => 'color: {{VALUE}};' ),
			)
		);
		$this->add_group_control(
			'border',
			array(
				'name'     => 'frame',
				'selector' => '{{WRAPPER}} .agency-callout',
			)
		);
		$this->end_controls_section();
	}

	/**
	 * Output the widget using its sanitized display settings.
	 */
	protected function render() {
		$settings = $this->get_settings_for_display();
		echo '<aside class="agency-callout" data-tone="' . esc_attr( $settings['tone'] ) . '">';
		echo '<span data-part="message">' . esc_html( $settings['message'] ) . '</span>';
		if ( $settings['dismissible'] ) {
			echo '<button type="button" data-dismiss>' . esc_html( $settings['dismiss_text'] ) . '</button>';
		}
		echo '</aside>';
	}
}
