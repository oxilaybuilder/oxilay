<?php
/**
 * Template for Page Layout.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$oxilay_full    = 'full' === oxilay_front_page_settings()['layout'];
$oxilay_classic = ! wp_is_block_theme();
$oxilay_header  = $oxilay_full ? oxilay_location_html( 'header' ) : '';
$oxilay_footer  = $oxilay_full ? oxilay_location_html( 'footer' ) : '';

if ( $oxilay_full && $oxilay_classic && ! $oxilay_header ) {
	get_header();
} else {
	?><!doctype html><html <?php language_attributes(); ?>><head><meta charset="<?php bloginfo( 'charset' ); ?>"><meta name="viewport" content="width=device-width,initial-scale=1"><?php wp_head(); ?></head><body <?php body_class(); ?>>
	<?php
	wp_body_open();
	if ( $oxilay_header ) {
		echo $oxilay_header; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Renderers escape individual fields and emit trusted widget markup including styles.
	} elseif ( $oxilay_full ) {
		block_template_part( 'header' );
	}
}
echo '<main class="oxilay-page-layout">';
while ( have_posts() ) {
	the_post();
	the_content();
}
echo '</main>';
if ( $oxilay_full && $oxilay_classic && ! $oxilay_footer ) {
	get_footer();
} else {
	if ( $oxilay_footer ) {
		echo $oxilay_footer; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Renderers escape individual fields and emit trusted widget markup including styles.
	} elseif ( $oxilay_full ) {
		block_template_part( 'footer' );
	}
	wp_footer();
	echo '</body></html>';
}

