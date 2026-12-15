<?php
/**
 * Front-end smoke tests on a disposable loopback installation.
 *
 * @package Oxilay
 */

if ( 'cli' !== PHP_SAPI || '1' !== getenv( 'OXILAY_DESIGN_TEST' ) || ! getenv( 'OXILAY_WP_LOAD' ) ) {
	exit( 1 );
}
require getenv( 'OXILAY_WP_LOAD' );
wp_set_current_user( 1 );
if ( '127.0.0.1' !== wp_parse_url( home_url(), PHP_URL_HOST ) || ! current_user_can( 'manage_options' ) ) {
	exit( 1 );
}
$ids    = array();
$create = static function ( $type, $fixture_title ) use ( &$ids ) {
	$fixture_id = wp_insert_post(
		array(
			'post_status'  => 'publish',
			'post_type'    => $type,
			'post_title'   => $fixture_title,
			'post_content' => 'Body of ' . $fixture_title,
		)
	);
	if ( ! $fixture_id ) {
		throw new RuntimeException( 'Fixture creation failed.' );
	}
	$ids[] = $fixture_id;
	return $fixture_id;
};
$check  = static function ( $url, $status, $matches ) {
	$response = wp_remote_get( $url, array( 'timeout' => 15 ) );
	if ( wp_remote_retrieve_response_code( $response ) !== $status ) {
		throw new RuntimeException( 'Unexpected HTTP status ' . intval( wp_remote_retrieve_response_code( $response ) ) );
	}
	foreach ( $matches as $needle => $count ) {
		$actual = substr_count( wp_remote_retrieve_body( $response ), $needle );
		if ( $actual !== $count ) {
			throw new RuntimeException( esc_html( $needle . ' found ' . $actual . ' times, expected ' . $count ) );
		}
	}
};
try {
	$excluded  = $create( 'page', 'Excluded fixture' );
	$page_id   = $create( 'page', 'Standard fixture' );
	$templates = array();
	foreach ( array( 'header', 'footer', 'single', '404' ) as $location ) {
		$fixture_id             = $create( 'oxilay_template', 'Oxilay fixture ' . $location );
		$templates[ $location ] = $fixture_id;
		$rules                  = oxilay_rules( $fixture_id );
		if ( 'header' === $location ) {
			$rules[] = array(
				'mode'   => 'exclude',
				'target' => 'entry',
				'id'     => $excluded,
			);
		}
		$blocks = array(
			array(
				'id'    => 'fixture-' . $location,
				'type'  => 'heading',
				'props' => array( 'text' => 'Oxilay-' . $location ),
			),
		);
		if ( 'single' === $location ) {
			$blocks[] = array(
				'id'   => 'title',
				'type' => 'post-title',
			);
			$blocks[] = array(
				'id'   => 'article',
				'type' => 'post-content',
			);
		}
		update_post_meta( $fixture_id, '_oxilay_location', $location );
		update_post_meta( $fixture_id, '_oxilay_rules', $rules );
		update_post_meta(
			$fixture_id,
			OXILAY_META_KEY,
			array(
				'version' => 2,
				'blocks'  => $blocks,
			)
		);
	}
	$parts = array(
		'Oxilay-header' => 1,
		'Oxilay-footer' => 1,
	);
	$check( get_permalink( $page_id ), 200, $parts + array( 'Body of Standard fixture' => 1 ) );
	$check(
		get_permalink( $excluded ),
		200,
		array(
			'Oxilay-header' => 0,
			'Oxilay-footer' => 1,
		)
	);
	foreach ( array( 'Alpha', 'Beta' ) as $suffix ) {
		$fixture_title = 'Oxilay article ' . $suffix;
		$article       = $create( 'post', $fixture_title );
		$check(
			get_permalink( $article ),
			200,
			$parts + array(
				'Oxilay-single'                       => 1,
				'Body of ' . $fixture_title           => 1,
				'data-part="title">' . $fixture_title => 1,
			)
		);
	}
	$check( home_url( '/?p=987654321' ), 404, $parts + array( 'Oxilay-404' => 1 ) );
	wp_update_post(
		array(
			'ID'          => $templates['footer'],
			'post_status' => 'draft',
		)
	);
	$check(
		get_permalink( $page_id ),
		200,
		array(
			'Oxilay-header' => 1,
			'Oxilay-footer' => 0,
		)
	);
	echo esc_html( get_stylesheet() ) . " passed header, footer, exclusions, two dynamic posts and HTTP 404.\n";
} finally {
	foreach ( $ids as $fixture_id ) {
		wp_delete_post( $fixture_id, true );
	}
}
