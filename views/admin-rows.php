<?php
/**
 * Shared actions for a single list or template branch.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$shown = 0;
foreach ( $items->posts as $item ) :
	$document_id = $item->ID;
	if ( ! oxilay_can_edit( $document_id ) ) {
		continue;
	}
	++$shown;
	$changed = metadata_exists( 'post', $document_id, oxilay_meta_key( $document_id, '_oxilay_draft' ) );
	$live    = 'publish' === $item->post_status;
	$label   = $changed ? __( 'Unpublished changes', 'oxilay' ) : get_post_status_object( $item->post_status )->label;
	$edited  = max( $item->post_modified, get_post_meta( $document_id, '_oxilay_edited_local', true ) );
	$name    = $item->post_title ? $item->post_title : __( 'Untitled', 'oxilay' );
	$url     = oxilay_edit_url( $document_id );
	?>
	<div class="ox-line ox-entry">

		<div class="ox-grow">
			<a class="ox-title" href="<?php echo esc_url( $url ); ?>"><?php echo esc_html( $name ); ?></a>
			<?php if ( $templates ) : ?>
				<p><?php echo esc_html( oxilay_admin_conditions( $document_id ) ); ?></p>
			<?php endif; ?>
		</div>
		<div><span class="ox-badge <?php echo $changed ? 'ox-warn' : ( $live ? 'ox-live' : 'ox-draft' ); ?>"><?php echo esc_html( $label ); ?></span></div>
		<span class="ox-meta"><?php echo esc_html( mysql2date( ( substr( $edited, 0, 4 ) === wp_date( 'Y' ) ? 'M j' : 'M j, Y' ) . ', ' . get_option( 'time_format' ), $edited ) ); ?></span>
		<div class="ox-actions">
			<?php if ( $live && $all ) : ?>
				<a class="ox-icon" target="_blank" rel="noopener" href="<?php echo esc_url( get_permalink( $document_id ) ); ?>" aria-label="<?php echo esc_attr( __( 'View', 'oxilay' ) . ' ' . $name ); ?>"><span class="dashicons dashicons-visibility"></span></a>
			<?php endif; ?>
			<a class="ox-btn" href="<?php echo esc_url( $url ); ?>" aria-label="<?php echo esc_attr( __( 'Edit with Oxilay', 'oxilay' ) . ' · ' . $name ); ?>"><?php esc_html_e( 'Edit', 'oxilay' ); ?></a>
			<?php if ( $all || $templates ) : ?>
				<a class="ox-icon" href="<?php echo esc_url( add_query_arg( 'panel', 'versions', $url ) ); ?>" aria-label="<?php echo esc_attr( __( 'Version history', 'oxilay' ) . ' · ' . $name ); ?>" title="<?php esc_attr_e( 'Version history', 'oxilay' ); ?>"><span class="dashicons dashicons-backup"></span></a>
			<?php endif; ?>
			<?php if ( $templates && $live ) : ?>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" data-confirm="<?php esc_attr_e( 'Switch this template to draft? It will stop appearing on the live site.', 'oxilay' ); ?>">
					<?php wp_nonce_field( 'oxilay_unpublish_' . $document_id ); ?>
					<input type="hidden" name="action" value="oxilay_unpublish_template">
					<input type="hidden" name="template_id" value="<?php echo absint( $document_id ); ?>">
					<button type="submit" class="ox-btn"><?php esc_html_e( 'Switch to draft', 'oxilay' ); ?></button>
				</form>
			<?php endif; ?>
		</div>
	</div>
<?php endforeach; ?>
<?php if ( ! $shown ) : ?>
	<p class="ox-empty"><?php echo $templates && ! $search ? esc_html__( 'No templates here yet. The active theme handles this location.', 'oxilay' ) : esc_html__( 'No matching documents.', 'oxilay' ); ?></p>
<?php endif; ?>
<?php if ( $templates && ! $filter && $items->max_num_pages > 1 ) : ?>
	<a href="<?php echo esc_url( oxilay_dashboard_url( $slug, $args + array( 'filter' => $location ) ) ); ?>"><?php esc_html_e( 'View all templates here', 'oxilay' ); ?> →</a>
<?php elseif ( ( $all || $templates ) && $items->max_num_pages > 1 ) : ?>
	<nav class="ox-pages" aria-label="<?php esc_attr_e( 'Document pages', 'oxilay' ); ?>">
		<?php
		$base = oxilay_dashboard_url(
			$slug,
			$args + array(
				'filter' => $filter,
				'paged'  => 987654321,
			)
		);
		echo wp_kses_post(
			paginate_links(
				array(
					'base'    => str_replace( '987654321', '%#%', $base ),
					'current' => $number,
					'total'   => $items->max_num_pages,
				)
			)
		);
		?>
	</nav>
<?php endif; ?>
