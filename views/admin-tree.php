<?php
/**
 * Disclosure tree with separate branches for each theme location.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$locations = oxilay_locations();
$filter    = isset( $locations[ $filter ] ) ? $filter : '';
$args      = $search ? array( 'ox_search' => $search ) : array();

?>
<section class="ox-tree">
	<div class="ox-head">
		<h1><?php echo esc_html( $title ); ?></h1>
		<div class="ox-actions">
			<form method="get" class="ox-search" role="search">
				<input type="hidden" name="page" value="oxilay-theme-builder">
				<input type="hidden" name="filter" value="<?php echo esc_attr( $filter ); ?>">
				<?php require OXILAY_DIR . '/views/admin-search.php'; ?>
			</form>
			<button type="button" class="ox-btn ox-primary" data-create><?php esc_html_e( 'New template', 'oxilay' ); ?></button>
		</div>
	</div>
	<div class="ox-head ox-tree-tools">
		<?php if ( $filter || $search ) : ?>
			<a href="<?php echo esc_url( oxilay_dashboard_url( $slug ) ); ?>">← <?php esc_html_e( 'All templates', 'oxilay' ); ?></a>
		<?php else : ?>
			<strong><?php esc_html_e( 'Site structure', 'oxilay' ); ?></strong>
		<?php endif; ?>
		<button type="button" class="ox-btn" data-fold data-expand="<?php esc_attr_e( 'Expand all', 'oxilay' ); ?>" data-collapse="<?php esc_attr_e( 'Collapse all', 'oxilay' ); ?>"><?php esc_html_e( 'Collapse all', 'oxilay' ); ?></button>
	</div>
	<ul class="ox-branches">
	<?php
	foreach ( $locations as $location => $label ) :
		if ( $filter && $filter !== (string) $location ) {
			continue;
		}
		$items = oxilay_admin_documents( true, (string) $location, $search, $filter ? $number : 1, $filter ? 15 : 5 );
		?>
		<li>
			<details open>
				<summary>
					<span class="dashicons dashicons-arrow-right-alt2"></span>

					<?php echo esc_html( $label ); ?>
					<span class="ox-count"><?php echo absint( $items->found_posts ); ?></span>
				</summary>
				<div class="ox-leaves">
					<?php require OXILAY_DIR . '/views/admin-rows.php'; ?>
				</div>
			</details>
			<button class="ox-icon" type="button" data-create="<?php echo esc_attr( $location ); ?>" aria-label="<?php echo esc_attr( __( 'Add template', 'oxilay' ) . ' · ' . $label ); ?>"><span class="dashicons dashicons-plus-alt2"></span></button>
		</li>
	<?php endforeach; ?>
	</ul>
</section>
