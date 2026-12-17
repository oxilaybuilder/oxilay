<?php
/**
 * Site styles use the same values, revision and REST endpoint as the editor.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$oxilay_panels = array(
	'color'      => __( 'Global colors', 'oxilay' ),
	'font'       => __( 'Global fonts', 'oxilay' ),
	'size'       => __( 'Global sizes', 'oxilay' ),
	'typography' => __( 'Typography', 'oxilay' ),
	'body'       => __( 'Body', 'oxilay' ),
	'layout'     => __( 'Layout & spacing', 'oxilay' ),
	'elements'   => __( 'Elements', 'oxilay' ),
);
?>
<div id="ox-design">
	<div class="ox-head ox-design-head">
		<div>
			<h1><?php echo esc_html( $oxilay_title ); ?></h1>
			<p><?php esc_html_e( 'Saved changes apply across your site.', 'oxilay' ); ?></p>
		</div>
		<div class="ox-actions">
			<button class="ox-btn" type="button" data-discard disabled><?php esc_html_e( 'Discard', 'oxilay' ); ?></button>
			<button class="ox-btn ox-primary" type="button" data-save disabled><?php esc_html_e( 'Save changes', 'oxilay' ); ?></button>
		</div>
	</div>
	<p role="status" data-status></p>
	<div class="ox-design-layout">
		<nav aria-label="<?php esc_attr_e( 'Design sections', 'oxilay' ); ?>">
			<?php foreach ( $oxilay_panels as $oxilay_key => $oxilay_panel ) : ?>
				<button type="button" data-tab="<?php echo esc_attr( $oxilay_key ); ?>" aria-controls="ox-fields" aria-pressed="<?php echo 'color' === $oxilay_key ? 'true' : 'false'; ?>"><?php echo esc_html( $oxilay_panel ); ?></button>
			<?php endforeach; ?>
		</nav>
		<section id="ox-fields" aria-label="<?php esc_attr_e( 'Edit site styles', 'oxilay' ); ?>">
			<noscript><?php esc_html_e( 'Enable JavaScript to edit site styles.', 'oxilay' ); ?></noscript>
		</section>
	</div>
	<dialog aria-labelledby="ox-question">
		<form method="dialog">
			<h2 id="ox-question"></h2>
			<div class="ox-head">
				<button value="cancel" class="ox-btn" autofocus><?php esc_html_e( 'Cancel', 'oxilay' ); ?></button>
				<button value="yes" class="ox-btn ox-primary"><?php esc_html_e( 'Confirm', 'oxilay' ); ?></button>
			</div>
		</form>
	</dialog>
</div>
