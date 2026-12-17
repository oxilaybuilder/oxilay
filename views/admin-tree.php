<?php
/**
 * Disclosure tree with separate branches for each theme location.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$oxilay_locations = oxilay_locations();
$oxilay_filter    = isset( $oxilay_locations[ $oxilay_filter ] ) ? $oxilay_filter : '';
$oxilay_args      = $oxilay_search ? array( 'ox_search' => $oxilay_search ) : array();

?>
<section class="ox-tree">
	<div class="ox-head">
		<h1><?php echo esc_html( $oxilay_title ); ?></h1>
		<div class="ox-actions">
			<form method="get" class="ox-search" role="search">
				<input type="hidden" name="page" value="oxilay-theme-builder">
				<input type="hidden" name="filter" value="<?php echo esc_attr( $oxilay_filter ); ?>">
				<?php require OXILAY_DIR . '/views/admin-search.php'; ?>
			</form>
			<button type="button" class="ox-btn ox-primary" data-create><?php esc_html_e( 'New template', 'oxilay' ); ?></button>
		</div>
	</div>
	<div class="ox-head ox-tree-tools">
		<?php if ( $oxilay_filter || $oxilay_search ) : ?>
			<a href="<?php echo esc_url( oxilay_dashboard_url( $oxilay_slug ) ); ?>">← <?php esc_html_e( 'All templates', 'oxilay' ); ?></a>
		<?php else : ?>
			<strong><?php esc_html_e( 'Site structure', 'oxilay' ); ?></strong>
		<?php endif; ?>
		<button type="button" class="ox-btn" data-fold data-expand="<?php esc_attr_e( 'Expand all', 'oxilay' ); ?>" data-collapse="<?php esc_attr_e( 'Collapse all', 'oxilay' ); ?>"><?php esc_html_e( 'Collapse all', 'oxilay' ); ?></button>
	</div>
	<ul class="ox-branches">
	<?php
	foreach ( $oxilay_locations as $oxilay_location => $oxilay_label ) :
		if ( $oxilay_filter && $oxilay_filter !== (string) $oxilay_location ) {
			continue;
		}
		$oxilay_items = oxilay_admin_documents( true, (string) $oxilay_location, $oxilay_search, $oxilay_filter ? $oxilay_number : 1, $oxilay_filter ? 15 : 5 );
		?>
		<li>
			<details open>
				<summary>
					<span class="dashicons dashicons-arrow-right-alt2"></span>

					<?php echo esc_html( $oxilay_label ); ?>
					<span class="ox-count"><?php echo absint( $oxilay_items->found_posts ); ?></span>
				</summary>
				<div class="ox-leaves">
					<?php require OXILAY_DIR . '/views/admin-rows.php'; ?>
				</div>
			</details>
			<button class="ox-icon" type="button" data-create="<?php echo esc_attr( $oxilay_location ); ?>" aria-label="<?php echo esc_attr( __( 'Add template', 'oxilay' ) . ' · ' . $oxilay_label ); ?>"><span class="dashicons dashicons-plus-alt2"></span></button>
		</li>
	<?php endforeach; ?>
	</ul>
</section>
<dialog id="ox-conditions" aria-labelledby="ox-rule-title" aria-describedby="ox-rule-info">
<h2 id="ox-rule-title"><?php esc_html_e( 'Display conditions', 'oxilay' ); ?></h2>
<strong data-template></strong>
<p id="ox-rule-info" role="status"></p>
<form>
<div data-rules></div>
<button type="button" class="ox-btn" data-add-rule><?php esc_html_e( '+ Add condition', 'oxilay' ); ?></button>
<p role="alert"></p>
<div class="ox-head">
<button type="button" class="ox-btn" data-cancel><?php esc_html_e( 'Cancel', 'oxilay' ); ?></button>
<button class="ox-btn ox-primary" type="submit"><?php esc_html_e( 'Save conditions', 'oxilay' ); ?></button>
</div>
</form>
</dialog>
