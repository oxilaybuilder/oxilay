<?php
/**
 * Oxilay Controls Manager.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Controls Manager implementation for the builder SDK.
 */
final class Controls_Manager extends Registry {
	const TAB_CONTENT = 'Content', TAB_LAYOUT = 'Layout', TAB_STYLE = 'Style', TAB_ADVANCED = 'Advanced';
	const TEXT        = 'text', TEXTAREA = 'textarea', WYSIWYG = 'rich', URL = 'url', MEDIA = 'image', NUMBER = 'number';
	const CSS_VALUE   = 'css-value';
	const SELECT      = 'select', CHOOSE = 'choose', SWITCHER = 'switcher', COLOR = 'color', SLIDER = 'slider';
	const DIMENSIONS  = 'dimensions', REPEATER = 'items', GALLERY = 'gallery', SELECT2 = 'multiselect', ICONS = 'icon';
	/**
	 * Extract the registry key from a supported instance.
	 *
	 * @param object $item Candidate registry entry.
	 * @return string|null
	 */
	protected function key_for( $item ) {
		return $item instanceof Control_Base ? $item->get_type() : null;
	}
}
