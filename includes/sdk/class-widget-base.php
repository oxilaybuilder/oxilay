<?php
/**
 * Oxilay Widget Base.
 *
 * @package Oxilay
 */

namespace Oxilay\Builder;

defined( 'ABSPATH' ) || exit;

/**
 * Widget Base implementation for the builder SDK.
 */
abstract class Widget_Base {
	/**
	 * Cached definition.
	 *
	 * @var array|null
	 */
	private $schema;
	/**
	 * Control schema.
	 *
	 * @var array
	 */
	private $fields = array();
	/**
	 * Registered sections.
	 *
	 * @var array
	 */
	private $sections = array();
	/**
	 * Current section identifier.
	 *
	 * @var string|null
	 */
	private $section;
	/**
	 * Instance settings.
	 *
	 * @var array
	 */
	private $settings = array();
	/**
	 * Element identifier.
	 *
	 * @var string
	 */
	private $node_id;
	/**
	 * Preview post identifier.
	 *
	 * @var int
	 */
	private $context_id;

	/**
	 * Return the public widget identifier.
	 *
	 * @return string
	 */
	abstract public function get_name();
	/**
	 * Return the widget label shown in the editor.
	 *
	 * @return string
	 */
	abstract public function get_title();
	/**
	 * Return the widget library icon name.
	 *
	 * @return string
	 */
	public function get_icon() {
		return 'screenoptions';
	}
	/**
	 * List the independently styled widget parts.
	 *
	 * @return array
	 */
	public function get_style_parts() {
		return array();
	}
	/**
	 * List required script handles.
	 *
	 * @return array
	 */
	public function get_script_depends() {
		return array();
	}
	/**
	 * List required stylesheet handles.
	 *
	 * @return array
	 */
	public function get_style_depends() {
		return array();
	}
	/**
	 * Define the widget's sections and settings.
	 */
	abstract protected function register_controls();
	/**
	 * Output the widget using its sanitized display settings.
	 */
	abstract protected function render();

	/**
	 * Open a named section for subsequent controls.
	 *
	 * @param string $id Control or section identifier.
	 * @param array  $args Registration options.
	 * @throws \LogicException If widget sections or identifiers are inconsistent.
	 */
	final public function start_controls_section( $id, array $args = array() ) {
		if ( null !== $this->section || isset( $this->sections[ $id ] ) ) {
			throw new \LogicException( 'Close the previous section and use a unique section ID.' );
		}
		$this->sections[ $id ] = array(
			'label' => $args['label'] ?? $id,
			'tab'   => $args['tab'] ?? Controls_Manager::TAB_CONTENT,
		);
		$this->section         = $id;
	}
	/**
	 * Finish the active section after addon registration.
	 *
	 * @throws \LogicException If widget sections or identifiers are inconsistent.
	 */
	final public function end_controls_section() {
		if ( null === $this->section ) {
			throw new \LogicException( 'No open controls section.' );
		}
		do_action( 'oxilay/element/section_end', $this, $this->section ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		$this->section = null;
	}
	/**
	 * Add a field to the current group.
	 *
	 * @param string $id Control or section identifier.
	 * @param array  $args Registration options.
	 * @throws \LogicException If widget sections or identifiers are inconsistent.
	 */
	final public function add_control( $id, array $args ) {
		if ( null === $this->section || isset( $this->fields[ $id ] ) ) {
			throw new \LogicException( esc_html( "Control $id requires an open section and a unique ID." ) );
		}
		$field               = oxilay_field_definition( $id, $args );
		$field['section']    = $this->section;
		$this->fields[ $id ] = $field;
	}
	/**
	 * Register a control with per-device overrides.
	 *
	 * @param string $id Control or section identifier.
	 * @param array  $args Registration options.
	 */
	final public function add_responsive_control( $id, array $args ) {
		$args['responsive'] = true;
		$this->add_control( $id, $args );
		foreach ( array( 'tablet', 'mobile' ) as $device ) {
			$override            = $args;
			$override['device']  = $device;
			$override['default'] = $args[ $device . '_default' ] ?? '';
			$this->add_control( $id . '_' . $device, $override );
		}
	}
	/**
	 * Expand a shared group into widget fields.
	 *
	 * @param string $type Element or control type.
	 * @param array  $args Registration options.
	 * @throws \InvalidArgumentException If the requested control definition is invalid.
	 */
	final public function add_group_control( $type, array $args ) {
		$name     = $args['name'];
		$selector = $args['selector'] ?? '{{WRAPPER}}';
		$groups   = apply_filters( 'oxilay/controls/groups', oxilay_group_controls(), $this ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		if ( ! isset( $groups[ $type ] ) ) {
			throw new \InvalidArgumentException( esc_html( "Unknown group $type." ) );
		}
		if ( 'image-size' === $type ) {
			foreach ( oxilay_image_size_fields( $args ) as $key => $field ) {
				$this->add_control( $key, $field );
			}
			return;
		}
		foreach ( $groups[ $type ] as $property => $kind ) {
			if ( isset( $args['include'] ) && ! in_array( $property, $args['include'], true ) ) {
				continue;
			}
			if ( in_array( $property, $args['exclude'] ?? array(), true ) ) {
				continue;
			}
			$field = array(
				'type'       => $kind,
				'label'      => ucfirst( str_replace( '-', ' ', $property ) ),
				'group'      => $name,
				'groupType'  => $type,
				'groupLabel' => $args['label'] ?? ucwords( str_replace( '-', ' ', $type ) ),
				'property'   => $property,
				'condition'  => $args['condition'] ?? array(),
				'selectors'  => array( $selector => $property . ': ' . ( 'slider' === $kind ? '{{SIZE}}{{UNIT}}' : '{{VALUE}}' ) ),
			);
			if ( 'display' === $property && in_array( $type, array( 'flex-container', 'grid-container' ), true ) ) {
				$field['default'] = 'grid-container' === $type ? 'grid' : 'flex';
			}
			if ( '-webkit-text-stroke-width' === $property ) {
				$field['label'] = 'Stroke width';
			}
			if ( '-webkit-text-stroke-color' === $property ) {
				$field['label'] = 'Stroke color';
			}
			if ( 'dimensions' === $kind ) {
				$field['selectors'][ $selector ] = $property . ': {{TOP}}{{UNIT}} {{RIGHT}}{{UNIT}} {{BOTTOM}}{{UNIT}} {{LEFT}}{{UNIT}}';
			}
			if ( 'select' === $kind ) {
				$choices          = explode( '|', oxilay_css_properties()[ $property ] );
				$field['options'] = array_combine( $choices, $choices );
			}
			$method = ( $args['responsive'] ?? true ) ? 'add_responsive_control' : 'add_control';
			$this->$method( $name . '_' . str_replace( '-', '_', ltrim( $property, '-' ) ), $field );
		}
	}
	/**
	 * Build and cache the widget schema.
	 *
	 * @return array
	 * @throws \LogicException If widget sections or identifiers are inconsistent.
	 */
	final public function definition() {
		if ( null === $this->schema ) {
			$this->register_controls();
			do_action( 'oxilay/element/register_controls', $this ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
			if ( null !== $this->section ) {
				throw new \LogicException( esc_html( 'Unclosed controls section on ' . $this->get_name() ) );
			}
			$this->schema = array(
				'label'    => $this->get_title(),
				'icon'     => $this->get_icon(),
				'fields'   => $this->fields,
				'sections' => $this->sections,
				'parts'    => $this->get_style_parts(),
			);
		}
		return $this->schema;
	}
	/**
	 * Read one or all display settings for this instance.
	 *
	 * @param string $key Field or registry key.
	 * @return mixed
	 */
	final public function get_settings_for_display( $key = null ) {
		return null === $key ? $this->settings : ( $this->settings[ $key ] ?? null );
	}
	/**
	 * Return the current element identifier.
	 *
	 * @return string
	 */
	final public function get_id() {
		return $this->node_id;
	}
	/**
	 * Return the post identifier used for dynamic content.
	 *
	 * @return int
	 */
	final public function get_context_id() {
		return $this->context_id;
	}

	/**
	 * Render an isolated instance with extension hooks.
	 *
	 * @param array $block Element data.
	 * @param int   $context Dynamic post identifier.
	 * @return string
	 */
	final public function render_instance( array $block, $context ) {
		$instance             = clone $this;
		$instance->settings   = (array) $block['props'];
		$instance->node_id    = $block['id'];
		$instance->context_id = $context;
		ob_start();
		try {
			do_action( 'oxilay/widget/before_render', $instance ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
			$instance->render();
			do_action( 'oxilay/widget/after_render', $instance ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
			return apply_filters( 'oxilay/widget/html', ob_get_contents(), $instance ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores -- Public addon hook retained for compatibility.
		} finally {
			ob_end_clean();
		}
	}
}
