<?php
/**
 * Page library and dashboard activity.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

$filters   = array(
	''        => $all ? __( 'All pages', 'oxilay' ) : __( 'All', 'oxilay' ),
	'draft'   => __( 'Drafts', 'oxilay' ),
	'changes' => __( 'Unpublished changes', 'oxilay' ),
);
$filter    = isset( $filters[ $filter ] ) ? $filter : '';
$args      = $all ? array( 'view' => 'pages' ) : array();
$pages_url = oxilay_dashboard_url( 'oxilay', array( 'view' => 'pages' ) );
if ( $all ) {
	if ( $search ) {
		$args['ox_search'] = $search;
	}
	$items = oxilay_admin_documents( false, $filter, $search, $number, 15 );
} else {
	$items  = oxilay_admin_documents();
	$recent = array_fill_keys( array_keys( $filters ), array() );
	foreach ( $items->posts as $page_item ) {
		if ( ! oxilay_can_edit( $page_item->ID ) ) {
			continue;
		}
		$recent[''][] = $page_item;
		if ( metadata_exists( 'post', $page_item->ID, oxilay_meta_key( $page_item->ID, '_oxilay_draft' ) ) ) {
			$recent['changes'][] = $page_item;
		} elseif ( in_array( $page_item->post_status, array( 'draft', 'pending' ), true ) ) {
			$recent['draft'][] = $page_item;
		}
	}
	$items->posts = $recent[ $filter ];
	$summary      = $recent[''] ? oxilay_recent_summary( count( $recent['draft'] ), count( $recent['changes'] ) ) : __( 'Create your first Oxilay page.', 'oxilay' );
	?>
	<div class="ox-intro">
		<time datetime="<?php echo esc_attr( wp_date( 'Y-m-d' ) ); ?>"><?php echo esc_html( wp_date( 'l, F j' ) ); ?></time>
		<h1><?php echo esc_html( $summary ); ?></h1>
	</div>
	<div class="ox-workspace">
	<?php
}
?>
<section class="ox-documents">
	<div class="ox-head">
		<?php if ( $all ) : ?>
			<h1><?php esc_html_e( 'Pages', 'oxilay' ); ?></h1>
			<div class="ox-actions">
				<form method="get" class="ox-search" role="search">
					<input type="hidden" name="page" value="oxilay">
					<input type="hidden" name="view" value="pages">
					<input type="hidden" name="filter" value="<?php echo esc_attr( $filter ); ?>">
					<?php require OXILAY_DIR . '/views/admin-search.php'; ?>
				</form>
				<button type="button" class="ox-btn ox-primary" data-create><?php esc_html_e( 'Create draft', 'oxilay' ); ?></button>
			</div>
		<?php else : ?>
			<h2><?php esc_html_e( 'Recently edited', 'oxilay' ); ?></h2>
			<a class="ox-btn ox-primary" href="<?php echo esc_url( add_query_arg( 'filter', $filter, $pages_url ) ); ?>"><?php esc_html_e( 'View all pages', 'oxilay' ); ?></a>
		<?php endif; ?>
	</div>
	<nav class="ox-tabs" aria-label="<?php esc_attr_e( 'Filter documents', 'oxilay' ); ?>">
		<?php foreach ( $filters as $key => $label ) : ?>
			<a href="<?php echo esc_url( oxilay_dashboard_url( $slug, $args + array( 'filter' => $key ) ) ); ?>" aria-current="<?php echo $filter === (string) $key ? 'page' : 'false'; ?>"><?php echo esc_html( $label . ( $all ? '' : ' ' . count( $recent[ $key ] ) ) ); ?></a>
		<?php endforeach; ?>
	</nav>
	<?php require OXILAY_DIR . '/views/admin-rows.php'; ?>
	<?php if ( $all ) : ?>
		<footer><a href="<?php echo esc_url( admin_url( 'edit.php?post_type=page' ) ); ?>"><?php esc_html_e( 'WordPress pages', 'oxilay' ); ?> ↗</a></footer>
	<?php endif; ?>
</section>
<?php if ( ! $all ) : ?>
	<nav class="ox-jump" aria-label="<?php esc_attr_e( 'Jump to', 'oxilay' ); ?>">
		<h2><?php esc_html_e( 'Jump to', 'oxilay' ); ?></h2>
		<a href="<?php echo esc_url( $pages_url ); ?>">
			<strong><?php esc_html_e( 'Pages', 'oxilay' ); ?></strong>
			<?php
			/* translators: %d: total number of pages. */
			echo esc_html( sprintf( _n( '%d page', '%d pages', $items->found_posts, 'oxilay' ), $items->found_posts ) );
			?>
		</a>
		<?php
		if ( $can_style ) :
			$theme_count = oxilay_admin_documents( true, '', '', 1, 1 )->found_posts;
			$published   = oxilay_admin_documents( true, 'published', '', 1, 1 )->found_posts;
			$values      = oxilay_design_values();
			?>
			<a href="<?php echo esc_url( oxilay_dashboard_url( 'oxilay-theme-builder' ) ); ?>">
				<strong><?php esc_html_e( 'Theme Builder', 'oxilay' ); ?></strong>
				<?php
				/* translators: 1: all templates, 2: published templates. */
				echo esc_html( sprintf( _n( '%1$d template, %2$d published', '%1$d templates, %2$d published', $theme_count, 'oxilay' ), $theme_count, $published ) );
				?>
			</a>
			<a href="<?php echo esc_url( oxilay_dashboard_url( 'oxilay-site-settings' ) ); ?>">
				<strong><?php esc_html_e( 'Site Settings', 'oxilay' ); ?></strong>
				<?php esc_html_e( 'Colors, fonts, layout', 'oxilay' ); ?>
				<span class="ox-palette" aria-hidden="true">
					<?php foreach ( array( 'primary', 'secondary', 'text', 'accent' ) as $key ) : ?>
						<span style="background-color:<?php echo esc_attr( $values[ $key ] ); ?>"></span>
					<?php endforeach; ?>
				</span>
			</a>
		<?php endif; ?>
	</nav>
	</div>
<?php endif; ?>
