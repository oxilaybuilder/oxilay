<?php
/**
 * Oxilay Elements Manager.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Elements Manager implementation for the builder SDK.
 */
final class Elements_Manager extends Registry {
	/**
	 * Extract the registry key from a supported instance.
	 *
	 * @param object $item Candidate registry entry.
	 * @return string|null
	 */
	protected function key_for( $item ) {
		return $item instanceof Widget_Base ? $item->get_name() : null;
	}
}
