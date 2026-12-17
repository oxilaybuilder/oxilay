<?php
/**
 * Standalone template preview or canvas body.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$oxilay_id = oxilay_preview_request()['id'] ?? oxilay_body_template();
if ( is_singular() && have_posts() ) {
	the_post();
}
$oxilay_content = oxilay_render_document( $oxilay_id, is_singular() ? get_queried_object_id() : 0 );
?><!doctype html>
<html <?php language_attributes(); ?>><head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width,initial-scale=1">
<?php wp_head(); ?>
</head><body <?php body_class(); ?>>
<?php
wp_body_open();
echo $oxilay_content; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Individually escaped by widget renderers.
wp_footer();
?>
</body></html>
