<?php
/**
 * Oxilay Control Base.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Control Base implementation for the builder SDK.
 */
abstract class Control_Base {
	/**
	 * Return the public control type.
	 *
	 * @return string
	 */
	abstract public function get_type();
	/**
	 * Return the initial field value.
	 *
	 * @return mixed
	 */
	public function get_default_value() {
		return '';
	}
	/**
	 * Validate the submitted value against the field definition.
	 *
	 * @param mixed $value Submitted value.
	 * @param array $field Control schema.
	 * @return mixed
	 */
	abstract public function sanitize_value( $value, array $field );
	/**
	 * Load the control assets for the editor.
	 */
	public function enqueue() {}
}
