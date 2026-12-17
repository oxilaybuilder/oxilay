<?php
/**
 * Shared actions for a single list or template branch.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$oxilay_shown = 0;
foreach ( $oxilay_items->posts as $oxilay_item ) :
	$oxilay_document_id = $oxilay_item->ID;
	if ( ! oxilay_can_edit( $oxilay_document_id ) ) {
		continue;
	}
	++$oxilay_shown;
	$oxilay_changed = metadata_exists( 'post', $oxilay_document_id, oxilay_meta_key( $oxilay_document_id, '_oxilay_draft' ) );
	$oxilay_live    = 'publish' === $oxilay_item->post_status;
	$oxilay_label   = $oxilay_changed ? __( 'Unpublished changes', 'oxilay' ) : get_post_status_object( $oxilay_item->post_status )->label;
	$oxilay_edited  = max( $oxilay_item->post_modified, get_post_meta( $oxilay_document_id, '_oxilay_edited_local', true ) );
	$oxilay_name    = $oxilay_item->post_title ? $oxilay_item->post_title : __( 'Untitled', 'oxilay' );
	$oxilay_url     = oxilay_edit_url( $oxilay_document_id );
	?>
	<div class="ox-line ox-entry">

		<div class="ox-grow">
			<a class="ox-title" href="<?php echo esc_url( $oxilay_url ); ?>"><?php echo esc_html( $oxilay_name ); ?></a>
			<?php if ( $oxilay_templates ) : ?>
				<?php $oxilay_staged_rules = $oxilay_changed ? ( oxilay_meta( $oxilay_document_id, '_oxilay_draft' )['rules'] ?? null ) : null; ?>
<p data-rule-summary><?php echo esc_html( ( $oxilay_changed ? __( 'Draft · ', 'oxilay' ) : '' ) . oxilay_admin_conditions( $oxilay_document_id, $oxilay_staged_rules ) ); ?></p>
<button type="button" class="ox-rule-edit" aria-haspopup="dialog" data-conditions="<?php echo absint( $oxilay_document_id ); ?>"><?php echo '404' === (string) $oxilay_location ? esc_html__( 'View conditions', 'oxilay' ) : esc_html__( 'Edit conditions', 'oxilay' ); ?></button>
			<?php endif; ?>
		</div>
		<div><span class="ox-badge <?php echo $oxilay_changed ? 'ox-warn' : ( $oxilay_live ? 'ox-live' : 'ox-draft' ); ?>"><?php echo esc_html( $oxilay_label ); ?></span></div>
		<span class="ox-meta"><?php echo esc_html( mysql2date( ( substr( $oxilay_edited, 0, 4 ) === wp_date( 'Y' ) ? 'M j' : 'M j, Y' ) . ', ' . get_option( 'time_format' ), $oxilay_edited ) ); ?></span>
		<div class="ox-actions">
			<?php if ( $oxilay_live && $oxilay_all ) : ?>
				<a class="ox-icon" target="_blank" rel="noopener" href="<?php echo esc_url( get_permalink( $oxilay_document_id ) ); ?>" aria-label="<?php echo esc_attr( __( 'View', 'oxilay' ) . ' ' . $oxilay_name ); ?>"><span class="dashicons dashicons-visibility"></span></a>
			<?php endif; ?>
			<a class="ox-btn" href="<?php echo esc_url( $oxilay_url ); ?>" aria-label="<?php echo esc_attr( __( 'Edit with Oxilay', 'oxilay' ) . ' · ' . $oxilay_name ); ?>"><?php esc_html_e( 'Edit', 'oxilay' ); ?></a>
			<?php if ( $oxilay_all || $oxilay_templates ) : ?>
				<a class="ox-icon" href="<?php echo esc_url( add_query_arg( 'panel', 'versions', $oxilay_url ) ); ?>" aria-label="<?php echo esc_attr( __( 'Version history', 'oxilay' ) . ' · ' . $oxilay_name ); ?>" title="<?php esc_attr_e( 'Version history', 'oxilay' ); ?>"><span class="dashicons dashicons-backup"></span></a>
			<?php endif; ?>
			<?php if ( $oxilay_templates && $oxilay_live ) : ?>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" data-confirm="<?php esc_attr_e( 'Switch this template to draft? It will stop appearing on the live site.', 'oxilay' ); ?>">
					<?php wp_nonce_field( 'oxilay_unpublish_' . $oxilay_document_id ); ?>
					<input type="hidden" name="action" value="oxilay_unpublish_template">
					<input type="hidden" name="template_id" value="<?php echo absint( $oxilay_document_id ); ?>">
					<button type="submit" class="ox-btn"><?php esc_html_e( 'Switch to draft', 'oxilay' ); ?></button>
				</form>
			<?php endif; ?>
		</div>
	</div>
<?php endforeach; ?>
<?php if ( ! $oxilay_shown ) : ?>
	<p class="ox-empty"><?php echo $oxilay_templates && ! $oxilay_search ? esc_html__( 'No templates here yet. The active theme handles this location.', 'oxilay' ) : esc_html__( 'No matching documents.', 'oxilay' ); ?></p>
<?php endif; ?>
<?php if ( $oxilay_templates && ! $oxilay_filter && $oxilay_items->max_num_pages > 1 ) : ?>
	<a href="<?php echo esc_url( oxilay_dashboard_url( $oxilay_slug, $oxilay_args + array( 'filter' => $oxilay_location ) ) ); ?>"><?php esc_html_e( 'View all templates here', 'oxilay' ); ?> →</a>
<?php elseif ( ( $oxilay_all || $oxilay_templates ) && $oxilay_items->max_num_pages > 1 ) : ?>
	<nav class="ox-pages" aria-label="<?php esc_attr_e( 'Document pages', 'oxilay' ); ?>">
		<?php
		$oxilay_base = oxilay_dashboard_url(
			$oxilay_slug,
			$oxilay_args + array(
				'filter' => $oxilay_filter,
				'paged'  => 987654321,
			)
		);
		echo wp_kses_post(
			paginate_links(
				array(
					'base'    => str_replace( '987654321', '%#%', $oxilay_base ),
					'current' => $oxilay_number,
					'total'   => $oxilay_items->max_num_pages,
				)
			)
		);
		?>
	</nav>
<?php endif; ?>
