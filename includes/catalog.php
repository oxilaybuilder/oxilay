<?php
/**
 * Oxilay Catalog.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

// Image Size is a content group. Keep the original resolution key for older Image widgets.
/**
 * Build schema fields for an attachment size control group.
 *
 * @param array $args Registration options.
 * @return array
 * @throws InvalidArgumentException If the requested control definition is invalid.
 */
function oxilay_image_size_fields( $args = array() ) {
	$name   = $args['name'] ?? '';
	$prefix = $name ? $name . '_' : '';
	$sizes  = array_unique( array_merge( array( 'thumbnail', 'medium', 'medium_large', 'large' ), get_intermediate_image_sizes(), array( 'full', 'custom' ) ) );
	if ( isset( $args['include'] ) ) {
		$sizes = array_intersect( $sizes, $args['include'] );
	}
	$sizes = array_diff( $sizes, $args['exclude'] ?? array() );
	if ( ! $sizes ) {
		throw new InvalidArgumentException( 'Image Size requires at least one resolution.' );
	}
	$options = array();
	foreach ( $sizes as $key ) {
		$options[ $key ] = ucwords( str_replace( array( '_', '-' ), ' ', $key ) );
	}
	$default = $args['default'] ?? 'large';
	$group   = array(
		'group'      => $name ? $name : 'image-size',
		'groupType'  => 'image-size',
		'groupLabel' => $args['label'] ?? 'Image Size',
		'condition'  => $args['condition'] ?? array(),
	);
	$fields  = array();
	foreach ( oxilay_group_controls()['image-size'] as $key => $kind ) {
		$field = $group + array(
			'kind'  => $kind,
			'label' => ucfirst( $key ),
		);
		if ( 'resolution' === $key ) {
			$field += array(
				'options' => $options,
				'default' => isset( $options[ $default ] ) ? $default : array_key_first( $options ),
			);
		} else {
			$field['condition'][ $prefix . 'resolution' ] = 'custom';
			$field['label']                               = 'Image ' . $key . ' (px)';
			$field                                       += array(
				'min'     => 1,
				'max'     => 8192,
				'default' => '',
			);
		}
		$fields[ $prefix . $key ] = $field;
	}
	return $fields;
}

/**
 * Resolve the chosen attachment size or custom bounds.
 *
 * @param array  $props Sanitized widget properties.
 * @param string $name Registration name.
 * @return string|array
 */
function oxilay_image_size( $props, $name = '' ) {
	$prefix = $name ? $name . '_' : '';
	$size   = $props[ $prefix . 'resolution' ] ?? 'large';
	if ( 'custom' !== $size ) {
		return $size;
	}
	$width  = min( 8192, absint( $props[ $prefix . 'width' ] ?? 0 ) );
	$height = min( 8192, absint( $props[ $prefix . 'height' ] ?? 0 ) );
	return $width || $height ? array( $width, $height ) : 'full';
}

// Entries describe the inspector, default content, repeater fields and style targets.
/**
 * Describe the built-in widgets and their editable parts.
 *
 * @return array
 */
function oxilay_builtin_widgets() {
	static $catalog;
	if ( isset( $catalog ) ) {
		return $catalog;
	}
	$field   = static function ( $kind, $initial = '', $options = array() ) {
		if ( 'select' === $kind ) {
			$options = array_combine( $options, $options );
		}
		return array(
			'kind'    => $kind,
			'default' => $initial,
			'options' => $options,
		);
	};
	$title   = $field( 'text', 'Title' );
	$text    = $field( 'textarea', 'Add your description here.' );
	$url     = $field( 'url', '#' );
	$icon    = $field( 'icon', 'fa:solid:star' );
	$image   = $field( 'image', 0 );
	$item    = array(
		'title' => $title,
		'body'  => $text,
	);
	$list    = static function ( $fields ) use ( $field ) {
		$defaults = array_map(
			static function ( $f ) {
				return $f['default'];
			},
			$fields
		);
		return $field( 'items', array( $defaults ), $fields );
	};
	$catalog = array();
	$add     = static function ( $type, $label, $fields = array(), $parts = array() ) use ( &$catalog ) {
		$catalog[ $type ] = array(
			'label'  => $label,
			'fields' => $fields,
			'parts'  => $parts,
		);
	};
	$add( 'container', 'Flexbox Container' );
	$add(
		'heading',
		'Heading',
		array(
			'text'  => $title,
			'level' => $field( 'select', 'h2', array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ) ),
		),
		array( 'title' )
	);
	$add( 'text', 'Text Editor', array( 'text' => $field( 'rich', '<p>Add your text here.</p>' ) ), array( 'body' ) );
	$add(
		'image',
		'Image',
		array(
			'image'   => $image,
			'caption' => $field( 'text' ),
			'url'     => $field( 'url' ),
		),
		array( 'image', 'caption' )
	);
	$add(
		'button',
		'Button',
		array(
			'text' => $field( 'text', 'Learn more' ),
			'url'  => $url,
			'icon' => $field( 'icon' ),
		),
		array( 'button', 'icon' )
	);
	$add(
		'icon',
		'Icon',
		array(
			'icon'  => $icon,
			'label' => $field( 'text', 'Star' ),
		),
		array( 'icon' )
	);
	$add(
		'icon-list',
		'Icon List',
		array(
			'items' => $list(
				array(
					'title' => $title,
					'icon'  => $icon,
					'url'   => $url,
				)
			),
		),
		array( 'title', 'icon' )
	);
	$add( 'icon-box', 'Icon Box', array( 'icon' => $icon ) + $item, array( 'icon', 'title', 'body' ) );
	$add( 'image-box', 'Image Box', array( 'image' => $image ) + $item, array( 'image', 'title', 'body' ) );
	$add( 'divider', 'Divider', array( 'label' => $field( 'text' ) ), array( 'line' ) );
	$add( 'spacer', 'Spacer', array( 'height' => $field( 'number', 32 ) + array( 'min' => 0 ) ) );
	$add(
		'video',
		'Video',
		array(
			'url'    => $field( 'url' ),
			'poster' => $image,
		),
		array( 'video' )
	);
	foreach ( array(
		'gallery'  => 'Gallery',
		'carousel' => 'Image Carousel',
	) as $type => $label ) {
		$add(
			$type,
			$label,
			array(
				'items' => $list(
					array(
						'image'   => $image,
						'caption' => $field( 'text' ),
					)
				),
			),
			array( 'image', 'caption' )
		);
	}
	foreach ( array(
		'tabs'      => 'Tabs',
		'accordion' => 'Accordion',
	) as $type => $label ) {
		$add( $type, $label, array( 'items' => $list( $item ) ), array( 'title', 'body' ) );
	}
	$add(
		'testimonial',
		'Testimonial',
		array(
			'body'  => $text,
			'name'  => $field( 'text', 'Client name' ),
			'role'  => $field( 'text' ),
			'image' => $image,
		),
		array( 'body', 'name', 'role', 'image' )
	);
	$add(
		'social',
		'Social Icons',
		array(
			'items' => $list(
				array(
					'title' => $title,
					'icon'  => $icon,
					'url'   => $url,
				)
			),
		),
		array( 'icon' )
	);
	$add( 'site-logo', 'Site Logo', array(), array( 'image' ) );
	$mode_icons = static function ( $condition, $include_default = false ) use ( $field ) {
		$icons = array();
		foreach ( array(
			'light'   => 'sun',
			'dark'    => 'moon',
			'default' => 'circle-half-stroke',
		) as $key => $name ) {
			if ( 'default' === $key ) {
				if ( ! $include_default ) {
					continue;
				}
				$condition['showDefault'] = true;
			}
			$icons[ $key . 'Icon' ] = $field( 'icon', 'fa:solid:' . $name ) + array(
				'label'          => 'default' === $key ? 'Site default icon' : ucfirst( $key ) . ' icon',
				'condition'      => $condition,
				'group'          => 'mode-icons',
				'resetToDefault' => true,
				'groupLabel'     => 'Mode icons',
			);
		}
		return $icons;
	};
	$add(
		'mode-toggle',
		'Light/Dark Button',
		array(
			'appearance'    => $field( 'select', 'Icon switch', array( 'Icon switch', 'Plain switch', 'Single icon' ) ),
			'showLabel'     => $field( 'switcher', true ) + array( 'label' => 'Show label' ),
			'label'         => $field( 'text', 'Dark mode' ) + array( 'label' => 'Label' ),
			'labelPosition' => $field( 'select', 'After', array( 'Before', 'After' ) ) + array(
				'label'     => 'Label position',
				'condition' => array( 'showLabel' => true ),
			),
		) + $mode_icons( array( 'appearance!' => 'Plain switch' ) ),
		array( 'button', 'track', 'thumb', 'icon', 'label' )
	);
	$add(
		'color-mode',
		'Color Mode Switch',
		array(
			'appearance'  => $field( 'select', 'Icons and text', array( 'Icons and text', 'Icons only', 'Text only' ) ),
			'showDefault' => $field( 'switcher', true ) + array( 'label' => 'Include site default' ),
			'light'       => $field( 'text', 'Light' ) + array( 'label' => 'Light label' ),
			'dark'        => $field( 'text', 'Dark' ) + array( 'label' => 'Dark label' ),
			'default'     => $field( 'text', 'Site default' ) + array(
				'label'     => 'Site default label',
				'condition' => array( 'showDefault' => true ),
			),
		) + $mode_icons( array( 'appearance!' => 'Text only' ), true ),
		array( 'option', 'group', 'icon', 'label' )
	);
	$add( 'site-title', 'Site Title', array(), array( 'title' ) );
	$add( 'navigation', 'Navigation Menu', array( 'menu' => $field( 'menu', 0 ) ), array( 'menu' ) );
	$add( 'search', 'Search', array( 'placeholder' => $field( 'text', 'Search…' ) ), array( 'input', 'button' ) );
	$add( 'post-title', 'Post Title', array(), array( 'title' ) );
	$add( 'featured-image', 'Featured Image', array(), array( 'image' ) );
	$add( 'post-content', 'Post Content', array(), array( 'body' ) );
	$add( 'post-meta', 'Post Meta', array( 'show' => $field( 'select', 'Date and author', array( 'Date and author', 'Date', 'Author' ) ) ), array( 'meta' ) );
	$catalog['heading']['fields']['url'] = $field( 'url' );
	foreach ( array( 'heading', 'image', 'button' ) as $type ) {
		$catalog[ $type ]['fields']['external'] = $field( 'switcher', false ) + array(
			'label'     => 'Open in new tab',
			'condition' => array( 'url!' => '' ),
		);
		$catalog[ $type ]['fields']['nofollow'] = $field( 'switcher', false ) + array(
			'label'     => 'Nofollow',
			'condition' => array( 'url!' => '' ),
		);
	}
	$catalog['button']['fields']['iconPosition'] = $field( 'select', 'before', array( 'before', 'after' ) ) + array(
		'label'     => 'Icon position',
		'condition' => array( 'icon!' => '' ),
	);
	$catalog['button']['fields']['iconGap']      = $field( 'number', 6 ) + array(
		'min'       => 0,
		'max'       => 100,
		'label'     => 'Icon spacing (px)',
		'condition' => array( 'icon!' => '' ),
	);
	$image_sizes                                 = oxilay_image_size_fields();
	foreach ( array( 'image', 'image-box', 'gallery', 'carousel', 'testimonial', 'site-logo', 'featured-image' ) as $type ) {
		$catalog[ $type ]['fields'] += $image_sizes;
	}
	$catalog['video']['fields']                        += oxilay_image_size_fields( array( 'label' => 'Poster Image Size' ) );
	$catalog['video']['fields']['autoplay']             = $field( 'switcher', false );
	$catalog['video']['fields']['loop']                 = $field( 'switcher', false );
	$catalog['video']['fields']['muted']                = $field( 'switcher', false );
	$catalog['gallery']['fields']['columns']            = $field( 'select', 'Auto', array( 'Auto', '1', '2', '3', '4', '5', '6' ) );
	$catalog['gallery']['fields']['gap']                = $field( 'number', 12 ) + array(
		'min'   => 0,
		'max'   => 200,
		'label' => 'Gap (px)',
	);
	$catalog['tabs']['fields']['initial']               = $field( 'number', 1 ) + array(
		'min'   => 1,
		'label' => 'Default active tab',
	);
	$catalog['accordion']['fields']['initial']          = $field( 'number', 0 ) + array(
		'min'   => 0,
		'label' => 'Open item (0 closes all)',
	);
	$catalog['accordion']['fields']['exclusive']        = $field( 'switcher', false ) + array( 'label' => 'Single open (off allows multiple)' );
	$catalog['social']['fields']['items']['default'][0] = array(
		'title' => 'Instagram',
		'icon'  => 'fa:brands:instagram',
		'url'   => '#',
	);
	// Keep related content options together inside the widget's Content section.
	foreach ( array( 'heading', 'button', 'image' ) as $type ) {
		foreach ( array( 'external', 'nofollow' ) as $field_id ) {
			$catalog[ $type ]['fields'][ $field_id ] += array(
				'group'      => 'link-options',
				'groupLabel' => 'Link options',
			);
		}
	}
	foreach ( array( 'iconPosition', 'iconGap' ) as $field_id ) {
		$catalog['button']['fields'][ $field_id ] += array(
			'group'      => 'icon-options',
			'groupLabel' => 'Icon options',
		);
	}
	foreach ( array( 'autoplay', 'muted', 'loop' ) as $field_id ) {
		$catalog['video']['fields'][ $field_id ] += array(
			'group'      => 'playback',
			'groupLabel' => 'Playback',
		);
	}
	// Additional content controls use the existing validation and grouping schema.
	$catalog['icon']['fields']['url'] = $field( 'url' );
	foreach ( array( 'icon-box', 'image-box' ) as $type ) {
		$catalog[ $type ]['fields']['url']       = $field( 'url' ) + array( 'label' => 'Title link' );
		$catalog[ $type ]['fields']['placement'] = $field( 'select', 'top', array( 'top', 'left', 'right' ) ) + array( 'label' => 'Media position' );
	}
	$catalog['social']['fields']['external']       = $field( 'switcher', false ) + array( 'label' => 'Open in new tab' );
	$catalog['icon-list']['fields']['layout']      = $field( 'select', 'vertical', array( 'vertical', 'horizontal' ) );
	$catalog['search']['fields']['submit']         = $field( 'text', 'Search' ) + array( 'label' => 'Button label' );
	$catalog['video']['fields']['title']           = $field( 'text', 'Video' ) + array( 'label' => 'Accessible title' );
	$catalog['navigation']['fields']['collapse']   = $field( 'switcher', true ) + array( 'label' => 'Mobile menu button' );
	$catalog['navigation']['parts']                = array( 'menu', 'toggle', 'submenu', 'indicator' );
	$mobile                                        = array(
		'group'      => 'mobile-menu',
		'groupLabel' => 'Mobile menu',
		'condition'  => array( 'collapse' => true ),
	);
	$catalog['navigation']['fields']['breakpoint'] = $field( 'select', 'Mobile', array( 'Mobile', 'Tablet' ) ) + $mobile;
	$catalog['navigation']['fields']['menuIcon']   = $field( 'icon', 'fa:solid:bars' ) + array( 'label' => 'Open icon' ) + $mobile;
	$catalog['navigation']['fields']['closeIcon']  = $field( 'icon', 'fa:solid:xmark' ) + array( 'label' => 'Close icon' ) + $mobile;
	$catalog['navigation']['fields']['menuLabel']  = $field( 'text', 'Menu' ) + array( 'label' => 'Button label' ) + $mobile;
	$catalog['navigation']['fields']['trigger']    = $field( 'select', 'Hover', array( 'Hover', 'Click' ) ) + array( 'label' => 'Open submenu on' );
	$catalog['navigation']['fields']['transition'] = $field( 'select', 'Slide', array( 'Slide', 'Fade', 'None' ) ) + array( 'label' => 'Menu animation' );
	$catalog['testimonial']['fields']['icon']      = $field( 'icon', 'fa:solid:quote-left' ) + array( 'label' => 'Quote icon' );
	$catalog['testimonial']['parts'][]             = 'icon';
	$catalog['gallery']['fields']['lightbox']      = $field( 'switcher', false ) + array( 'label' => 'Open images in lightbox' );
	$catalog['carousel']['parts'][]                = 'arrow';
	$catalog['carousel']['parts'][]                = 'dot';
	$playback                                      = array(
		'group'      => 'playback',
		'groupLabel' => 'Slideshow',
	);
	$catalog['carousel']['fields']['dots']         = $field( 'switcher', true ) + array( 'label' => 'Show slide dots' ) + $playback;
	$catalog['carousel']['fields']['autoplay']     = $field( 'switcher', false ) + $playback;
	$catalog['carousel']['fields']['interval']     = $field( 'number', 5 ) + array(
		'min'       => 2,
		'max'       => 60,
		'label'     => 'Seconds per slide',
		'condition' => array( 'autoplay' => true ),
	) + $playback;
	$catalog['carousel']['fields']['effect']       = $field( 'select', 'fade', array( 'fade', 'slide', 'zoom', 'none' ) ) + $playback;
	foreach ( array( 'gallery', 'carousel' ) as $type ) {
		$catalog[ $type ]['fields']['ratio'] = $field( 'select', 'Original', array( 'Original', '1:1', '4:3', '3:2', '16:9', '3:4' ) ) + array( 'label' => 'Aspect ratio' );
	}
	foreach ( array( 'button', 'image', 'icon', 'icon-box', 'image-box', 'gallery', 'social', 'testimonial', 'site-logo', 'featured-image' ) as $type ) {
		$catalog[ $type ]['fields']['hoverEffect'] = $field( 'select', 'none', array( 'none', 'lift', 'grow', 'tilt' ) ) + array( 'label' => 'Hover effect' );
	}
	$catalog['tabs']['fields']['layout']        = $field( 'select', 'horizontal', array( 'horizontal', 'vertical' ) );
	$catalog['divider']['parts'][]              = 'label';
	$catalog['testimonial']['fields']['rating'] = $field( 'select', 'Off', array( 'Off', '1', '2', '3', '4', '5' ) );
	$catalog['testimonial']['parts'][]          = 'rating';
	$catalog['image']['fields']['alt']          = $field( 'text' ) + array( 'label' => 'Alt text (defaults to media library)' );
	$catalog['post-title']['fields']['level']   = $field( 'select', 'h1', array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ) );
	$catalog['site-title']['fields']['link']    = $field( 'switcher', true ) + array( 'label' => 'Link to homepage' );
	$icons                                      = array(
		'container'      => 'table-columns',
		'heading'        => 'heading',
		'text'           => 'align-left',
		'image'          => 'image',
		'button'         => 'hand-pointer',
		'icon'           => 'star',
		'icon-list'      => 'list-ul',
		'icon-box'       => 'icons',
		'image-box'      => 'panorama',
		'divider'        => 'minus',
		'spacer'         => 'up-down',
		'video'          => 'video',
		'gallery'        => 'images',
		'carousel'       => 'film',
		'tabs'           => 'folder-open',
		'accordion'      => 'bars',
		'testimonial'    => 'quote-left',
		'mode-toggle'    => 'moon',
		'color-mode'     => 'circle-half-stroke',
		'social'         => 'share-nodes',
		'site-logo'      => 'copyright',
		'site-title'     => 'house',
		'navigation'     => 'bars',
		'search'         => 'magnifying-glass',
		'post-title'     => 'heading',
		'featured-image' => 'file-image',
		'post-content'   => 'newspaper',
		'post-meta'      => 'calendar-days',
	);
	foreach ( $icons as $type => $icon ) {
		$catalog[ $type ]['icon'] = $icon;
	}
	return $catalog;
}

// One property registry drives both widget Style panels and addon group controls.
/**
 * Map grouped style properties to editor control types.
 *
 * @return array
 */
function oxilay_group_controls() {
	return array(
		'typography'     => array(
			'font-family'     => 'select',
			'font-size'       => 'slider',
			'font-weight'     => 'select',
			'text-transform'  => 'select',
			'font-style'      => 'select',
			'text-decoration' => 'select',
			'line-height'     => 'number',
			'letter-spacing'  => 'slider',
			'word-spacing'    => 'slider',
		),
		'border'         => array(
			'border-style'  => 'select',
			'border-width'  => 'slider',
			'border-color'  => 'color',
			'border-radius' => 'slider',
		),
		'background'     => array(
			'background-color'      => 'color',
			'background-image'      => 'css-value',
			'background-position'   => 'select',
			'background-repeat'     => 'select',
			'background-size'       => 'select',
			'background-attachment' => 'select',
			'opacity'               => 'css-value',
		),
		'box-shadow'     => array( 'box-shadow' => 'css-value' ),
		'text-shadow'    => array( 'text-shadow' => 'css-value' ),
		'text-stroke'    => array(
			'-webkit-text-stroke-width' => 'css-value',
			'-webkit-text-stroke-color' => 'color',
		),
		'css-filter'     => array( 'filter' => 'css-value' ),
		'image-size'     => array(
			'resolution' => 'select',
			'width'      => 'number',
			'height'     => 'number',
		),
		'flex-container' => array(
			'display'         => 'select',
			'flex-direction'  => 'select',
			'justify-content' => 'select',
			'align-items'     => 'select',
			'flex-wrap'       => 'select',
			'align-content'   => 'select',
			'column-gap'      => 'css-value',
			'row-gap'         => 'css-value',
		),
		'grid-container' => array(
			'display'               => 'select',
			'grid-template-columns' => 'css-value',
			'grid-template-rows'    => 'css-value',
			'column-gap'            => 'css-value',
			'row-gap'               => 'css-value',
			'grid-auto-flow'        => 'select',
			'justify-items'         => 'select',
			'align-items'           => 'select',
			'justify-content'       => 'select',
			'align-content'         => 'select',
		),
		'flex-item'      => array(
			'align-self'  => 'select',
			'order'       => 'css-value',
			'flex-grow'   => 'css-value',
			'flex-shrink' => 'css-value',
			'flex-basis'  => 'css-value',
		),
		'spacing'        => array(
			'margin'  => 'dimensions',
			'padding' => 'dimensions',
		),
		'size'           => array(
			'width'      => 'slider',
			'max-width'  => 'slider',
			'height'     => 'slider',
			'min-height' => 'slider',
			'min-width'  => 'slider',
			'max-height' => 'slider',
		),
		'transform'      => array(
			'transform'           => 'css-value',
			'transition-duration' => 'css-value',
		),
	);
}

/**
 * List property types available to the shared inspector.
 *
 * @return array
 */
function oxilay_controls() {
	$groups = array(
		'Layout'   => array(
			'content-mode'          => 'full|boxed|custom',
			'boxed-width'           => 'length',
			'custom-width'          => 'length',
			'flex-direction'        => 'row|column|row-reverse|column-reverse',
			'flex-wrap'             => 'nowrap|wrap|wrap-reverse',
			'justify-content'       => 'flex-start|center|flex-end|space-between|space-around|space-evenly|stretch',
			'align-items'           => 'stretch|flex-start|center|flex-end|baseline',
			'row-gap'               => 'length',
			'column-gap'            => 'length',
			'max-width'             => 'length',
			'min-height'            => 'length',
			'align-content'         => 'normal|stretch|flex-start|center|flex-end|space-between|space-around|space-evenly',
			'grid-template-columns' => 'tracks',
			'grid-template-rows'    => 'tracks',
			'grid-auto-flow'        => 'row|column|row dense|column dense',
			'justify-items'         => 'normal|start|center|end|stretch',
		),
		'Style'    => array(
			'filter'                    => 'filter',
			'-webkit-text-stroke-width' => 'length',
			'-webkit-text-stroke-color' => 'color',
			'color'                     => 'color',
			'background-color'          => 'color',
			'font-family'               => 'inherit|Arial|Georgia|Verdana|monospace|system-ui',
			'font-size'                 => 'length',
			'font-weight'               => 'normal|bold|300|400|500|600|700|800|900',
			'line-height'               => 'line-height',
			'letter-spacing'            => 'length',
			'text-align'                => 'left|center|right|justify',
			'font-style'                => 'normal|italic',
			'text-transform'            => 'none|uppercase|lowercase|capitalize',
			'word-spacing'              => 'length',
			'background-image'          => 'background',
			'background-position'       => 'center|left top|left center|left bottom|center top|center bottom|right top|right center|right bottom',
			'background-size'           => 'cover|contain|auto',
			'background-repeat'         => 'no-repeat|repeat|repeat-x|repeat-y',
			'background-attachment'     => 'scroll|fixed|local',
			'opacity'                   => 'number',
			'object-fit'                => 'cover|contain|fill|none|scale-down',
			'text-decoration'           => 'none|underline|line-through',
			'border-top-style'          => 'solid|dashed|dotted|double|none',
			'border-top-width'          => 'length',
			'border-style'              => 'none|solid|dashed|dotted|double',
			'border-width'              => 'edges',
			'border-color'              => 'color',
			'border-radius'             => 'edges',
			'box-shadow'                => 'shadow',
			'text-shadow'               => 'text-shadow',
		),
		'Advanced' => array(
			'width'                     => 'length',
			'height'                    => 'length',
			'min-width'                 => 'length',
			'max-width'                 => 'length',
			'min-height'                => 'length',
			'max-height'                => 'length',
			'position'                  => 'static|relative|absolute|fixed|sticky',
			'top'                       => 'length',
			'right'                     => 'length',
			'bottom'                    => 'length',
			'left'                      => 'length',
			'z-index'                   => 'integer',
			'flex-grow'                 => 'number',
			'flex-shrink'               => 'number',
			'flex-basis'                => 'length',
			'order'                     => 'integer',
			'align-self'                => 'auto|stretch|flex-start|center|flex-end|baseline',
			'overflow'                  => 'visible|hidden|auto|scroll',
			'hide-device'               => 'yes|no',
			'display'                   => 'none|block|flex|grid',
			'transform'                 => 'transform',
			'transition-duration'       => 'time',
			'animation-name'            => 'none|oxilay-fade|oxilay-slide|oxilay-slide-down|oxilay-slide-left|oxilay-slide-right|oxilay-zoom|oxilay-pop|oxilay-reveal',
			'animation-duration'        => 'time',
			'animation-delay'           => 'time',
			'animation-timing-function' => 'ease|ease-in|ease-out|ease-in-out|linear',
		),
	);
	foreach ( array( 'margin', 'padding' ) as $space ) {
		foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
			$groups['Advanced'][ "$space-$side" ] = 'length';
		}
	}
	return $groups;
}
