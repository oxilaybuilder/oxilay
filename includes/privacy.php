<?php
/**
 * Personal preferences and integration credentials.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Keep existing main-site preferences and isolate subsites sharing a user table.
 *
 * @return string
 */
function oxilay_preference_prefix() {
	return ! is_multisite() || ( is_main_site() && is_main_network() ) ? '_oxilay_' : '_oxilay_site_' . get_current_blog_id() . '_';
}

/**
 * Find only preference keys belonging to this site. Never enumerate secrets.
 *
 * @param int $user_id WordPress user ID.
 * @return array
 */
function oxilay_preference_keys( $user_id ) {
	$pattern = '/^' . preg_quote( oxilay_preference_prefix(), '/' ) . '(?:editor_theme|ai_model|grid_\d+_(?:desktop|tablet|mobile))$/D';
	return preg_grep( $pattern, array_keys( get_user_meta( $user_id ) ) );
}

/**
 * Export non-secret settings. API keys, ciphertext, hashes and bearer IDs
 * must never be written into a downloadable export.
 *
 * @param string $email Confirmed account email.
 * @return array
 */
function oxilay_privacy_export( $email ) {
	$user   = get_user_by( 'email', $email );
	$result = array(
		'data' => array(),
		'done' => true,
	);
	if ( ! $user ) {
		return $result;
	}
	$values = array();
	foreach ( oxilay_preference_keys( $user->ID ) as $name ) {
		$values[ $name ] = get_user_meta( $user->ID, $name, true );
	}
	$profile = get_user_meta( $user->ID, oxilay_provider_meta(), true );
	if ( is_array( $profile ) ) {
		$values['Assistant'] = array_intersect_key( $profile, array_flip( array( 'url', 'model' ) ) );
	}
	$key = get_option( 'oxilay_mcp_key', array() );
	if ( (int) ( $key['owner'] ?? 0 ) === $user->ID ) {
		$values['MCP'] = array_intersect_key( $key, array_flip( array( 'scope', 'expires' ) ) );
		$last          = get_option( 'oxilay_mcp_last', array() );
		if ( isset( $last['id'] ) && $last['id'] === $key['id'] ) {
			$values['MCP activity'] = array_intersect_key( $last, array_flip( array( 'tool', 'time', 'recent' ) ) );
		}
	}
	if ( $values ) {
		$fields = array();
		foreach ( $values as $label => $value ) {
			$fields[] = array(
				'name'  => $label,
				'value' => esc_html( wp_json_encode( $value, JSON_UNESCAPED_SLASHES ) ),
			);
		}
		$result['data'][] = array(
			'group_id'    => 'oxilay',
			'group_label' => 'Oxilay',
			'item_id'     => 'oxilay-user-' . $user->ID,
			'data'        => $fields,
		);
	}
	return $result;
}

/**
 * Erase personal settings and revoke the connection only for its owner.
 *
 * @param string $email Confirmed account email.
 * @return array
 */
function oxilay_privacy_erase( $email ) {
	$user   = get_user_by( 'email', $email );
	$result = array(
		'items_removed'  => false,
		'items_retained' => false,
		'messages'       => array(),
		'done'           => true,
	);
	if ( ! $user ) {
		return $result;
	}
	$keys   = oxilay_preference_keys( $user->ID );
	$keys[] = oxilay_provider_meta();
	foreach ( $keys as $name ) {
		if ( delete_user_meta( $user->ID, $name ) ) {
			$result['items_removed'] = true;
		} elseif ( metadata_exists( 'user', $user->ID, $name ) ) {
			$result['items_retained'] = true;
		}
	}
	$key = get_option( 'oxilay_mcp_key', array() );
	if ( (int) ( $key['owner'] ?? 0 ) === $user->ID ) {
		foreach ( array( 'oxilay_mcp_last', 'oxilay_mcp_key' ) as $name ) {
			if ( delete_option( $name ) ) {
				$result['items_removed'] = true;
			} elseif ( false !== get_option( $name ) ) {
				$result['items_retained'] = true;
			}
		}
	}
	if ( $result['items_retained'] ) {
		$result['messages'][] = __( 'Some Oxilay settings could not be erased. Please retry.', 'oxilay' );
	}
	return $result;
}

add_filter(
	'wp_privacy_personal_data_exporters',
	static function ( $exporters ) {
		$exporters['oxilay'] = array(
			'exporter_friendly_name' => 'Oxilay',
			'callback'               => 'oxilay_privacy_export',
		);
		return $exporters;
	}
);
add_filter(
	'wp_privacy_personal_data_erasers',
	static function ( $erasers ) {
		$erasers['oxilay'] = array(
			'eraser_friendly_name' => 'Oxilay',
			'callback'             => 'oxilay_privacy_erase',
		);
		return $erasers;
	}
);
add_action(
	'admin_init',
	static function () {
		if ( function_exists( 'wp_add_privacy_policy_content' ) ) {
			wp_add_privacy_policy_content(
				'Oxilay',
				'<p>' . esc_html__( 'Oxilay remembers a visitor’s chosen color mode in browser storage. Remote fonts and embedded videos may share the visitor’s IP address and browser details with Google or Vimeo. Remove services you do not use from this notice.', 'oxilay' ) . '</p><p>' .
				esc_html__( 'Editors have personal layout preferences and local browser recovery data. Optional Assistant requests send prompts, page context and explicitly shared screen images through the WordPress AI Client to the site’s configured provider. WordPress manages its connector credentials. MCP clients can access content within their granted scope. Oxilay stores MCP access and last activity until revoked, erased or uninstalled. Site content and backups are managed separately.', 'oxilay' ) . '</p>'
			);
		}
	}
);
