<?php
/**
 * Per-administrator API connection for Assistant.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/** Only expose the local gateway on a local WordPress installation to a local visitor. */
function oxilay_freellmapi_local() {
	return in_array( wp_parse_url( home_url(), PHP_URL_HOST ), array( 'localhost', '127.0.0.1', '[::1]' ), true )
		&& in_array( $_SERVER['REMOTE_ADDR'] ?? '', array( '127.0.0.1', '::1' ), true );
}

const OXILAY_FREELLMAPI_BASE  = 'http://127.0.0.1:3001/v1';
const OXILAY_FREELLMAPI_LOCAL = array(
	'FreeLLMAPI Desktop' => 'http://127.0.0.1:31415/v1',
	'FreeLLMAPI Server'  => OXILAY_FREELLMAPI_BASE,
);

/**
 * Keep remote URL checks intact. The local transport can only call two fixed endpoints.
 *
 * @param string $url Provider endpoint.
 * @param array  $args HTTP options.
 */
function oxilay_provider_request( $url, $args ) {
	// Never forward authentication headers across redirects, including model discovery.
	$args['redirection'] = 0;
	if ( 0 === strpos( $url, 'https://' ) ) {
		return wp_safe_remote_request( $url, $args );
	}
	$routes = array(
		'GET'  => '/models?available=true',
		'POST' => '/chat/completions',
	);
	$method = $args['method'] ?? 'GET';
	$target = '';
	if ( isset( $routes[ $method ] ) && oxilay_freellmapi_local() ) {
		foreach ( OXILAY_FREELLMAPI_LOCAL as $base ) {
			if ( $base . $routes[ $method ] === $url ) {
				$target = $base . $routes[ $method ];
				break;
			}
		}
	}
	if ( ! $target ) {
		return new WP_Error( 'provider_local', __( 'FreeLLMAPI over HTTP requires WordPress and the gateway on the same computer. Use HTTPS for remote servers.', 'oxilay' ) );
	}
	$proxy = new WP_HTTP_Proxy();
	if ( $proxy->is_enabled() && $proxy->send_through_proxy( $url ) ) {
		return new WP_Error( 'provider_local', __( 'Exclude 127.0.0.1 from the WordPress HTTP proxy before connecting FreeLLMAPI.', 'oxilay' ) );
	}
	$response = wp_remote_request( $target, $args );
	if ( is_wp_error( $response ) && ! preg_match( '/curl error 28\b|timed? out|timeout/i', $response->get_error_message() ) ) {
		return new WP_Error(
			'provider_local',
			sprintf(
			/* translators: %d is the selected local FreeLLMAPI port. */
				__( 'FreeLLMAPI is not reachable on port %d. Start the gateway and check the API URL under Custom.', 'oxilay' ),
				wp_parse_url( $target, PHP_URL_PORT )
			)
		);
	}
	if ( 401 === wp_remote_retrieve_response_code( $response ) ) {
		return new WP_Error( 'provider_local', __( 'FreeLLMAPI rejected this key. Paste the unified API key from the Keys page of your local gateway.', 'oxilay' ) );
	}
	return $response;
}

/** Preset destinations. Models come from the provider after authentication. */
function oxilay_provider_presets() {
	return array(
		'OpenAI' => array(
			'url'  => 'https://api.openai.com/v1',
			'keys' => 'https://platform.openai.com/api-keys',
		),
		'Claude' => array(
			'url'  => 'https://api.anthropic.com/v1',
			'keys' => 'https://platform.claude.com/settings/keys',
		),
		'Gemini' => array(
			'url'  => 'https://generativelanguage.googleapis.com/v1beta/openai',
			'keys' => 'https://aistudio.google.com/apikey',
		),
	);
}

/** Keep credentials separate per site and administrator. */
function oxilay_provider_meta() {
	return '_oxilay_assistant_api_' . get_current_blog_id();
}

/** Retrieve only the current administrator's stored profile. */
function oxilay_provider_profile() {
	$profile = get_user_meta( get_current_user_id(), oxilay_provider_meta(), true );
	return is_array( $profile ) ? $profile : array();
}

/**
 * Return only the public connection settings to the browser.
 *
 * @param array $profile Encrypted settings.
 */
function oxilay_provider_public( $profile ) {
	return array_intersect_key( $profile, array_flip( array( 'url', 'model', 'revision' ) ) );
}

/**
 * Bind the encrypted credential to its destination. A change of site salts requires re-entry.
 *
 * @param string $url Normalized service address.
 */
function oxilay_provider_secret( $url ) {
	return hash_hmac( 'sha256', oxilay_provider_meta() . ':' . get_current_user_id() . ':' . $url, wp_salt( 'auth' ), true );
}

/**
 * Decrypt only for the original destination.
 *
 * @param array $profile Stored profile.
 */
function oxilay_provider_open( $profile ) {
	if ( ! is_string( $profile['url'] ?? null ) || ! $profile['url'] || oxilay_provider_base( $profile['url'] ) !== $profile['url'] || empty( $profile['cipher'] ) || ! function_exists( 'sodium_crypto_secretbox_open' ) || ! is_string( $profile['cipher'] ) || ! preg_match( '/^[a-f0-9]{82,8192}$/D', $profile['cipher'] ) || 0 !== strlen( $profile['cipher'] ) % 2 ) {
		return false;
	}
	$bytes = hex2bin( $profile['cipher'] );
	return sodium_crypto_secretbox_open( substr( $bytes, 24 ), substr( $bytes, 0, 24 ), oxilay_provider_secret( $profile['url'] ) );
}

/**
 * Accept public HTTPS or the fixed local FreeLLMAPI base. No tokens in URLs.
 *
 * @param string $raw Submitted URL.
 */
function oxilay_provider_base( $raw ) {
	$url = untrailingslashit( trim( $raw ) );
	if ( preg_match( '#^http://(?:localhost|127\.0\.0\.1):([0-9]{1,5})(?:/v1(?:/chat/completions|/models)?)?$#iD', $url, $parts ) ) {
		$base = 'http://127.0.0.1:' . $parts[1] . '/v1';
		return in_array( $base, OXILAY_FREELLMAPI_LOCAL, true ) && oxilay_freellmapi_local() ? $base : '';
	}
	$url = preg_replace( '#/chat/completions$#i', '', $url );
	if ( strlen( $url ) > 512 || ! preg_match( '#^https://([a-z0-9.-]+)(?::443)?(/[a-z0-9_./~-]*)?$#iD', $url, $parts ) || false !== strpos( $url, '..' ) ) {
		return '';
	}
	$host = strtolower( $parts[1] );
	if ( ! preg_match( '/\.[a-z]{2,}$/D', $host ) || preg_match( '/\.(local|internal|localhost)$/D', $host ) || ! filter_var( $host, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME ) ) {
		return '';
	}
	return 'https://' . $host . ( $parts[2] ?? '' );
}

/**
 * Translate transport failures without exposing raw network or provider messages.
 *
 * @param WP_Error $failure WordPress HTTP API error.
 */
function oxilay_provider_transport_error( $failure ) {
	$message = $failure->get_error_message();
	$code    = $failure->get_error_code();
	if ( 'provider_local' === $code ) {
		$failure->add_data( array( 'status' => 502 ) );
		return $failure;
	}
	if ( 'http_request_not_executed' === $code ) {
		return new WP_Error( 'provider_blocked', __( 'WordPress blocked this outbound request. Check the external HTTP allowlist for the provider host.', 'oxilay' ), array( 'status' => 502 ) );
	}
	if ( preg_match( '/curl error 28\b|timed? out|timeout/i', $message ) ) {
		return new WP_Error( 'provider_timeout', __( 'The provider did not respond in time. Check outbound HTTPS on the WordPress server and try again.', 'oxilay' ), array( 'status' => 504 ) );
	}
	if ( preg_match( '/curl error [56]\b|could not resolve|getaddrinfo/i', $message ) ) {
		return new WP_Error( 'provider_dns', __( 'The server could not resolve the provider hostname. Check the API URL and server DNS.', 'oxilay' ), array( 'status' => 502 ) );
	}
	if ( preg_match( '/curl error (35|51|60|77)\b|certificate|SSL|TLS/i', $message ) ) {
		return new WP_Error( 'provider_tls', __( 'The secure connection failed. Check the server clock and trusted HTTPS certificates.', 'oxilay' ), array( 'status' => 502 ) );
	}
	if ( preg_match( '/curl error 7\b|connection refused/i', $message ) ) {
		return new WP_Error( 'provider_connect', __( 'The server could not connect to the provider. Check outbound access to HTTPS port 443.', 'oxilay' ), array( 'status' => 502 ) );
	}
	return new WP_Error( 'provider_unreachable', __( 'WordPress could not reach the provider. Check the public HTTPS URL and server connection.', 'oxilay' ), array( 'status' => 502 ) );
}

/**
 * Map OpenAI's 429 reason to a safe next step. Do not echo upstream messages or IDs.
 *
 * @param array $response WordPress HTTP response.
 * @param array $error Provider error object.
 */
function oxilay_openai_limit( $response, $error ) {
	$code    = is_string( $error['code'] ?? null ) ? $error['code'] : '';
	$type    = $error['type'] ?? '';
	$billing = array(
		'credit_balance_exhausted'          => __( 'Your OpenAI API organization has no credits left. Check API billing with the organization owner.', 'oxilay' ),
		'organization_spend_limit_exceeded' => __( 'Your OpenAI organization reached its API spending limit. Check the organization limits.', 'oxilay' ),
		'project_spend_limit_exceeded'      => __( 'This OpenAI project reached its spending limit. Review the project settings with its owner.', 'oxilay' ),
		'api_key_spend_limit_exceeded'      => __( 'This OpenAI API key reached its spending limit. Review the key limit or wait for it to reset.', 'oxilay' ),
		'organization_usage_limit_exceeded' => __( 'Your OpenAI organization reached its API usage limit. Check the approved usage limit.', 'oxilay' ),
		'insufficient_quota'                => __( 'OpenAI reported insufficient API quota. Check API credits and spending limits. ChatGPT subscriptions are billed separately.', 'oxilay' ),
	);
	$rate    = in_array( $code, array( 'rate_limit_exceeded', 'slow_down' ), true );
	if ( ! isset( $billing[ $code ] ) && ! $rate && 'insufficient_quota' === $type ) {
		$code = 'insufficient_quota';
	}
	if ( isset( $billing[ $code ] ) ) {
		return new WP_Error(
			'openai_quota',
			$billing[ $code ],
			array(
				'status' => 429,
				'reason' => $code,
			)
		);
	}
	$wait = wp_remote_retrieve_header( $response, 'retry-after' );
	if ( $rate || 'rate_limit_error' === $type || 'rate_limit_exceeded' === $type ) {
		$message = __( 'OpenAI temporarily limited requests. Wait before resending, or shorten your prompt.', 'oxilay' );
		if ( is_string( $wait ) && preg_match( '/^[0-9]{1,7}$/D', $wait ) && (int) $wait > 0 ) {
			$message = sprintf(
				/* translators: %d is the delay in seconds provided by OpenAI. */
				_n( 'OpenAI rate limit reached. Wait at least %d second before resending.', 'OpenAI rate limit reached. Wait at least %d seconds before resending.', (int) $wait, 'oxilay' ),
				(int) $wait
			);
		}
		return new WP_Error( 'openai_rate', $message, array( 'status' => 429 ) );
	}
	return new WP_Error( 'openai_limit', __( 'OpenAI returned HTTP 429 without a specific reason. Check API billing and rate limits before resending.', 'oxilay' ), array( 'status' => 429 ) );
}

/**
 * Read provider JSON. Only known error categories may be sent to the browser.
 *
 * @param array|WP_Error $response HTTP result.
 * @param bool           $gemini   Request to the official Gemini host.
 * @param bool           $openai   Request to the official OpenAI API.
 */
function oxilay_provider_response( $response, $gemini, $openai = false ) {
	if ( is_wp_error( $response ) ) {
		return oxilay_provider_transport_error( $response );
	}
	$status = wp_remote_retrieve_response_code( $response );
	$data   = json_decode( wp_remote_retrieve_body( $response ), true );
	if ( 429 === $status && $openai ) {
		return oxilay_openai_limit( $response, is_array( $data['error'] ?? null ) ? $data['error'] : array() );
	}
	if ( 200 === $status ) {
		return is_array( $data ) ? $data : array();
	}
	if ( in_array( $status, array( 408, 504, 524 ), true ) ) {
		return new WP_Error( 'provider_timeout', sprintf( /* translators: %d: HTTP status. */ __( 'The provider timed out (HTTP %d). Try a smaller prompt or switch to a faster model in AI & MCP.', 'oxilay' ), $status ), array( 'status' => 504 ) );
	}
	if ( in_array( $status, array( 500, 502, 503, 529 ), true ) ) {
		return new WP_Error( 'provider_busy', sprintf( /* translators: %d: HTTP status. */ __( 'The provider is temporarily unavailable (HTTP %d). Try again later or select another model in AI & MCP.', 'oxilay' ), $status ), array( 'status' => 503 ) );
	}
	if ( $gemini ) {
		$reason = $data['error']['details'][0]['reason'] ?? '';
		if ( in_array( $reason, array( 'API_KEY_INVALID', 'API_KEY_EXPIRED' ), true ) || 401 === $status ) {
			return new WP_Error( 'gemini_key', __( 'Gemini rejected the API key. Copy a valid key from Google AI Studio without a Bearer prefix.', 'oxilay' ), array( 'status' => 400 ) );
		}
		if ( 403 === $status ) {
			return new WP_Error( 'gemini_permissions', __( 'Google denied access. Check the Gemini API project, model permissions and key restrictions for your WordPress server.', 'oxilay' ), array( 'status' => 403 ) );
		}
		if ( 404 === $status ) {
			return new WP_Error( 'gemini_model', __( 'Gemini could not find that model. Refresh the model list in AI & MCP and select another model.', 'oxilay' ), array( 'status' => 400 ) );
		}
	}
	$errors = array(
		400 => __( 'Check the model ID and its support for the requested input.', 'oxilay' ),
		401 => __( 'The provider rejected the API key (401). Use a provider key, not an Oxilay MCP key.', 'oxilay' ),
		403 => __( 'The provider denied access. Check your API permissions and model access.', 'oxilay' ),
		404 => __( 'Check the API base URL and model ID. The provider could not find this endpoint or model.', 'oxilay' ),
		429 => __( 'The provider reported a rate or usage limit. Check your API plan.', 'oxilay' ),
	);
	return new WP_Error( 'provider_error', $errors[ $status ] ?? sprintf( /* translators: %d: HTTP status. */ __( 'The provider returned HTTP %d. Check your provider API URL and model access.', 'oxilay' ), $status ), array( 'status' => 502 ) );
}

/**
 * Keep text generation models. Compatible servers do not always report modalities.
 *
 * @param string $id Model identifier.
 * @param string $kind Provider preset or custom.
 * @param array  $item Metadata from the provider.
 */
function oxilay_provider_chat_model( $id, $kind, $item ) {
	if ( ! is_string( $id ) || ! preg_match( '#^[a-zA-Z0-9][a-zA-Z0-9_./:@-]{0,149}$#D', $id ) ) {
		return false;
	}
	if ( 'Gemini' === $kind ) {
		$methods = $item['supportedGenerationMethods'] ?? array();
		if ( ! preg_match( '/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/D', $id ) || ! is_array( $methods ) || ! in_array( 'generateContent', $methods, true ) ) {
			return false;
		}
	}
	if ( 'OpenAI' === $kind && ! preg_match( '/^(?:gpt-|chatgpt-|o[0-9]|ft:)/i', $id ) ) {
		return false;
	}
	$outputs = $item['architecture']['output_modalities'] ?? $item['outputModalities'] ?? null;
	if ( is_array( $outputs ) && ! in_array( 'text', $outputs, true ) && ! in_array( 'TEXT', $outputs, true ) ) {
		return false;
	}
	return ! preg_match( '#(?:^|[-_/:.])(?:embeddings?|embed|tts|realtime|audio|image|imaging|vision-only|nano-banana|transcribe|moderation|rerank|robotics|customtools|computer-use|live|video|deep-research|codex|instruct|search-preview)(?:[-_/:.]|$)#i', $id );
}

/**
 * List model IDs using only the authenticated provider and fixed pagination paths.
 *
 * @param string $url Normalized API base.
 * @param string $secret Provider key.
 */
function oxilay_provider_models( $url, $secret ) {
	$kind = in_array( $url, OXILAY_FREELLMAPI_LOCAL, true ) ? 'FreeLLMAPI' : 'custom';
	foreach ( oxilay_provider_presets() as $name => $preset ) {
		if ( $preset['url'] === $url ) {
			$kind = $name;
			break;
		}
	}
	$gemini   = 'Gemini' === $kind;
	$claude   = 'Claude' === $kind;
	$endpoint = $url . ( 'FreeLLMAPI' === $kind ? '/models?available=true' : '/models' );
	$headers  = array( 'Authorization' => 'Bearer ' . $secret );
	if ( $gemini ) {
		$endpoint = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000';
		$headers  = array( 'x-goog-api-key' => $secret );
	} elseif ( $claude ) {
		$endpoint .= '?limit=100';
		$headers   = array(
			'x-api-key'         => $secret,
			'anthropic-version' => '2023-06-01',
		);
	}
	$args    = array(
		'headers'             => $headers + array( 'Accept' => 'application/json' ),
		'timeout'             => 10,
		'redirection'         => 0,
		'limit_response_size' => 2097152,
		'cookies'             => array(),
	);
	$models  = array();
	$next    = $endpoint;
	$retried = false;
	for ( $page = 0; $page < 10; ++$page ) {
		$response = oxilay_provider_request( $next, $args );
		if ( 'custom' === $kind && 0 === $page && in_array( wp_remote_retrieve_response_code( $response ), array( 404, 405, 501 ), true ) ) {
			// A compatible chat endpoint may lack a discovery API. Verify it before saving.
			return array();
		}
		$data = oxilay_provider_response( $response, $gemini, 'OpenAI' === $kind );
		if ( ! $retried && is_wp_error( $data ) && in_array( $data->get_error_code(), array( 'provider_timeout', 'provider_connect', 'provider_dns', 'provider_busy' ), true ) ) {
			$retried = true;
			usleep( 350000 );
			$data = oxilay_provider_response( oxilay_provider_request( $next, $args ), $gemini, 'OpenAI' === $kind );
		}
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		$items = $data[ $gemini ? 'models' : 'data' ] ?? null;
		if ( ! is_array( $items ) ) {
			return new WP_Error( 'models_format', __( 'No model list was returned. Check the provider API base URL.', 'oxilay' ), array( 'status' => 502 ) );
		}
		foreach ( $items as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}
			$id = $gemini ? ( $item['name'] ?? null ) : ( $item['id'] ?? null );
			if ( $gemini && is_string( $id ) ) {
				$id = preg_replace( '#^models/#', '', $id );
			}
			if ( oxilay_provider_chat_model( $id, $kind, $item ) && false === strpos( $id, $secret ) ) {
				$models[] = $id;
			}
		}
		$cursor = $gemini ? ( $data['nextPageToken'] ?? '' ) : '';
		if ( $claude && ! empty( $data['has_more'] ) ) {
			$cursor = $data['last_id'] ?? '';
		}
		if ( ! is_string( $cursor ) || '' === $cursor || strlen( $cursor ) > 4096 ) {
			break;
		}
		$next = $endpoint . ( $gemini ? '&pageToken=' : '&after_id=' ) . rawurlencode( $cursor );
	}
	if ( ! $models && 'FreeLLMAPI' === $kind ) {
		return new WP_Error( 'no_models', __( 'No available chat models. Connect a provider in FreeLLMAPI and refresh the model list.', 'oxilay' ), array( 'status' => 422 ) );
	}
	if ( ! $models ) {
		return new WP_Error( 'no_models', __( 'The provider returned no chat models for this key. Check model access in your provider account.', 'oxilay' ), array( 'status' => 422 ) );
	}
	$models = array_unique( $models );
	natcasesort( $models );
	return array_values( $models );
}

/**
 * Allow for slow generation independently of the short connection and discovery limits.
 * Never retry a generation request. The provider may already have processed it.
 *
 * @param string $url Validated destination.
 * @param array  $headers Authentication and content type.
 * @param array  $body Inference request.
 * @param bool   $gemini Whether to interpret native Gemini errors.
 * @param bool   $test Whether this is a short custom provider setup probe.
 */
function oxilay_provider_generate( $url, $headers, $body, $gemini, $test = false ) {
	$timeout  = $test ? 30 : 240;
	$start    = microtime( true );
	$response = oxilay_provider_request(
		$url,
		array(
			'method'              => 'POST',
			'headers'             => $headers,
			'body'                => wp_json_encode( $body ),
			'timeout'             => $timeout,
			'redirection'         => 0,
			'limit_response_size' => 2097152,
			'cookies'             => array(),
		)
	);
	$host     = wp_parse_url( $url, PHP_URL_HOST );
	$data     = oxilay_provider_response( $response, $gemini, 'api.openai.com' === $host );
	if ( ! $test && is_wp_error( $response ) && 'provider_timeout' === $data->get_error_code() ) {
		$seconds = max( 1, (int) round( microtime( true ) - $start ) );
		return new WP_Error(
			'provider_timeout',
			sprintf(
				/* translators: %d: seconds spent waiting for a model reply. */
				__( 'No reply after %d s. Try a faster model or ask for one section at a time. Your prompt was not resent.', 'oxilay' ),
				$seconds
			),
			array( 'status' => 504 )
		);
	}
	return $data;
}

/**
 * Use the native Gemini endpoint for the same model returned by models.list.
 *
 * @param array  $profile Saved Gemini profile.
 * @param string $secret Gemini key.
 * @param string $prompt Chat request.
 * @param string $system System instructions.
 * @param string $image Optional inline JPEG.
 */
function oxilay_gemini_generate( $profile, $secret, $prompt, $system, $image ) {
	$parts = array( array( 'text' => $prompt ) );
	if ( $image ) {
		$parts[] = array(
			'inlineData' => array(
				'mimeType' => 'image/jpeg',
				'data'     => substr( $image, strlen( 'data:image/jpeg;base64,' ) ),
			),
		);
	}
	$body = array(
		'contents' => array(
			array(
				'role'  => 'user',
				'parts' => $parts,
			),
		),
	);
	if ( $system ) {
		$body['generationConfig']['responseMimeType'] = 'application/json';
		$body['systemInstruction']                    = array( 'parts' => array( array( 'text' => $system ) ) );
	}
	// These models default to high thinking. Other model families have different options.
	if ( in_array( $profile['model'], array( 'gemini-4-hydrogen', 'gemini-4-neon' ), true ) ) {
		$body['generationConfig']['thinkingConfig'] = array( 'thinkingLevel' => 'LOW' );
	}
	$data = oxilay_provider_generate(
		'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode( $profile['model'] ) . ':generateContent',
		array(
			'x-goog-api-key' => $secret,
			'Content-Type'   => 'application/json',
		),
		$body,
		true
	);
	if ( is_wp_error( $data ) ) {
		return $data;
	}
	$candidate = $data['candidates'][0] ?? array();
	if ( ! empty( $data['promptFeedback']['blockReason'] ) || in_array( $candidate['finishReason'] ?? '', array( 'SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'RECITATION' ), true ) ) {
		return new WP_Error( 'gemini_blocked', __( 'Gemini declined this request. Try a different prompt or remove the attachment.', 'oxilay' ), array( 'status' => 422 ) );
	}
	$answer   = '';
	$segments = $candidate['content']['parts'] ?? array();
	if ( is_array( $segments ) ) {
		foreach ( $segments as $part ) {
			if ( empty( $part['thought'] ) && is_string( $part['text'] ?? null ) ) {
				$answer .= $part['text'];
			}
		}
	}
	if ( '' === trim( $answer ) || strlen( $answer ) > 1048576 || false !== strpos( $answer, $secret ) ) {
		return new WP_Error( 'gemini_output', __( 'Gemini returned no usable text. Try a shorter prompt or select a different chat model in AI & MCP.', 'oxilay' ), array( 'status' => 502 ) );
	}
	return trim( $answer );
}

/**
 * Submit a single request without forwarding credentials on redirects or returning upstream logs.
 *
 * @param array  $profile Destination and model.
 * @param string $secret API credential.
 * @param string $prompt User message.
 * @param string $system Oxilay instructions.
 * @param string $image Optional user-approved frame.
 */
function oxilay_provider_run( $profile, $secret, $prompt, $system = '', $image = '' ) {
	$url = $profile['url'];
	if ( ! $url || oxilay_provider_base( $url ) !== $url ) {
		return new WP_Error( 'provider_url', __( 'Use a public HTTPS API URL without a query string or embedded credentials.', 'oxilay' ), array( 'status' => 400 ) );
	}
	if ( oxilay_provider_presets()['Gemini']['url'] === $url ) {
		return oxilay_gemini_generate( $profile, $secret, $prompt, $system, $image );
	}
	$messages = array();
	if ( $system ) {
		$messages[] = array(
			'role'    => 'system',
			'content' => $system,
		);
	}
	$messages[] = array(
		'role'    => 'user',
		'content' => $image ? array(
			array(
				'type' => 'text',
				'text' => $prompt,
			),
			array(
				'type'      => 'image_url',
				'image_url' => array( 'url' => $image ),
			),
		) : $prompt,
	);
	$body       = array(
		'model'    => $profile['model'],
		'messages' => $messages,
	);
	if ( 'https://api.anthropic.com/v1' === $url ) {
		$body['max_tokens'] = $system ? 8192 : 64;
	}
	$data = oxilay_provider_generate(
		$url . '/chat/completions',
		array(
			'Authorization' => 'Bearer ' . $secret,
			'Content-Type'  => 'application/json',
		),
		$body,
		false,
		'' === $system
	);
	if ( is_wp_error( $data ) ) {
		return $data;
	}
	$answer = $data['choices'][0]['message']['content'] ?? null;
	if ( ! is_string( $answer ) || '' === trim( $answer ) || strlen( $answer ) > 1048576 || false !== strpos( $answer, $secret ) ) {
		return new WP_Error( 'provider_output', __( 'Expected a text reply from a Chat Completions endpoint. Check the URL and model.', 'oxilay' ), array( 'status' => 502 ) );
	}
	return trim( $answer );
}

/**
 * Test before replacing a working profile. Never reuse a secret for a different URL.
 *
 * @param array $data Settings from the authenticated administrator.
 */
function oxilay_provider_manage( $data ) {
	$profile = oxilay_provider_profile();
	$user    = get_current_user_id();
	if ( 'disconnect' === $data['action'] ) {
		if ( $profile && ! delete_user_meta( $user, oxilay_provider_meta() ) ) {
			return new WP_Error( 'provider_remove', __( 'Could not remove the saved connection.', 'oxilay' ), array( 'status' => 500 ) );
		}
		return array( 'provider' => array() );
	}
	if ( ! function_exists( 'sodium_crypto_secretbox' ) || ! function_exists( 'sodium_crypto_secretbox_open' ) ) {
		return new WP_Error( 'encryption', __( 'Enable PHP Sodium to save an encrypted API key.', 'oxilay' ), array( 'status' => 503 ) );
	}
	$url    = is_string( $data['url'] ?? null ) ? oxilay_provider_base( $data['url'] ) : '';
	$model  = is_string( $data['model'] ?? null ) ? trim( $data['model'] ) : '';
	$secret = is_string( $data['secret'] ?? null ) ? trim( $data['secret'] ) : '';
	if ( ! $url ) {
		if ( oxilay_freellmapi_local() ) {
			return new WP_Error( 'provider_url', __( 'Enter a public HTTPS API URL without query parameters. For local FreeLLMAPI, use http://127.0.0.1:31415 or http://127.0.0.1:3001 under Custom.', 'oxilay' ), array( 'status' => 400 ) );
		}
		return new WP_Error( 'provider_url', __( 'Enter a public HTTPS API URL. Local HTTP requires both WordPress and your browser to use localhost.', 'oxilay' ), array( 'status' => 400 ) );
	}
	if ( 'save' === $data['action'] && ! preg_match( '#^[a-zA-Z0-9][a-zA-Z0-9_./:@-]{0,149}$#D', $model ) ) {
		return new WP_Error( 'invalid_model', __( 'Choose a chat model or enter a valid model ID before saving.', 'oxilay' ), array( 'status' => 400 ) );
	}
	if ( '' === $secret && ( $profile['url'] ?? '' ) === $url ) {
		$secret = oxilay_provider_open( $profile );
	}
	if ( ! $secret || ! preg_match( '/^[!-~]{8,2048}$/D', $secret ) || 0 === strpos( $secret, 'oxm_' ) ) {
		return new WP_Error( 'invalid_secret', __( 'Paste a provider API key for this URL. An oxm_ key only connects an external agent.', 'oxilay' ), array( 'status' => 400 ) );
	}
	// Cache only model IDs for this account, exact destination and credential.
	$cache  = 'oxilay_models_' . hash_hmac( 'sha256', $secret, oxilay_provider_secret( $url ) );
	$models = 'save' === $data['action'] ? get_transient( $cache ) : false;
	if ( ! is_array( $models ) ) {
		$models = oxilay_provider_models( $url, $secret );
		if ( is_wp_error( $models ) ) {
			return $models;
		}
		set_transient( $cache, $models, 5 * MINUTE_IN_SECONDS );
	}
	if ( 'models' === $data['action'] ) {
		return array(
			'models' => $models,
			'manual' => empty( $models ),
		);
	}
	if ( $models && ! in_array( $model, $models, true ) ) {
		return new WP_Error( 'invalid_model', __( 'This model is not in your provider list. Refresh and choose an available model.', 'oxilay' ), array( 'status' => 400 ) );
	}
	$new = array(
		'url'      => $url,
		'model'    => $model,
		'revision' => wp_generate_uuid4(),
	);
	if ( ! $models ) {
		$test = oxilay_provider_run( $new, $secret, 'Reply with OK.' );
		if ( is_wp_error( $test ) ) {
			return $test;
		}
	}
	$nonce         = random_bytes( 24 );
	$new['cipher'] = bin2hex( $nonce . sodium_crypto_secretbox( $secret, $nonce, oxilay_provider_secret( $url ) ) );
	if ( ! update_user_meta( $user, oxilay_provider_meta(), $new ) ) {
		return new WP_Error( 'provider_save', __( 'The test passed but the connection could not be saved.', 'oxilay' ), array( 'status' => 500 ) );
	}
	return array( 'provider' => oxilay_provider_public( $new ) );
}
