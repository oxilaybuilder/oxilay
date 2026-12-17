<?php
/**
 * Oxilay admin shell and contextual creation dialog.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
$oxilay_design = 'oxilay-site-settings' === $oxilay_slug;
$oxilay_create = $oxilay_templates ? __( 'New template', 'oxilay' ) : __( 'Create a page', 'oxilay' );
?>
<div class="wrap" id="oxilay-admin" data-theme="<?php echo esc_attr( oxilay_editor_theme() ); ?>">
	<header class="ox-brand">
		<a href="<?php echo esc_url( oxilay_dashboard_url() ); ?>" class="ox-wordmark">Oxilay<span aria-hidden="true">.</span></a>
		<nav class="ox-nav" aria-label="<?php esc_attr_e( 'Oxilay sections', 'oxilay' ); ?>">
			<?php foreach ( oxilay_admin_sections() as $oxilay_route => $oxilay_info ) : ?>
				<?php if ( current_user_can( $oxilay_info[1] ) ) : ?>
					<a href="<?php echo esc_url( oxilay_dashboard_url( $oxilay_route ) ); ?>" aria-current="<?php echo $oxilay_route === $oxilay_slug ? 'page' : 'false'; ?>"><?php echo esc_html( $oxilay_info[0] ); ?></a>
				<?php endif; ?>
			<?php endforeach; ?>
		</nav>
		<div class="ox-theme" role="group" aria-label="<?php esc_attr_e( 'Admin appearance', 'oxilay' ); ?>" data-nonce="<?php echo esc_attr( wp_create_nonce( 'oxilay_appearance' ) ); ?>">
			<?php
			$oxilay_modes = array(
				'light' => __( 'Light', 'oxilay' ),
				'dark'  => __( 'Dark', 'oxilay' ),
				'auto'  => __( 'System', 'oxilay' ),
			);
			foreach ( $oxilay_modes as $oxilay_key => $oxilay_label ) :
				?>
				<button type="button" data-mode="<?php echo esc_attr( $oxilay_key ); ?>" aria-pressed="<?php echo oxilay_editor_theme() === $oxilay_key ? 'true' : 'false'; ?>"><?php echo esc_html( $oxilay_label ); ?></button>
			<?php endforeach; ?>
		</div>
		<a class="ox-visit" href="<?php echo esc_url( home_url( '/' ) ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'View site', 'oxilay' ); ?> <span aria-hidden="true">↗</span></a>
	</header>
	<p class="ox-theme-error" role="alert" hidden><?php esc_html_e( 'Could not save your appearance. Try again.', 'oxilay' ); ?></p>
	<?php if ( $oxilay_all || $oxilay_templates ) : ?>
			<dialog aria-labelledby="ox-create-title" id="ox-create">
				<form action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" method="post">
					<?php wp_nonce_field( 'oxilay_create' ); ?>
					<input type="hidden" name="action" value="oxilay_create">
					<h2 id="ox-create-title"><?php echo esc_html( $oxilay_create ); ?></h2>
					<?php if ( $oxilay_templates ) : ?>
						<label><?php esc_html_e( 'Template type', 'oxilay' ); ?>
							<select name="location">
							<?php foreach ( oxilay_locations() as $oxilay_key => $oxilay_label ) : ?>
								<option value="<?php echo esc_attr( $oxilay_key ); ?>" <?php selected( $oxilay_filter, (string) $oxilay_key ); ?>><?php echo esc_html( $oxilay_label ); ?></option>
							<?php endforeach; ?>
							</select>
						</label>

					<?php endif; ?>
					<label><?php esc_html_e( 'Title', 'oxilay' ); ?><input required autofocus name="title" type="text" maxlength="200" pattern=".*\S.*"></label>
					<div class="ox-head">
						<button class="ox-btn" type="button" data-close><?php esc_html_e( 'Cancel', 'oxilay' ); ?></button>
						<button type="submit" class="ox-btn ox-primary"><?php esc_html_e( 'Create & edit', 'oxilay' ); ?></button>
					</div>
				</form>
			</dialog>
	<?php endif; ?>
	<div class="wp-header-end"></div>
	<?php if ( $oxilay_templates ) : ?>
		<dialog id="ox-confirm" aria-labelledby="ox-confirm-title">
			<form method="dialog">
				<h2 id="ox-confirm-title"><?php esc_html_e( 'Switch to draft', 'oxilay' ); ?></h2>
				<p></p>
				<div class="ox-head">
					<button type="submit" value="cancel" class="ox-btn" autofocus><?php esc_html_e( 'Cancel', 'oxilay' ); ?></button>
					<button type="submit" value="confirm" class="ox-btn ox-primary"><?php esc_html_e( 'Switch to draft', 'oxilay' ); ?></button>
				</div>
			</form>
		</dialog>
	<?php endif; ?>
	<?php
	if ( 'oxilay-mcp' === $oxilay_slug ) {
		oxilay_mcp_screen();
	} elseif ( 'oxilay-settings' === $oxilay_slug || 'oxilay-tools' === $oxilay_slug ) {
		require OXILAY_DIR . '/views/admin-system.php';
	} elseif ( $oxilay_design ) {
		require OXILAY_DIR . '/views/admin-design.php';
	} elseif ( $oxilay_templates ) {
		require OXILAY_DIR . '/views/admin-tree.php';
	} else {
		require OXILAY_DIR . '/views/admin-documents.php';
	}
	?>
	<div class="ox-foot">Oxilay <?php echo esc_html( OXILAY_VERSION ); ?></div>
</div>
