<?php
/**
 * Integration checks for Group Controls.
 *
 * @package Oxilay
 */

// CLI only. Registers temporary definitions for this process, with no database writes.
if ( 'cli' !== PHP_SAPI || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
/**
 * Assert an integration test expectation.
 *
 * @param bool   $ok Test result.
 * @param string $message Failure message.
 * @throws RuntimeException On a failed test assertion.
 */
function check_group( $ok, $message ) {
	if ( ! $ok ) {
		throw new RuntimeException( esc_html( $message ) );
	}
}
$expected = array( 'background', 'border', 'typography', 'image-size', 'box-shadow', 'css-filter', 'text-shadow', 'flex-container', 'grid-container', 'flex-item', 'text-stroke' );
foreach ( $expected as $test_id ) {
	check_group( isset( oxilay_group_controls()[ $test_id ] ), $test_id );
	$registered = oxilay_register_element(
		'example-' . $test_id,
		array(
			'controls' => static function ( $widget ) use ( $test_id ) {
				$widget->start_controls_section( 'example' );
				$widget->add_group_control(
					$test_id,
					array(
						'name'     => 'demo',
						'selector' => '{{WRAPPER}} .target',
					)
				);
				$widget->end_controls_section();
			},
			'render'   => static function () {
				return '<div class="target"></div>';
			},
		)
	);
	check_group( true === $registered, 'Registration ' . $test_id );
	$schema = oxilay_elements_manager()->get( 'example-' . $test_id )->definition();
	foreach ( $schema['fields'] as $key => $field ) {
		check_group( $field['groupType'] === $test_id, 'Group ' . $key );
	}
	check_group( count( $schema['fields'] ) > 0, 'Empty ' . $test_id );
}
$filter = 'blur(1.5px) brightness(100%) contrast(140%) saturate(80%) hue-rotate(35deg)';
foreach ( array(
	'css-filter'     => array( 'demo_filter_mobile' => $filter ),
	'grid-container' => array(
		'demo_grid_template_columns' => '1fr 2fr',
		'demo_grid_auto_flow'        => 'column dense',
	),
	'flex-container' => array(
		'demo_align_content' => 'space-around',
		'demo_column_gap'    => '10px',
	),
	'flex-item'      => array(
		'demo_order'       => '-1',
		'demo_flex_shrink' => '0',
	),
	'text-stroke'    => array(
		'demo_webkit_text_stroke_width' => '2px',
		'demo_webkit_text_stroke_color' => '#abc',
	),
	'image-size'     => array(
		'demo_resolution' => 'custom',
		'demo_width'      => 320,
		'demo_height'     => 180,
	),
) as $test_type => $props ) {
	$block = array(
		'id'    => 'demo',
		'type'  => 'example-' . $test_type,
		'props' => $props,
	);
	$doc   = oxilay_sanitize_document(
		array(
			'version' => 2,
			'blocks'  => array( $block ),
		)
	);
	check_group( ! is_wp_error( $doc ), 'Document ' . $test_type );
	$node = $doc['blocks'][0];
	if ( 'image-size' === $test_type ) {
		check_group( oxilay_image_size( (array) $node['props'], 'demo' ) === array( 320, 180 ), 'Addon dimensions' );
		continue;
	}
	$html = oxilay_render_block( $node, 1, 0 ) . implode( '', oxilay_element_styles( $node, 1, null ) );
	foreach ( $props as $name => $value ) {
		check_group( strpos( $html, ':' . $value . ';' ) !== false, 'Render ' . $name );
	}
	check_group( strpos( $html, ' .target{' ) !== false, 'Scoped selector ' . $test_type );
	if ( 'css-filter' === $test_type ) {
		check_group( strpos( $html, '@media(max-width:767px)' ) !== false, 'Mobile filter' );
	}
}
foreach ( array( 'image', 'image-box', 'gallery', 'carousel', 'testimonial', 'site-logo', 'featured-image', 'video' ) as $test_type ) {
	$fields = oxilay_catalog()[ $test_type ]['fields'];
	$props  = oxilay_clean_fields(
		array(
			'resolution' => 'custom',
			'width'      => 8193,
			'height'     => 120,
		),
		$fields
	);
	check_group( oxilay_image_size( $props ) === array( 8192, 120 ), 'Custom image dimensions ' . $test_type );
	check_group( oxilay_image_size( oxilay_clean_fields( array(), $fields ) ) === 'large', 'Legacy default ' . $test_type );
}
// A gallery keeps the old columns and gap unless the user sets a responsive override.
$grid  = array(
	'mobile' => array(
		'root' => array(
			'normal' => array(
				'grid-template-columns' => '1fr',
				'column-gap'            => '8px',
				'flex-wrap'             => 'wrap',
			),
		),
	),
);
$clean = oxilay_styles( $grid, 'gallery' );
check_group( count( $clean['mobile']['root']['normal'] ) === 2, 'Gallery grid only' );
check_group( ! oxilay_styles( $grid, 'heading' ), 'Grid settings excluded from Heading' );
check_group( oxilay_valid_css( 'repeat(24,minmax(0,1fr))', 'tracks' ), 'Equal tracks' );
check_group( oxilay_valid_css( '80px 2fr auto', 'tracks' ), 'Custom tracks' );
foreach ( array( 'repeat(25,minmax(0,1fr))', '1fr;display:none', '1fr -10px', 'url(x)' ) as $bad ) {
	check_group( ! oxilay_valid_css( $bad, 'tracks' ), 'Unsafe grid input' );
}
foreach ( array( 'url(x)', $filter . ';color:red', str_replace( '140%', '999%', $filter ) ) as $bad ) {
	check_group( ! oxilay_valid_css( $bad, 'filter' ), 'Unsafe filter' );
}
// Preset links are restricted to the selected group and widget part.
$design = oxilay_clean_design( array() );
check_group( ! is_wp_error( $design ) && count( $design['presets'] ) === 10, 'Default preset library' );
check_group( strpos( oxilay_design_css( $design ), '.oxilay-document h2{' ) === false, 'Legacy headings unchanged' );
$design['presets']['h2']['apply']            = true;
$design['presets']['h2']['styles']['mobile'] = array( 'font-size' => '29px' );
check_group( strpos( oxilay_design_css( $design ), '@media(max-width:767px){.oxilay-document h2{font-size:29px;}}' ) !== false, 'Responsive H2' );
foreach ( array(
	'desktop' => array( 'font-size' => '1px;color:red' ),
	'mobile'  => array( 'display' => 'grid' ),
	'watch'   => array( 'font-size' => '12px' ),
) as $device => $bad ) {
	check_group( null === oxilay_preset_styles( 'typography', array( $device => $bad ) ), 'Reject invalid preset ' . $device );
}
$test_id                       = 'p0123456789abcdef';
$preset                        = $design['presets']['h2'];
$preset['name']                = 'Subheading';
$design['presets'][ $test_id ] = $preset;
$design                        = oxilay_clean_design( $design );
check_group( ! is_wp_error( $design ), 'Custom typography accepted' );
check_group( is_wp_error( oxilay_clean_presets( array( 'invalid' => $preset ) ) ), 'Invalid ID' );
$test_link = array(
	'id'       => $test_id,
	'fallback' => array( 'desktop' => array( 'font-size' => '25px' ) ),
);
$input     = array(
	'desktop' => array(
		'title' => array(
			'hover' => array(
				'@typography'     => $test_link,
				'@grid-container' => array(
					'id'       => $test_id,
					'fallback' => array(),
				),
				'@border'         => $test_link,
			),
		),
	),
);
$clean     = oxilay_styles( $input, 'heading' );
check_group( array( '@typography' => $test_link ) === $clean['desktop']['title']['hover'], 'Reject incompatible groups and fallback' );
$resolved = oxilay_resolve_presets( $clean, $design );
check_group( array( 'font-size' => '29px' ) === $resolved['mobile']['title']['hover'], 'Hover on mobile' );
unset( $design['presets'][ $test_id ] );
check_group( array( 'font-size' => '25px' ) === oxilay_resolve_presets( $clean, $design )['desktop']['title']['hover'], 'Deleted preset fallback' );
echo "SDK groups, image sources, responsive CSS and global preset validation passed.\n";
