<?php
/**
 * Remove service access only on explicit deletion. Preserve client designs.
 *
 * @package Oxilay
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

/**
 * Remove credentials for all accounts including former site members.
 */
function oxilay_uninstall_connections() {
	delete_option( 'oxilay_mcp_key' );
	delete_option( 'oxilay_mcp_last' );
	delete_metadata( 'user', 0, '_oxilay_assistant_api_' . get_current_blog_id(), '', true );
}

if ( is_multisite() ) {
	$oxilay_offset = 0;
	do {
		$oxilay_sites = get_sites(
			array(
				'fields' => 'ids',
				'number' => 100,
				'offset' => $oxilay_offset,
			)
		);
		foreach ( $oxilay_sites as $oxilay_site ) {
			switch_to_blog( $oxilay_site );
			try {
				oxilay_uninstall_connections();
			} finally {
				restore_current_blog();
			}
		}
		$oxilay_offset += 100;
		$oxilay_count   = count( $oxilay_sites );
	} while ( 100 === $oxilay_count );
} else {
	oxilay_uninstall_connections();
}
