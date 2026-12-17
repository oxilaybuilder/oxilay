<?php
/**
 * Load only on a disposable WordPress test site via an MU plugin defining OXILAY_API_STUB.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
if ( ! defined( 'OXILAY_API_STUB' ) || true !== OXILAY_API_STUB ) {
	return;
}
add_filter(
	'pre_http_request',
	static function ( $pre, $args, $url ) {
		if ( preg_match( '#^http://127\.0\.0\.1:(3001|31415)/#', $url, $match ) ) {
			$base     = 'http://127.0.0.1:' . $match[1] . '/v1';
			$expected = '31415' === $match[1] ? 'Bearer fixture-desktop' : 'Bearer fixture-unified';
			$actual   = $args['headers']['Authorization'] ?? '';
			if ( 0 !== $args['redirection'] || $expected !== $actual ) {
				return new WP_Error( 'fixture', 'Unexpected local settings.' );
			}
			if ( 'GET' === $args['method'] && $base . '/models?available=true' === $url ) {
				$body = '{"data":[{"id":"local/chat"},{"id":"local/embedding"}]}';
			} elseif ( 'POST' === $args['method'] && $base . '/chat/completions' === $url && 'local/chat' === json_decode( $args['body'], true )['model'] ) {
				$body = '{"choices":[{"message":{"content":"Local gateway test passed"}}]}';
			} else {
				return new WP_Error( 'fixture', 'Unexpected loopback URL.' );
			}
			return array(
				'response' => array(
					'code'    => 200,
					'message' => 'OK',
				),
				'body'     => $body,
				'headers'  => array(),
				'cookies'  => array(),
			);
		}
		if ( 0 === strpos( $url, 'https://generativelanguage.googleapis.com/' ) ) {
			$key    = $args['headers']['x-goog-api-key'] ?? '';
			$prefix = 'https://generativelanguage.googleapis.com/v1beta/models';
			$status = 200;
			if ( 0 !== $args['redirection'] || empty( $args['reject_unsafe_urls'] ) || isset( $args['headers']['Authorization'] ) ) {
				return new WP_Error( 'test_failed', 'Unsafe Gemini setup request.' );
			}
			if ( 'POST' === $args['method'] && $prefix . '/gemini-4-hydrogen:generateContent' === $url && 'fixture-gemini' === $key ) {
				$payload = json_decode( $args['body'], true );
				$prompt  = json_decode( $payload['contents'][0]['parts'][0]['text'], true );
				if ( empty( $payload['systemInstruction']['parts'][0]['text'] ) || empty( $prompt['request'] ) ) {
					return new WP_Error( 'test_failed', 'Unexpected generation during setup.' );
				}
				if ( 240 !== (int) $args['timeout'] || 'LOW' !== $payload['generationConfig']['thinkingConfig']['thinkingLevel'] || 'application/json' !== $payload['generationConfig']['responseMimeType'] ) {
					return new WP_Error( 'test_failed', 'Incorrect generation settings.' );
				}
				if ( 'Slow' === $prompt['request'] ) {
					return new WP_Error( 'http_request_failed', 'cURL error 28: Operation timed out' );
				}
				if ( 'Busy' === $prompt['request'] ) {
					$status = 503;
					$json   = '{"error":{"message":"do-not-echo"}}';
				} else {
					$json = '{"candidates":[{"content":{"parts":[{"text":"ignore","thought":true},{"text":"Gemini "},{"text":"fixture reply"}]}}]}';
				}
			} elseif ( 'GET' !== $args['method'] || 0 !== strpos( $url, $prefix . '?pageSize=1000' ) || ! empty( $args['body'] ) ) {
				return new WP_Error( 'test_failed', 'Unexpected URL or model.' );
			} elseif ( 'fixture-timeout' === $key ) {
				return new WP_Error( 'http_request_failed', 'cURL error 28: Operation timed out' );
			} elseif ( 'fixture-gemini' === $key ) {
				static $attempts = 0;
				++$attempts;
				if ( 1 === $attempts ) {
					return new WP_Error( 'http_request_failed', 'cURL error 28: Operation timed out' );
				}
				$json = false === strpos( $url, 'pageToken=' ) ?
				'{"models":[{"name":"models/gemini-4-hydrogen","supportedGenerationMethods":["generateContent"]},{"name":"models/gemini-tts","supportedGenerationMethods":["generateContent"]},{"name":"models/embed","supportedGenerationMethods":["embedContent"]}],"nextPageToken":"fixture"}' :
				'{"models":[{"name":"models/gemini-fast","supportedGenerationMethods":["generateContent"]}]}';
			} else {
				$status = 400;
				$json   = '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}';
			}
			return array(
				'response' => array(
					'code'    => $status,
					'message' => 'Fixture',
				),
				'headers'  => array(),
				'body'     => $json,
				'cookies'  => array(),
			);
		}
		if ( 'https://api.openai.com/v1/chat/completions' === $url ) {
			$payload = json_decode( $args['body'], true );
			$prompt  = json_decode( $payload['messages'][1]['content'], true );
			$code    = $prompt['request'] ?? '';
			return array(
				'response' => array(
					'code'    => 429,
					'message' => 'Fixture',
				),
				'headers'  => array( 'retry-after' => '12' ),
				'body'     => wp_json_encode(
					array(
						'error' => array(
							'code'    => $code,
							'type'    => 'project_spend_limit_exceeded' === $code ? 'insufficient_quota' : 'test',
							'message' => 'never-echo-provider-data',
						),
					)
				),
				'cookies'  => array(),
			);
		}
		if ( in_array( $url, array( 'https://api.openai.com/v1/models', 'https://api.example.invalid/v1/models', 'https://api.anthropic.com/v1/models?limit=100' ), true ) ) {
			$valid = 'Bearer test-only-provider-key' === ( $args['headers']['Authorization'] ?? '' );
			$json  = '{"data":[{"id":"mock-model"}]}';
			if ( false !== strpos( $url, 'api.openai.com' ) ) {
				$json = '{"data":[{"id":"gpt-test"},{"id":"gpt-image-1"},{"id":"text-embedding-3-small"}]}';
			} elseif ( false !== strpos( $url, 'anthropic.com' ) ) {
				$valid = 'test-only-provider-key' === ( $args['headers']['x-api-key'] ?? '' ) && isset( $args['headers']['anthropic-version'] );
				$json  = '{"data":[{"id":"claude-test"}],"has_more":false}';
			}
			return array(
				'response' => array(
					'code'    => $valid ? 200 : 401,
					'message' => 'Fixture',
				),
				'headers'  => array(),
				'body'     => $json,
				'cookies'  => array(),
			);
		}
		if ( 'https://api.example.invalid/v1/chat/completions' !== $url ) {
			return $pre;
		}
		$body    = json_decode( $args['body'], true );
		$msg     = end( $body['messages'] )['content'];
		$text    = is_array( $msg ) ? $msg[0]['text'] : $msg;
		$request = json_decode( $text, true )['request'] ?? '';
		$status  = 200;
		$answer  = 'OK';
		if ( 'Bearer test-only-provider-key' !== $args['headers']['Authorization'] ) {
			$status = 401;
		} elseif ( 0 !== $args['redirection'] || empty( $args['reject_unsafe_urls'] ) || 'mock-model' !== $body['model'] ) {
			$status = 400;
		} elseif ( 'Revise the title' === $request && 'Test navigation' === ( json_decode( $text, true )['previousDesign']['blocks'][0]['props']['text'] ?? null ) ) {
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
			$status = 429;
		} elseif ( 'Bad layout' === $request ) {
			$answer = '{"blocks":[{"type":"script"}]}';
		} elseif ( 'Design an intro' === $request ) {
			$answer = '{"message":"Review headline","blocks":[{"type":"container","style":{"desktop":{"root":{"normal":{"padding":"20px 12px","gap":18,"backdrop-filter":"blur(2px)"}}},"mobile":{"flexDirection":"column"}},"children":[{"type":"heading","props":{"text":"Assistant sample","level":"h2"},"style":{"desktop":{"title":{"normal":{"fontSize":32,"fontWeight":700,"color":"#112233"}}}}}]}]}';
		} elseif ( 'Suggest a layout' === $request ) {
			if ( empty( $msg[1]['image_url']['url'] ) || false !== strpos( $text, 'Studio Atlas' ) ) {
				$status = 400;
			}
			$answer = 'Use <strong>natural</strong> spacing';
		} elseif ( 'Reply with OK.' !== $text ) {
			$status = 400;
		}
		return array(
			'response' => array(
				'code'    => $status,
				'message' => 'Test',
			),
			'headers'  => array(),
			'cookies'  => array(),
			'body'     => wp_json_encode( array( 'choices' => array( array( 'message' => array( 'content' => $answer ) ) ) ) ),
		);
	},
	10,
	3
);
