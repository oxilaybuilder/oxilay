<?php
/**
 * Oxilay Registry.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Registry implementation for the builder SDK.
 */
abstract class Registry {
	/**
	 * Registered instances.
	 *
	 * @var array
	 */
	private $items = array();
	/**
	 * Extract the registry key from a supported instance.
	 *
	 * @param object $item Candidate registry entry.
	 * @return string|null
	 */
	abstract protected function key_for( $item );

	/**
	 * Store a uniquely named entry in the registry.
	 *
	 * @param object $item Candidate registry entry.
	 * @return bool|WP_Error
	 */
	final public function register( $item ) {
		$key = $this->key_for( $item );
		if ( ! is_string( $key ) || ! preg_match( '/^[a-z][a-z0-9_-]*$/D', $key ) || in_array( $key, array( 'constructor', 'prototype' ), true ) ) {
			return new \WP_Error( 'oxilay_registration', 'Use a valid, lowercase, namespaced registration ID.' );
		}
		if ( isset( $this->items[ $key ] ) ) {
			return new \WP_Error( 'oxilay_duplicate', "Already registered: $key" );
		}
		$this->items[ $key ] = $item;
		return true;
	}
	/**
	 * Find a registered entry by name.
	 *
	 * @param string $key Field or registry key.
	 * @return object|null
	 */
	final public function get( $key ) {
		return $this->items[ $key ] ?? null;
	}
	/**
	 * Return the registered instances indexed by name.
	 *
	 * @return array
	 */
	final public function all() {
		return $this->items;
	}
}
