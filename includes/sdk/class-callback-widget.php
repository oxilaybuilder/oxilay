<?php
/**
 * Oxilay Callback Widget.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Callback Widget implementation for the builder SDK.
 */
final class Callback_Widget extends Widget_Base {
	/**
	 * Widget identifier.
	 *
	 * @var string
	 */
	private $name;
	/**
	 * Registration options.
	 *
	 * @var array
	 */
	private $args;
	/**
	 * Initialize the callback adapter.
	 *
	 * @param string $name Registration name.
	 * @param array  $args Registration options.
	 */
	public function __construct( $name, array $args ) {
		$this->name = $name;
		$this->args = $args;
	}
	/**
	 * Return the public widget identifier.
	 *
	 * @return string
	 */
	public function get_name() {
		return $this->name;
	}
	/**
	 * Return the widget label shown in the editor.
	 *
	 * @return string
	 */
	public function get_title() {
		return $this->args['label'] ?? $this->name;
	}
	/**
	 * Return the widget library icon name.
	 *
	 * @return string
	 */
	public function get_icon() {
		return $this->args['icon'] ?? parent::get_icon();
	}
	/**
	 * List the independently styled widget parts.
	 *
	 * @return array
	 */
	public function get_style_parts() {
		return $this->args['parts'] ?? array();
	}
	/**
	 * List required script handles.
	 *
	 * @return array
	 */
	public function get_script_depends() {
		return $this->args['scripts'] ?? array();
	}
	/**
	 * List required stylesheet handles.
	 *
	 * @return array
	 */
	public function get_style_depends() {
		return $this->args['styles'] ?? array();
	}
	/**
	 * Define the widget's sections and settings.
	 */
	protected function register_controls() {
		if ( isset( $this->args['controls'] ) ) {
			call_user_func( $this->args['controls'], $this );
			return;
		}
		$this->start_controls_section( 'content', array( 'label' => 'Content' ) );
		foreach ( $this->args['fields'] ?? array() as $key => $field ) {
			$this->add_control( $key, $field );
		}
		$this->end_controls_section();
	}
	/**
	 * Output the widget using its sanitized display settings.
	 */
	protected function render() {
		echo call_user_func( $this->args['render'], $this->get_settings_for_display(), $this ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Registered PHP render callbacks escape their own HTML, including SVG and embeds.
	}
}
