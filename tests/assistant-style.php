<?php
/**
 * Ask Oxilay style import and the strict MCP boundary. No provider or writes.
 *
 * @package Oxilay
 */

if ( 'cli' !== PHP_SAPI || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
require_once OXILAY_DIR . '/includes/mcp-tools.php';

/**
 * Assert a style round trip.
 *
 * @param bool   $ok Result.
 * @param string $description Test name.
 * @throws RuntimeException On a regression.
 */
function oxilay_test_style( $ok, $description ) {
	if ( ! $ok ) {
		throw new RuntimeException( esc_html( $description ) );
	}
}

/** Verify generated proposals and the sanitized output re-submitted by the editor. */
function oxilay_test_assistant_style() {
	$answer = <<<'JSON'
{"blocks":[{
 "type":"container","style":{
 "desktop":{"root":{"normal":{"padding":"24px 12px 4px","gap":"12px 18px","background":"#fff","border":"1px solid #222","boxShadow":"0 2px 6px rgba(0, 0, 0, 0.25)","backdrop-filter":"blur(5px)"}}},
 "tablet":{"padding":10},"mobile.root.normal":{"flexDirection":"column","gap":0},"unknown":{"color":"#eee"}},
 "children":[
 {"type":"heading","props":{"text":"Sample"},"style":{"fontSize":32,"font-weight":700,"lineHeight":1.5,"tablet.title.normal.font-size":"1.5rem","mobile":{"title":{"normal":{"color":"#456;display:none"}}}}},
 {"type":"button","props":{"text":"Go","url":"#contact"},"style":{"hover":{"backgroundColor":"rgb(1, 2, 3)"},"button":{"normal":{"background-image":"url(https://example.invalid/a)"}}}},
 {"type":"text","style":"malformed"}
 ]}]}
JSON;
	$blocks = json_decode( $answer, true )['blocks'];
	oxilay_test_style( is_wp_error( oxilay_mcp_layout( $blocks ) ), 'Strict MCP rejects invalid input' );
	oxilay_test_style( is_wp_error( oxilay_assistant_proposal( $answer, false ) ), 'Existing drafts use strict validation' );
	$preview = oxilay_assistant_proposal( $answer );
	oxilay_test_style( ! is_wp_error( $preview ) && 4 === $preview['elements'], 'Keep all four elements' );
	$json = wp_json_encode( $preview );
	oxilay_test_style( false === strpos( $json, 'example.invalid' ) && false === strpos( $json, 'display:none' ) && false === strpos( $json, 'blur(' ), 'Discard rejected CSS without reflecting its values' );
	$document  = json_decode( $json, true )['document'];
	$container = $document['blocks'][0];
	$desktop   = $container['style']['desktop']['root']['normal'];
	oxilay_test_style( '24px' === $desktop['padding-top'] && '4px' === $desktop['padding-bottom'] && '12px' === $desktop['padding-left'], 'Expand three-value spacing' );
	oxilay_test_style( '12px' === $desktop['row-gap'] && '18px' === $desktop['column-gap'] && '0 2px 6px #00000040' === $desktop['box-shadow'], 'Expand gaps and preserve alpha' );
	oxilay_test_style( '#fff' === $desktop['background-color'] && '#222' === $desktop['border-color'] && 'solid' === $desktop['border-style'], 'Map backgrounds and borders' );
	oxilay_test_style( '10px' === $container['style']['tablet']['root']['normal']['padding-right'] && 'column' === $container['style']['mobile']['root']['normal']['flex-direction'] && '0' === $container['style']['mobile']['root']['normal']['row-gap'], 'Responsive paths' );
	$title = $container['children'][0]['style'];
	$base  = $title['desktop']['title']['normal'];
	oxilay_test_style( '32px' === $base['font-size'] && '700' === $base['font-weight'] && '1.5' === $base['line-height'] && '1.5rem' === $title['tablet']['title']['normal']['font-size'], 'Heading type and units' );
	oxilay_test_style( '#010203' === $container['children'][1]['style']['desktop']['button']['hover']['background-color'], 'Button hover' );
	oxilay_test_style( 5 === count( $preview['skippedStyles'] ) && empty( $preview['notes'] ), 'Distinguish style warnings from media and links' );
	$saved = oxilay_mcp_layout( $document['blocks'] );
	oxilay_test_style( ! is_wp_error( $saved ) && wp_json_encode( $saved['document'] ) === wp_json_encode( $preview['document'] ), 'Strict save preserves the sanitized preview' );
	oxilay_test_style( is_wp_error( oxilay_assistant_proposal( '{"blocks":[{"type":"script"}]}' ) ), 'Reject unknown widgets' );
	$all = array();
	foreach ( array_keys( oxilay_catalog() ) as $type ) {
		$all[] = array(
			'type'  => $type,
			'style' => array( 'desktop' => array( 'root' => array( 'normal' => array( 'color' => 'var(--oxilay-primary)' ) ) ) ),
		);
	}
	$canonical = oxilay_assistant_proposal( wp_json_encode( array( 'blocks' => $all ) ) );
	oxilay_test_style( ! is_wp_error( $canonical ) && empty( $canonical['skippedStyles'] ), 'Canonical styles on all registered widgets' );
	foreach ( $canonical['document']['blocks'] as $node ) {
		oxilay_test_style( 'var(--oxilay-primary)' === $node['style']->desktop['root']['normal']['color'], 'Preserve global colors' );
	}
	echo 'Style checks passed for ' . count( $all ) . " widgets.\n";
}
oxilay_test_assistant_style();
