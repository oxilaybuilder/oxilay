<?php
/**
 * Oxilay Repeater.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Repeater implementation for the builder SDK.
 */
class Repeater {
	/**
	 * Control schema.
	 *
	 * @var array
	 */
	private $fields = array();
	/**
	 * Add a field to the current group.
	 *
	 * @param string $id Control or section identifier.
	 * @param array  $args Registration options.
	 */
	public function add_control( $id, array $args ) {
		$this->fields[ $id ] = oxilay_field_definition( $id, $args );
	}
	/**
	 * Return the repeater field schema.
	 *
	 * @return array
	 */
	public function get_controls() {
		return $this->fields;
	}
}
