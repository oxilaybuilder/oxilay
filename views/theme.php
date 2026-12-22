<?php
/**
 * Template for Theme.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$oxilay_block_theme = wp_is_block_theme();
$oxilay_header      = oxilay_shell_part( 'header' );
$oxilay_footer      = oxilay_shell_part( 'footer' );
$oxilay_body        = oxilay_body_template();
if ( $oxilay_body ) {
	if ( is_singular() && have_posts() ) {
		the_post();
	}
	$oxilay_content = oxilay_render_document( $oxilay_body, is_singular() ? get_queried_object_id() : 0 );
}
if ( ! $oxilay_block_theme && ! $oxilay_header ) {
	get_header();
} else {
	?><!doctype html><html <?php language_attributes(); ?>><head><meta charset="<?php bloginfo( 'charset' ); ?>"><meta name="viewport" content="width=device-width, initial-scale=1"><?php wp_head(); ?></head><body <?php body_class(); ?>>
	<?php
	wp_body_open();
	if ( $oxilay_header ) {
		echo $oxilay_header; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Renderers escape individual fields and emit trusted widget markup including SVG, forms and block directives.
	}
}
if ( $oxilay_body ) {
	echo '<main id="content">' . $oxilay_content . '</main>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Sanitized by the document renderer.
} elseif ( 'hello-elementor' === get_template() ) {
	$oxilay_part = is_singular() ? 'single' : ( is_search() ? 'search' : ( is_404() ? '404' : 'archive' ) );
	get_template_part( 'template-parts/' . $oxilay_part );
} else {
	echo '<main id="content">';
	while ( have_posts() ) {
		the_post();
		if ( is_singular() ) {
			the_content();
		} else {
			the_title( '<h2>', '</h2>' );
			the_excerpt();
		}
	}
	the_posts_navigation();
	echo '</main>';
}
if ( ! $oxilay_block_theme && ! $oxilay_footer ) {
	get_footer();
} else {
	if ( $oxilay_footer ) {
		echo $oxilay_footer; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Renderers escape individual fields and emit trusted widget markup including SVG, forms and block directives.
	}
	wp_footer();
	echo '</body></html>';
}

