<?php
/**
 * In-memory provider for the real WP AI Client on disposable test sites only.
 *
 * @package Oxilay
 */

use WordPress\AiClient\AiClient;

defined( 'ABSPATH' ) || exit;
if ( ! defined( 'OXILAY_API_STUB' ) || true !== OXILAY_API_STUB || ! class_exists( AiClient::class ) ) {
	return;
}

require_once __DIR__ . '/class-oxilay-test-provider.php';
/**
 * Respond deterministically to test prompts.
 *
 * @param string $text  Request JSON.
 * @param bool   $image Whether a file was attached.
 * @return string
 * @throws RuntimeException Simulated failure.
 */
function oxilay_test_ai_reply( $text, $image ) {
	$request = json_decode( $text, true )['request'] ?? '';
	if ( 'Revise the title' === $request && 'Test navigation' === ( json_decode( $text, true )['previousDesign']['blocks'][0]['props']['text'] ?? null ) ) {
		$answer = '{"action":"build","location":"header","title":"New header","message":"Review header","blocks":[{"type":"heading","props":{"text":"Updated navigation"}}]}';
	} elseif ( 'Design a long page' === $request ) {
		$answer = '{"action":"build","title":"Long design","blocks":[{"type":"container","children":[{"type":"heading","props":{"text":"First section } ]"}}]},{"type":"container","children":[{"type":"text","props":{"text":"incomplete';
	} elseif ( ! empty( json_decode( $text, true )['completedSections'] ) && 'Design a long page' === json_decode( $text, true )['originalBrief'] ) {
		$answer = '{"action":"build","blocks":[{"type":"heading","props":{"text":"Last section"}}]}';
	} elseif ( 'Missing first section' === $request ) {
		$answer = '{"action":"build","blocks":[{"type":"container","children":[{"type":"heading","props":{"text":"Nested only"}}';
	} elseif ( 'Create the navigation' === $request ) {
		$answer = '{"action":"build","location":"header","title":"TestNav","message":"Review navigation","blocks":[{"type":"heading","props":{"text":"Test navigation"}}]}';
	} elseif ( 'Test quota' === $request ) {
		throw new RuntimeException( 'never-echo-provider-data' );
	} elseif ( 'Bad layout' === $request ) {
		$answer = '{"blocks":[{"type":"script"}]}';
	} elseif ( 'Design an intro' === $request ) {
		$answer = '{"message":"Review headline","blocks":[{"type":"container","style":{"desktop":{"root":{"normal":{"padding":"20px 12px","gap":18,"backdrop-filter":"blur(2px)"}}},"mobile":{"flexDirection":"column"}},"children":[{"type":"heading","props":{"text":"Assistant sample","level":"h2"},"style":{"desktop":{"title":{"normal":{"fontSize":32,"fontWeight":700,"color":"#112233"}}}}}]}]}';
	} elseif ( 'Suggest a layout' === $request ) {
		if ( ! $image || false !== strpos( $text, 'Studio Atlas' ) ) {
			throw new RuntimeException( 'Missing screenshot or unexpected context.' );
		}
		$answer = 'Use <strong>natural</strong> spacing';
	} else {
		$answer = 'OK';
	}
	return $answer;
}

AiClient::defaultRegistry()->registerProvider( Oxilay_Test_Provider::class );
