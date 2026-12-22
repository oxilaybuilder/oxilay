<?php
/**
 * Plugin Name: Oxilay
 * Description: Visual page and theme builder for WordPress with a Rust-powered document editor.
 * Version: 1.0.1
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: Oxilay
 * Text Domain: oxilay
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 *
 * Bundled resources (see THIRD-PARTY-NOTICES.txt):
 * - Oxilay code, logo and spinner: GPL-2.0-or-later.
 * - Rust standard library and WASM dependencies: MIT.
 * - Swiper: MIT. Font Awesome Free icons: CC BY 4.0, code: MIT.
 * - Google Fonts and IBM Plex font files: SIL OFL 1.1.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
if ( defined( 'OXILAY_DIR' ) ) {
	return;
}
define( 'OXILAY_DIR', __DIR__ );
define( 'OXILAY_URL', plugin_dir_url( __FILE__ ) );
const OXILAY_VERSION = '1.0.1';
/**
 * Use the release build when available. Allow unbuilt checkouts and WordPress debug mode.
 *
 * @param string $path Relative plugin path to an original stylesheet or script.
 * @return string
 */
function oxilay_asset_url( $path ) {
	if ( ! defined( 'SCRIPT_DEBUG' ) || ! SCRIPT_DEBUG ) {
		$minified = preg_replace( '/\.(js|css)$/D', '.min.$1', $path );
		if ( is_file( OXILAY_DIR . '/' . $minified ) ) {
			return OXILAY_URL . $minified;
		}
	}
	return OXILAY_URL . $path;
}

foreach ( array( 'storage', 'icons', 'catalog', 'sdk', 'document', 'presets', 'design', 'render', 'theme', 'page', 'versions', 'api', 'dashboard', 'mcp', 'mcp-setup', 'assistant-provider', 'assistant', 'admin', 'styles', 'privacy', 'frontend' ) as $oxilay_module ) {
	require_once OXILAY_DIR . "/includes/$oxilay_module.php";
}
