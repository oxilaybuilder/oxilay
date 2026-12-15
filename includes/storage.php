<?php
/**
 * Oxilay Storage.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

const OXILAY_META_KEY       = '_oxilay_document';
const OXILAY_TEMPLATE_TYPES = array( 'oxilay_template', 'dcb_template' );
const OXILAY_LEGACY_META    = array(
	OXILAY_META_KEY    => '_rpb_document',
	'_oxilay_page'     => '_dcb_page',
	'_oxilay_location' => '_dcb_location',
	'_oxilay_rules'    => '_dcb_rules',
	'_oxilay_draft'    => '_dcb_draft',
);

// Resolve reads and writes to the same record so a rename cannot fork an existing draft.
/**
 * Resolve current or legacy metadata storage for a post.
 *
 * @param int    $id Post or template identifier.
 * @param string $key Field or registry key.
 * @return string
 */
function oxilay_meta_key( $id, $key ) {
	$legacy = OXILAY_LEGACY_META[ $key ] ?? null;
	if ( $legacy && ! metadata_exists( 'post', $id, $key ) && metadata_exists( 'post', $id, $legacy ) ) {
		return $legacy;
	}
	return $key;
}

/**
 * Read a document field through the compatibility layer.
 *
 * @param int    $id Post or template identifier.
 * @param string $key Field or registry key.
 * @return mixed
 */
function oxilay_meta( $id, $key ) {
	return get_post_meta( $id, oxilay_meta_key( $id, $key ), true );
}

/**
 * Determine whether the post has an Oxilay document.
 *
 * @param int $id Post or template identifier.
 * @return bool
 */
function oxilay_has_document( $id ) {
	return metadata_exists( 'post', $id, oxilay_meta_key( $id, OXILAY_META_KEY ) );
}
