<?php
/**
 * Page library and dashboard activity.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

$oxilay_filters   = array(
	''        => $oxilay_all ? __( 'All pages', 'oxilay' ) : __( 'All', 'oxilay' ),
	'draft'   => __( 'Drafts', 'oxilay' ),
	'changes' => __( 'Unpublished changes', 'oxilay' ),
);
$oxilay_filter    = isset( $oxilay_filters[ $oxilay_filter ] ) ? $oxilay_filter : '';
$oxilay_args      = $oxilay_all ? array( 'view' => 'pages' ) : array();
$oxilay_pages_url = oxilay_dashboard_url( 'oxilay', array( 'view' => 'pages' ) );
if ( $oxilay_all ) {
	if ( $oxilay_search ) {
		$oxilay_args['ox_search'] = $oxilay_search;
	}
	$oxilay_items = oxilay_admin_documents( false, $oxilay_filter, $oxilay_search, $oxilay_number, 15 );
} else {
	$oxilay_items  = oxilay_admin_documents();
	$oxilay_recent = array_fill_keys( array_keys( $oxilay_filters ), array() );
	foreach ( $oxilay_items->posts as $oxilay_page_item ) {
		if ( ! oxilay_can_edit( $oxilay_page_item->ID ) ) {
			continue;
		}
		$oxilay_recent[''][] = $oxilay_page_item;
		if ( metadata_exists( 'post', $oxilay_page_item->ID, oxilay_meta_key( $oxilay_page_item->ID, '_oxilay_draft' ) ) ) {
			$oxilay_recent['changes'][] = $oxilay_page_item;
		} elseif ( in_array( $oxilay_page_item->post_status, array( 'draft', 'pending' ), true ) ) {
			$oxilay_recent['draft'][] = $oxilay_page_item;
		}
	}
	$oxilay_items->posts = $oxilay_recent[ $oxilay_filter ];
	$oxilay_summary      = $oxilay_recent[''] ? oxilay_recent_summary( count( $oxilay_recent['draft'] ), count( $oxilay_recent['changes'] ) ) : __( 'Create your first Oxilay page.', 'oxilay' );
	?>
	<div class="ox-intro">
		<time datetime="<?php echo esc_attr( wp_date( 'Y-m-d' ) ); ?>"><?php echo esc_html( wp_date( 'l, F j' ) ); ?></time>
		<h1><?php echo esc_html( $oxilay_summary ); ?></h1>
	</div>
	<div class="ox-workspace">
	<?php
}
?>
<section class="ox-documents">
	<div class="ox-head">
		<?php if ( $oxilay_all ) : ?>
			<h1><?php esc_html_e( 'Pages', 'oxilay' ); ?></h1>
			<div class="ox-actions">
				<form method="get" class="ox-search" role="search">
					<input type="hidden" name="page" value="oxilay">
					<input type="hidden" name="view" value="pages">
					<input type="hidden" name="filter" value="<?php echo esc_attr( $oxilay_filter ); ?>">
					<?php require OXILAY_DIR . '/views/admin-search.php'; ?>
				</form>
				<button type="button" class="ox-btn ox-primary" data-create><?php esc_html_e( 'Create draft', 'oxilay' ); ?></button>
			</div>
		<?php else : ?>
			<h2><?php esc_html_e( 'Recently edited', 'oxilay' ); ?></h2>
			<a class="ox-btn ox-primary" href="<?php echo esc_url( add_query_arg( 'filter', $oxilay_filter, $oxilay_pages_url ) ); ?>"><?php esc_html_e( 'View all pages', 'oxilay' ); ?></a>
		<?php endif; ?>
	</div>
	<nav class="ox-tabs" aria-label="<?php esc_attr_e( 'Filter documents', 'oxilay' ); ?>">
		<?php foreach ( $oxilay_filters as $oxilay_key => $oxilay_label ) : ?>
			<a href="<?php echo esc_url( oxilay_dashboard_url( $oxilay_slug, $oxilay_args + array( 'filter' => $oxilay_key ) ) ); ?>" aria-current="<?php echo $oxilay_filter === (string) $oxilay_key ? 'page' : 'false'; ?>"><?php echo esc_html( $oxilay_label . ( $oxilay_all ? '' : ' ' . count( $oxilay_recent[ $oxilay_key ] ) ) ); ?></a>
		<?php endforeach; ?>
	</nav>
	<?php require OXILAY_DIR . '/views/admin-rows.php'; ?>
	<?php if ( $oxilay_all ) : ?>
		<footer><a href="<?php echo esc_url( admin_url( 'edit.php?post_type=page' ) ); ?>"><?php esc_html_e( 'WordPress pages', 'oxilay' ); ?> ↗</a></footer>
	<?php endif; ?>
</section>
<?php if ( ! $oxilay_all ) : ?>
	<nav class="ox-jump" aria-label="<?php esc_attr_e( 'Jump to', 'oxilay' ); ?>">
		<h2><?php esc_html_e( 'Jump to', 'oxilay' ); ?></h2>
		<a href="<?php echo esc_url( $oxilay_pages_url ); ?>">
			<strong><?php esc_html_e( 'Pages', 'oxilay' ); ?></strong>
			<?php
			/* translators: %d: total number of pages. */
			echo esc_html( sprintf( _n( '%d page', '%d pages', $oxilay_items->found_posts, 'oxilay' ), $oxilay_items->found_posts ) );
			?>
		</a>
		<?php
		if ( $oxilay_can_style ) :
			$oxilay_theme_count = oxilay_admin_documents( true, '', '', 1, 1 )->found_posts;
			$oxilay_published   = oxilay_admin_documents( true, 'published', '', 1, 1 )->found_posts;
			$oxilay_values      = oxilay_design_values();
			?>
			<a href="<?php echo esc_url( oxilay_dashboard_url( 'oxilay-theme-builder' ) ); ?>">
				<strong><?php esc_html_e( 'Theme Builder', 'oxilay' ); ?></strong>
				<?php
				/* translators: 1: all templates, 2: published templates. */
				echo esc_html( sprintf( _n( '%1$d template, %2$d published', '%1$d templates, %2$d published', $oxilay_theme_count, 'oxilay' ), $oxilay_theme_count, $oxilay_published ) );
				?>
			</a>
			<a href="<?php echo esc_url( oxilay_dashboard_url( 'oxilay-site-settings' ) ); ?>">
				<strong><?php esc_html_e( 'Site Settings', 'oxilay' ); ?></strong>
				<?php esc_html_e( 'Colors, fonts, layout', 'oxilay' ); ?>
				<span class="ox-palette" aria-hidden="true">
					<?php foreach ( array( 'primary', 'secondary', 'text', 'accent' ) as $oxilay_key ) : ?>
						<span style="background-color:<?php echo esc_attr( $oxilay_values[ $oxilay_key ] ); ?>"></span>
					<?php endforeach; ?>
				</span>
			</a>
		<?php endif; ?>
	</nav>
	</div>
<?php endif; ?>
