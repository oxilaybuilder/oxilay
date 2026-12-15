<?php
/**
 * Plugin Name: Oxilay
 * Description: Visual page and theme builder for WordPress with a Rust-powered document editor.
 * Version: 0.21.0
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: Oxilay
 * Text Domain: oxilay
 * License: GPL-2.0-or-later
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
if ( defined( 'OXILAY_DIR' ) ) {
	return;
}
define( 'OXILAY_DIR', __DIR__ );
define( 'OXILAY_URL', plugin_dir_url( __FILE__ ) );
const OXILAY_VERSION = '0.21.0';
foreach ( array( 'storage', 'icons', 'catalog', 'sdk', 'document', 'presets', 'design', 'render', 'theme', 'page', 'versions', 'api', 'dashboard', 'admin', 'frontend' ) as $oxilay_module ) {
	require_once OXILAY_DIR . "/includes/$oxilay_module.php";
}
