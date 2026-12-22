<?php
/**
 * Integration checks for Design.
 *
 * @package Oxilay
 */

// Use a separate CLI process and WordPress test installation.
if ( 'cli' !== PHP_SAPI || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
/**
 * Assert an integration test expectation.
 *
 * @param bool   $ok Test result.
 * @param string $label Assertion description.
 * @throws RuntimeException On a failed test assertion.
 */
function oxilay_design_check( $ok, $label ) {
	if ( ! $ok ) {
		throw new RuntimeException( esc_html( $label ) );
	}
}
$style        = array(
	'desktop' => array(
		'root' => array(
			'normal' => array(
				'color'            => 'var(--oxilay-text)',
				'font-family'      => 'var(--oxilay-font-primary)',
				'background-image' => 'linear-gradient(90deg,#ff0000,#ffffff)',
				'border-radius'    => '6px',
			),
		),
	),
	'mobile'  => array(
		'root' => array(
			'normal' => array(
				'hide-device'  => 'yes',
				'padding-left' => '12px',
			),
		),
	),
);
$items        = array( array( 'title' => 'First' ), array( 'title' => 'Second' ) );
$props        = array(
	'image-box'   => array(
		'placement'   => 'right',
		'hoverEffect' => 'lift',
	),
	'search'      => array( 'submit' => 'Find us' ),
	'testimonial' => array( 'rating' => '4' ),
	'accordion'   => array(
		'items'     => $items,
		'initial'   => 2,
		'exclusive' => true,
	),
	'tabs'        => array(
		'layout'  => 'vertical',
		'items'   => $items,
		'initial' => 2,
	),
	'gallery'     => array(
		'columns' => '3',
		'gap'     => 25,
	),
	'button'      => array(
		'url'      => 'https://example.org/',
		'external' => true,
		'nofollow' => true,
	),
);
$checks       = array(
	'image-box'   => 'data-placement="right"',
	'search'      => '>Find us</button>',
	'testimonial' => 'aria-label="4 / 5">★★★★',
	'mode-toggle' => 'role="switch" aria-checked="false"',
	'tabs'        => 'aria-selected="true">Second',
	'accordion'   => ' open><summary data-part="title">Second',
	'gallery'     => 'gap:25px;grid-template-columns:repeat(3,',
	'button'      => 'target="_blank" rel="noopener nofollow"',
);
$builtins     = oxilay_builtin_widgets();
$tab_document = array(
	'version' => 2,
	'blocks'  => array(
		array(
			'type'  => 'tabs',
			'id'    => 'old-tabs',
			'props' => $props['tabs'],
		),
	),
);
$upgraded     = oxilay_sanitize_document( $tab_document );
oxilay_design_check( wp_json_encode( $upgraded ) === wp_json_encode( oxilay_sanitize_document( $tab_document ) ), 'Stable panel IDs for old documents' );
$nested = json_decode( wp_json_encode( $upgraded ), true );
$nested['blocks'][0]['children'][1]['children'][] = array(
	'id'    => 'inside',
	'type'  => 'heading',
	'props' => array( 'text' => 'Panel heading' ),
);
$clean = oxilay_sanitize_document( $nested );
oxilay_design_check( false !== strpos( oxilay_render_block( $clean['blocks'][0], 1, 0 ), 'Panel heading' ), 'Render nested widget in panel' );
array_pop( $nested['blocks'][0]['children'] );
oxilay_design_check( is_wp_error( oxilay_sanitize_document( $nested ) ), 'Reject missing panel' );
$widths = oxilay_container_widths(
	array(
		'desktop' => array(
			'root' => array(
				'normal' => array(
					'content-mode' => 'boxed',
					'boxed-width'  => '860px',
				),
			),
		),
		'mobile'  => array(
			'root' => array(
				'normal' => array(
					'content-mode' => 'custom',
					'custom-width' => '85%',
				),
			),
		),
	)
);
oxilay_design_check( false !== strpos( $widths['desktop']['root']['normal']['padding-left'], '860px' ) && '85%' === $widths['mobile']['root']['normal']['width'], 'Responsive boxed and custom widths' );
$links = oxilay_block_menu_items( parse_blocks( '<!-- wp:navigation-submenu {"label":"Studio"} --><!-- wp:navigation-link {"label":"Work","url":"/work"} /--><!-- /wp:navigation-submenu -->' ) );
oxilay_design_check( false !== strpos( $links, 'Studio</a><ul><li>' ), 'Nested navigation block links' );
foreach ( oxilay_group_controls() as $name => $fields ) {
	if ( 'image-size' === $name ) {
		oxilay_design_check( array_keys( $fields ) === array( 'resolution', 'width', 'height' ), 'Image Size content fields' );
		continue;
	}
	foreach ( $fields as $key => $test_type ) {
		oxilay_design_check( isset( oxilay_css_properties()[ $key ] ) || in_array( $key, array( 'margin', 'padding' ), true ), 'Property ' . $key );
	}
}
oxilay_design_check( ! oxilay_valid_css( '1px 2px 3px 4px 5px', 'edges' ), 'At most four sides' );
oxilay_design_check( ! oxilay_valid_css( '2px;display:none', 'edges' ), 'Reject invalid border' );
oxilay_design_check( oxilay_valid_css( 'radial-gradient(circle,#123456,#abcdef)', 'background' ), 'Radial gradient' );
oxilay_design_check( oxilay_valid_css( 'linear-gradient(90deg,#11223380,#ffffff00)', 'background' ), 'Linear gradient with two alpha stops' );
oxilay_design_check( oxilay_valid_css( 'radial-gradient(circle,#123456,#abcdef80)', 'background' ), 'Radial gradient with mixed stops' );
oxilay_design_check( ! oxilay_valid_css( 'linear-gradient(90deg,#1122338,#ffffff00)', 'background' ), 'Reject malformed alpha' );
oxilay_design_check( ! oxilay_valid_css( 'radial-gradient(circle,#123456,#abcdef80);display:none', 'background' ), 'Reject invalid gradient suffix' );
$style['desktop']['root']['normal'] += array(
	'animation-name'            => 'oxilay-pop',
	'animation-duration'        => '450ms',
	'animation-delay'           => '0.2s',
	'animation-timing-function' => 'ease-out',
	'border-style'              => 'solid',
	'border-width'              => '1px 2px 3px 4px',
	'box-shadow'                => 'inset 0px 3px 8px 0px #0003',
	'text-shadow'               => '0px 2px 4px #0003',
);
$icons                               = oxilay_controls_manager()->get( 'icon' );
oxilay_design_check( $icons->sanitize_value( 'fa:solid:not-a-real-icon', array() ) === '', 'Unknown icon rejected' );
oxilay_design_check( oxilay_icon_html( '★' ) === '★', 'Legacy glyph preserved' );
oxilay_design_check( oxilay_icon_data( 'fa:regular:heart' ) !== null, 'Regular icon' );
foreach ( array( 'icon', 'icon-list', 'icon-box', 'button', 'social' ) as $test_type ) {
	$token  = 'social' === $test_type ? 'fa:brands:instagram' : 'fa:solid:star';
	$values = array( 'icon' => $token );
	if ( in_array( $test_type, array( 'social', 'icon-list' ), true ) ) {
		$values = array( 'items' => array( $values ) );
	}
	$doc  = oxilay_sanitize_document(
		array(
			'version' => 2,
			'blocks'  => array(
				array(
					'id'    => 'icon-test',
					'type'  => $test_type,
					'props' => $values,
				),
			),
		)
	);
	$html = oxilay_render_block( $doc['blocks'][0], 1, 0 );
	oxilay_design_check( strpos( $html, 'class="oxilay-fa"' ) !== false && strpos( $html, $token ) === false, 'Font Awesome ' . $test_type );
}
foreach ( array(
	'size'  => '12px',
	'color' => '#f42',
	'font'  => 'Open Sans',
) as $kind => $value ) {
	$test_id = 'g0123456789abcdef';
	$custom  = array(
		$test_id => array(
			'name'  => 'Test',
			'type'  => $kind,
			'value' => $value,
		),
	);
	$design  = oxilay_clean_design( array( 'custom' => $custom ) );
	oxilay_design_check( ! is_wp_error( $design ) && strpos( oxilay_design_css( $design ), '--oxilay-' . $kind . '-' . $test_id . ':' . $value ) !== false, 'Global ' . $kind );
	$custom[ $test_id ]['value'] .= ';color:red';
	oxilay_design_check( is_wp_error( oxilay_clean_design( array( 'custom' => $custom ) ) ), 'Invalid global ' . $kind );
}
oxilay_design_check( ! oxilay_valid_css( 'var(--oxilay-size-g0123456789abcdef,12px)', 'color' ), 'Typed references' );
foreach ( $builtins as $test_type => $widget ) {
	$block = array(
		'type' => $test_type,
		'id'   => 'check-' . $test_type,
	);
	foreach ( array(
		$block,
		$block + array(
			'props' => $props[ $test_type ] ?? array(),
			'style' => $style,
		),
	) as $input ) {
		$doc = oxilay_sanitize_document(
			array(
				'version' => 2,
				'blocks'  => array( $input ),
			)
		);
		oxilay_design_check( ! is_wp_error( $doc ), 'Clean ' . $test_type );
		$doc  = oxilay_sanitize_document( json_decode( wp_json_encode( $doc ), true ) );
		$html = oxilay_render_block( $doc['blocks'][0], 1, 0 ) . implode( '', oxilay_element_styles( $doc['blocks'][0], 1, null ) );
		oxilay_design_check( strpos( $html, 'data-widget="' . $test_type . '"' ) !== false, 'Render ' . $test_type );
		if ( ! isset( $input['style'] ) ) {
			continue;
		}
		foreach ( array(
			'animation-name:oxilay-pop',
			'animation-duration:450ms',
			'animation-delay:0.2s',
			'animation-timing-function:ease-out',
			'tabs' === $test_type ? 'aria-orientation="vertical"' : 'var(--oxilay-text)',
			'image-box' === $test_type ? 'data-oxilay-hover="lift"' : 'border-radius:6px',
			'var(--oxilay-text)',
			'var(--oxilay-font-primary)',
			'linear-gradient(90deg,#ff0000,#ffffff)',
			'border-width:1px 2px 3px 4px',
			'box-shadow:inset 0px 3px 8px 0px #0003',
			'text-shadow:0px 2px 4px #0003',
			'padding-left:12px',
			'display:none!important',
			$checks[ $test_type ] ?? 'border-radius:6px',
		) as $needle ) {
			oxilay_design_check( strpos( $html, $needle ) !== false, $test_type . ' expected ' . $needle );
		}
	}
}
foreach ( array( array( 'primary' => 'var(--oxilay-secondary)' ), array( 'button-radius' => '2px;color:red' ), array( 'primary' => array() ) ) as $invalid ) {
	oxilay_design_check( is_wp_error( oxilay_clean_design( $invalid ) ), 'Invalid site value' );
}
oxilay_design_check( ! oxilay_valid_css( 'url(https://example.org/)', 'background' ), 'Only safe background syntax' );
oxilay_design_check( oxilay_valid_css( 'media:101', 'background' ), 'Media library identifier' );
$css = oxilay_design_css(
	oxilay_clean_design(
		array(
			'primary'    => '#222222',
			'body-color' => 'var(--oxilay-primary)',
			'gap'        => '24px',
		)
	)
);
foreach ( array( '--oxilay-primary:#222222', 'color:var(--oxilay-primary)', 'gap:24px' ) as $needle ) {
	oxilay_design_check( strpos( $css, $needle ) !== false, 'Design CSS ' . $needle );
}
$body = oxilay_clean_design(
	array(
		'body-color'      => 'var(--oxilay-text)',
		'body-background' => '#edeef2',
		'pageSpacing'     => array(
			'mobile'  => array( 'padding-left' => '3vw' ),
			'desktop' => array(
				'margin-top'   => '-1em',
				'padding-left' => 'var(--oxilay-size-g0123456789abcdef,10px)',
			),
			'tablet'  => array( 'padding-left' => '20px' ),
		),
	)
);
$css  = oxilay_design_css( $body );
foreach ( array(
	'body.oxilay-site,.oxilay-document{color:var(--oxilay-text)',
	'body.oxilay-site{background-color:#edeef2',
	'body.oxilay-site{margin-top:-1em;padding-left:var(--oxilay-size-g0123456789abcdef,10px)',
	'@media(max-width:767px){body.oxilay-site{padding-left:3vw;}}',
) as $needle ) {
	oxilay_design_check( strpos( $css, $needle ) !== false, 'Body CSS ' . $needle );
}
oxilay_design_check( strpos( $css, 'padding-left:20px' ) < strpos( $css, 'padding-left:3vw' ), 'Tablet before mobile' );
foreach ( array( 'auto', 'none', '-1px', '4px;color:red', 'var(--oxilay-primary)', array() ) as $invalid ) {
	oxilay_design_check( is_wp_error( oxilay_clean_design( array( 'pageSpacing' => array( 'desktop' => array( 'padding-top' => $invalid ) ) ) ) ), 'Invalid padding' );
}
oxilay_design_check( is_wp_error( oxilay_clean_design( array( 'body-background' => '#abc;opacity:0' ) ) ), 'Invalid body background' );
$legacy = oxilay_clean_design( array( 'primary' => '#abcdef' ) );
oxilay_design_check( 'light' === $legacy['colorMode'] && ! $legacy['darkColors'] && strpos( oxilay_design_css( $legacy ), 'oxilay-mode' ) === false, 'Legacy palette' );
$palette = array(
	'custom'     => array(
		$test_id => array(
			'name'  => 'Surface',
			'type'  => 'color',
			'value' => '#fafafa',
		),
	),
	'darkColors' => array(
		'primary' => '#fedcba',
		$test_id  => '#102030fa',
	),
);
foreach ( array( 'light', 'dark', 'system' ) as $test_mode ) {
	$design = oxilay_clean_design( array( 'colorMode' => $test_mode ) + $palette );
	$css    = oxilay_design_css( $design );
	foreach ( array( ':root[data-oxilay-mode="dark"]', '--oxilay-primary:#fedcba', '--oxilay-color-' . $test_id . ':#102030fa' ) as $needle ) {
		oxilay_design_check( strpos( $css, $needle ) !== false, 'Palette CSS ' . $needle );
	}
	oxilay_design_check( ( strpos( $css, 'prefers-color-scheme: dark' ) !== false ) === ( 'system' === $test_mode ), 'Media rule ' . $test_mode );
	oxilay_design_check( ( strpos( $css, ':root:not([data-oxilay-mode])' ) !== false ) === ( 'light' !== $test_mode ), 'Explicit overrides ' . $test_mode );
}
foreach ( array(
	array( 'colorMode' => 'unknown' ),
	array( 'darkColors' => 'bad' ),
	array( 'darkColors' => array( 'invalid' => '#abc' ) ),
	array( 'darkColors' => array( 'font-primary' => '#abc' ) ),
	array( 'darkColors' => array( 'primary' => '#000;}body{display:none' ) ),
	array(
		'darkColors' => array( $test_id => '#fff' ),
		'custom'     => array(
			$test_id => array(
				'name'  => 'Font',
				'type'  => 'font',
				'value' => 'Arial',
			),
		),
	),
) as $invalid ) {
	oxilay_design_check( is_wp_error( oxilay_clean_design( $invalid ) ), 'Reject invalid dark palette' );
}
wp_set_current_user( 0 );
$request  = new WP_REST_Request( 'POST', '/oxilay/v1/site-settings' );
$response = rest_do_request( $request );
oxilay_design_check( in_array( $response->get_status(), array( 401, 403 ), true ), 'Deny anonymous write' );
$grid = new WP_REST_Request( 'POST', '/oxilay/v1/layout-grid' );
$grid->set_body_params(
	array(
		'document' => 1,
		'device'   => 'desktop',
	) + oxilay_grid_preferences( 1 )['desktop']
);
oxilay_design_check( in_array( rest_do_request( $grid )->get_status(), array( 401, 403 ), true ), 'Deny anonymous grid writes' );
$grid->set_param( 'columns', 25 );
oxilay_design_check( rest_do_request( $grid )->get_status() === 400, 'Reject grid columns outside the control range' );
foreach ( array( '1.5', '0', '1.4em', '120%', '32px' ) as $height ) {
	oxilay_design_check( oxilay_valid_css( $height, 'line-height' ), 'Line height ' . $height );
}
oxilay_design_check( ! oxilay_valid_css( '1em;display:none', 'line-height' ), 'Invalid line height' );
$request->set_param( 'revision', 'stale' );
$request->set_param( 'values', array() );
$stale = oxilay_save_design( $request );
oxilay_design_check( is_wp_error( $stale ) && $stale->get_error_code() === 'revision', 'Stale save' );
echo count( $builtins ) . " widgets, old and styled documents, site values, permissions and stale revision passed.\n";
