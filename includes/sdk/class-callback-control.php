<?php
/**
 * Oxilay Callback Control.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Callback Control implementation for the builder SDK.
 */
final class Callback_Control extends Control_Base {
	/**
	 * Control name.
	 *
	 * @var string
	 */
	private $type;
	/**
	 * Registration options.
	 *
	 * @var array
	 */
	private $args;
	/**
	 * Initialize the callback adapter.
	 *
	 * @param string $type Element or control type.
	 * @param array  $args Registration options.
	 */
	public function __construct( $type, array $args ) {
		$this->type = $type;
		$this->args = $args;
	}
	/**
	 * Return the public control type.
	 *
	 * @return string
	 */
	public function get_type() {
		return $this->type;
	}
	/**
	 * Return the initial field value.
	 *
	 * @return mixed
	 */
	public function get_default_value() {
		return $this->args['default'] ?? '';
	}
	/**
	 * Validate the submitted value against the field definition.
	 *
	 * @param mixed $value Submitted value.
	 * @param array $field Control schema.
	 * @return mixed
	 */
	public function sanitize_value( $value, array $field ) {
		return call_user_func( $this->args['sanitize'], $value, $field );
	}
	/**
	 * Load the control assets for the editor.
	 */
	public function enqueue() {
		if ( isset( $this->args['enqueue'] ) ) {
			call_user_func( $this->args['enqueue'] );
		}
	}
}
