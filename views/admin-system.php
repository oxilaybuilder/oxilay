<?php
/**
 * Administrative preferences and on-demand, read-only diagnostics.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
?>
<h1><?php echo esc_html( $oxilay_title ); ?></h1>
<?php
if ( 'oxilay-settings' === $oxilay_slug ) :
	$oxilay_saved = oxilay_admin_route( 'saved' );
	if ( $oxilay_saved ) :
		?>
		<p role="status" class="ox-line"><?php echo 'yes' === $oxilay_saved ? esc_html__( 'Settings saved.', 'oxilay' ) : esc_html__( 'Check your settings. Some changes could not be saved.', 'oxilay' ); ?></p>
	<?php endif; ?>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
		<?php wp_nonce_field( 'oxilay_admin_settings' ); ?>
		<input type="hidden" name="action" value="oxilay_admin_settings">
		<div class="ox-columns">
			<section>
				<h2><?php esc_html_e( 'Builder access', 'oxilay' ); ?></h2>
				<p><?php esc_html_e( 'Allow these roles to use Oxilay on pages they can already edit. WordPress permissions still control publishing and site design.', 'oxilay' ); ?></p>
				<?php $oxilay_blocked = (array) get_option( 'oxilay_excluded_roles', array() ); ?>
				<?php foreach ( oxilay_dashboard_roles() as $oxilay_key => $oxilay_access_role ) : ?>
					<label class="ox-line"><input type="checkbox" name="allowed[]" value="<?php echo esc_attr( $oxilay_key ); ?>" <?php checked( ! in_array( $oxilay_key, $oxilay_blocked, true ) ); ?>><?php echo esc_html( translate_user_role( $oxilay_access_role['name'] ) ); ?></label>
				<?php endforeach; ?>
				<p><?php esc_html_e( 'Site administrators always retain access. For users with multiple roles, a blocked role takes priority.', 'oxilay' ); ?></p>
			</section>
			<section>
				<h2><?php esc_html_e( 'Your appearance', 'oxilay' ); ?></h2>
				<p><?php esc_html_e( 'Applies to your Oxilay dashboard and editor only.', 'oxilay' ); ?></p>
				<?php
				foreach ( $oxilay_modes as $oxilay_key => $oxilay_label ) :
					?>
					<label class="ox-line"><input type="radio" name="appearance" value="<?php echo esc_attr( $oxilay_key ); ?>" <?php checked( oxilay_editor_theme(), $oxilay_key ); ?>><?php echo esc_html( $oxilay_label ); ?></label>
				<?php endforeach; ?>
			</section>
		</div>
		<button class="ox-btn ox-primary ox-save" type="submit"><?php esc_html_e( 'Save settings', 'oxilay' ); ?></button>
	</form>
<?php else : ?>
	<div class="ox-columns">
		<section>
			<h2><?php esc_html_e( 'System information', 'oxilay' ); ?></h2>
			<?php
			$oxilay_system = array(
				'Oxilay'                              => OXILAY_VERSION,
				'WordPress'                           => get_bloginfo( 'version' ),
				'PHP'                                 => PHP_VERSION,
				__( 'Active theme', 'oxilay' )        => wp_get_theme()->get( 'Name' ),
				__( 'PHP memory limit', 'oxilay' )    => '-1' === ini_get( 'memory_limit' ) ? __( 'Unlimited', 'oxilay' ) : ini_get( 'memory_limit' ),
				__( 'Registered elements', 'oxilay' ) => count( oxilay_catalog() ),
			);
			foreach ( $oxilay_system as $oxilay_label => $oxilay_value ) :
				?>
				<div class="ox-line"><span class="ox-grow"><?php echo esc_html( $oxilay_label ); ?></span><?php echo esc_html( $oxilay_value ); ?></div>
			<?php endforeach; ?>
			<a class="ox-btn" href="<?php echo esc_url( admin_url( 'site-health.php' ) ); ?>"><?php esc_html_e( 'WordPress Site Health', 'oxilay' ); ?> ↗</a>
		</section>
		<div class="ox-stack">
			<section>
				<h2><?php esc_html_e( 'Editor diagnostics', 'oxilay' ); ?></h2>
				<p><?php esc_html_e( 'Test the REST API, editor files and WebAssembly in this browser.', 'oxilay' ); ?></p>
				<?php
				$oxilay_checks = array(
					'REST API'   => rest_url( 'oxilay/v1' ),
					'JavaScript' => oxilay_asset_url( 'assets/js/editor.js' ) . '?ver=' . OXILAY_VERSION,
					'CSS'        => oxilay_asset_url( 'assets/css/editor.css' ) . '?ver=' . OXILAY_VERSION,
					'WASM'       => OXILAY_URL . 'assets/wasm/oxilay_core.wasm?ver=' . OXILAY_VERSION,
				);
				foreach ( $oxilay_checks as $oxilay_label => $oxilay_url ) :
					?>
					<div class="ox-line"><span class="ox-grow"><?php echo esc_html( $oxilay_label ); ?></span><output data-check="<?php echo esc_attr( $oxilay_label ); ?>" data-url="<?php echo esc_url( $oxilay_url ); ?>">—</output></div>
				<?php endforeach; ?>
				<button type="button" class="ox-btn ox-primary" data-run data-pass="<?php esc_attr_e( 'Passed', 'oxilay' ); ?>" data-fail="<?php esc_attr_e( 'Check failed', 'oxilay' ); ?>" data-nonce="<?php echo esc_attr( wp_create_nonce( 'wp_rest' ) ); ?>"><?php esc_html_e( 'Run checks', 'oxilay' ); ?></button>
			</section>
			<section>
				<h2><?php esc_html_e( 'Version history', 'oxilay' ); ?></h2>
				<p><?php esc_html_e( 'Choose the history icon beside a document to review saved versions in the editor.', 'oxilay' ); ?></p>
				<a href="<?php echo esc_url( oxilay_dashboard_url( 'oxilay', array( 'view' => 'pages' ) ) ); ?>"><?php esc_html_e( 'Browse pages', 'oxilay' ); ?> →</a>
			</section>
		</div>
	</div>
<?php endif; ?>
