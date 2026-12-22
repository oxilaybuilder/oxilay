<?php
/**
 * Delegate inference, model selection and credentials to WordPress.
 *
 * @package Oxilay
 */

use WordPress\AiClient\AiClient;
use WordPress\AiClient\Messages\Enums\ModalityEnum;
use WordPress\AiClient\Providers\Models\DTO\ModelRequirements;
use WordPress\AiClient\Providers\Models\DTO\RequiredOption;
use WordPress\AiClient\Providers\Models\Enums\CapabilityEnum;
use WordPress\AiClient\Providers\Models\Enums\OptionEnum;

defined( 'ABSPATH' ) || exit;

/**
 * Identify the retired per-user connection for cleanup only.
 *
 * @return string
 */
function oxilay_provider_meta() {
	return '_oxilay_assistant_api_' . get_current_blog_id();
}

/**
 * Filter WordPress provider metadata by Assistant input and output types.
 *
 * @param bool $image Require support for mixed text and images.
 * @return ModelRequirements
 */
function oxilay_ai_requirements( $image ) {
	$input = array( ModalityEnum::text() );
	if ( $image ) {
		$input[] = ModalityEnum::image();
	}
	return new ModelRequirements(
		array( CapabilityEnum::textGeneration() ),
		array(
			new RequiredOption( OptionEnum::systemInstruction(), 'Respond with JSON.' ),
			new RequiredOption( OptionEnum::inputModalities(), $input ),
			new RequiredOption( OptionEnum::outputModalities(), array( ModalityEnum::text() ) ),
		)
	);
}

/**
 * Only expose configured text models, never authentication or endpoint data.
 *
 * @return array
 */
function oxilay_ai_models() {
	$registry = AiClient::defaultRegistry();
	$text     = oxilay_ai_requirements( false );
	$vision   = oxilay_ai_requirements( true );
	$models   = array();
	foreach ( $registry->getRegisteredProviderIds() as $provider ) {
		try {
			$available = $registry->findProviderModelsMetadataForSupport( $provider, $text );
			foreach ( $available as $model ) {
				$id              = $model->getId();
				$code            = hash( 'sha256', $provider . "\n" . $id );
				$models[ $code ] = array(
					'provider' => $provider,
					'id'       => $id,
					'label'    => $provider . ' / ' . $id,
					'image'    => $vision->areMetBy( $model ),
				);
			}
		} catch ( Throwable $error ) {
			// One unavailable connector must not hide another provider.
			continue;
		}
	}
	return $models;
}

/**
 * Bind the preference and session to the current user and site.
 *
 * @param array  $status Current catalog and capability result.
 * @param string $choice Stored preference or empty for WordPress selection.
 * @return array
 */
function oxilay_ai_preference( $status, $choice ) {
	$status['selected'] = $choice;
	$status['revision'] = wp_create_nonce( 'oxilay_ai_client_' . get_current_blog_id() . '_' . $choice );
	if ( '' !== $choice && ! isset( $status['models'][ $choice ] ) ) {
		$status['state']   = 'missing';
		$status['model']   = '';
		$status['message'] = __( 'Your saved model is no longer listed. Choose another model and save it before sending a prompt.', 'oxilay' );
		return $status;
	}
	$status['state']   = 'ready';
	$status['model']   = $status['models'][ $choice ]['label'] ?? __( 'WordPress default', 'oxilay' );
	$status['message'] = __( 'WordPress AI Client lists compatible models. Test a model to confirm that it can generate a reply.', 'oxilay' );
	return $status;
}

/**
 * Probe core support without sending a generation request or reading API keys.
 *
 * @return array
 */
function oxilay_ai_status() {
	$status = array(
		'state'    => 'unsupported',
		'models'   => array(),
		'selected' => '',
		'model'    => '',
		'revision' => '',
		'message'  => __( 'Assistant requires WordPress 7.0 or later with the WordPress AI Client. You can still use the builder and MCP independently.', 'oxilay' ),
	);
	if ( ! function_exists( 'wp_ai_client_prompt' ) ) {
		return $status;
	}
	if ( function_exists( 'wp_supports_ai' ) && ! wp_supports_ai() ) {
		$status['state']   = 'disabled';
		$status['message'] = __( 'AI is disabled for this WordPress site. Ask your site administrator about the AI settings.', 'oxilay' );
		return $status;
	}
	$status['state']   = 'unavailable';
	$status['message'] = __( 'No compatible text model is available. Open Settings → Connectors, install or activate an AI provider and connect it there. Then return here to check availability.', 'oxilay' );
	try {
		$supported = wp_ai_client_prompt( 'Oxilay' )->using_system_instruction( 'Respond with JSON.' )->is_supported_for_text_generation();
		if ( true === $supported ) {
			$status['models'] = oxilay_ai_models();
			$choice           = get_user_meta( get_current_user_id(), oxilay_preference_prefix() . 'ai_model', true );
			return oxilay_ai_preference( $status, (string) $choice );
		}
	} catch ( Throwable $error ) {
		$status['message'] = __( 'WordPress could not check AI availability. Check your provider in Settings → Connectors.', 'oxilay' );
	}
	return $status;
}

/**
 * Classify core errors without exposing response bodies, prompts or keys.
 *
 * @param WP_Error $error Core client error.
 * @return WP_Error
 */
function oxilay_ai_error( $error ) {
	$data    = $error->get_error_data();
	$code    = is_array( $data ) ? (int) ( $data['status'] ?? 0 ) : 0;
	$kind    = $error->get_error_code();
	$message = $error->get_error_message();
	if ( 'prompt_prevented' === $kind || 'wpai_connector_not_approved' === $kind || false !== stripos( $message, 'has not been approved' ) ) {
		return new WP_Error( 'ai_blocked', __( 'WordPress blocked this request. Check site AI permissions and connector approvals for Oxilay.', 'oxilay' ), array( 'status' => 403 ) );
	}
	if ( in_array( $code, array( 404, 410 ), true ) ) {
		return new WP_Error( 'ai_model', __( 'The provider could not find the model for generation. Choose a different model in Oxilay → AI & MCP and test it.', 'oxilay' ), array( 'status' => 404 ) );
	}
	if ( 401 === $code || preg_match( '/API_KEY_INVALID|API key not valid/i', $message ) ) {
		return new WP_Error( 'ai_auth', __( 'The provider rejected the credentials. Reconnect the provider in Settings → Connectors.', 'oxilay' ), array( 'status' => 401 ) );
	}
	if ( 403 === $code ) {
		return new WP_Error( 'ai_permission', __( 'Access denied. Check connector permissions and whether this account can use the selected model.', 'oxilay' ), array( 'status' => 403 ) );
	}
	if ( 402 === $code || 429 === $code ) {
		return new WP_Error( 'provider_busy', __( 'The provider reported a billing, quota or rate limit. Check your plan or try again later.', 'oxilay' ), array( 'status' => $code ) );
	}
	if ( in_array( $code, array( 408, 504 ), true ) || preg_match( '/timed? out|timeout|cURL error 28/i', $message ) ) {
		return new WP_Error( 'provider_timeout', __( 'The WordPress AI request timed out. Try a smaller section or a faster model.', 'oxilay' ), array( 'status' => 504 ) );
	}
	if ( 'prompt_network_error' === $kind ) {
		return new WP_Error( 'ai_network', __( 'WordPress could not reach the provider. Check outbound HTTPS and the provider status.', 'oxilay' ), array( 'status' => 503 ) );
	}
	if ( 'prompt_token_limit_reached' === $kind || 413 === $code ) {
		return new WP_Error( 'ai_limit', __( 'The request or reply exceeded the model limit. Send a smaller section or detach large attachments.', 'oxilay' ), array( 'status' => 413 ) );
	}
	if ( 400 === $code || 422 === $code ) {
		return new WP_Error( 'ai_request', __( 'The model rejected the request. Check attachment support or try another text model.', 'oxilay' ), array( 'status' => 422 ) );
	}
	if ( 'prompt_upstream_server_error' === $kind || 503 === $code ) {
		return new WP_Error( 'ai_server', __( 'The AI service is temporarily unavailable. Try again later.', 'oxilay' ), array( 'status' => 503 ) );
	}
	return new WP_Error( 'ai_response', __( 'WordPress AI could not return a usable reply. Test the selected model in Oxilay → AI & MCP.', 'oxilay' ), array( 'status' => 502 ) );
}

/**
 * Run one generation. Only pass a model from the current server-side catalog.
 *
 * @param string $prompt User request or fixed connection test.
 * @param string $system Oxilay instructions.
 * @param string $image Validated JPEG data URL or an empty string.
 * @param array  $model Explicit model, or empty for WordPress selection.
 * @return string|WP_Error
 */
function oxilay_ai_generate( $prompt, $system, $image = '', $model = array() ) {
	if ( ! function_exists( 'wp_ai_client_prompt' ) ) {
		return new WP_Error( 'ai_unavailable', __( 'WordPress AI Client is unavailable.', 'oxilay' ), array( 'status' => 503 ) );
	}
	try {
		$builder = wp_ai_client_prompt( $prompt );
		if ( $model ) {
			$builder = $builder->using_model( AiClient::defaultRegistry()->getProviderModel( $model['provider'], $model['id'] ) );
		}
		if ( '' !== $system ) {
			$builder = $builder->using_system_instruction( $system );
		}
		if ( $image ) {
			$builder = $builder->with_file( $image, 'image/jpeg' );
			if ( ( $model && ! $model['image'] ) || true !== $builder->is_supported_for_text_generation() ) {
				return new WP_Error( 'ai_image', __( 'This model does not support the screenshot. Detach it or choose a vision model.', 'oxilay' ), array( 'status' => 422 ) );
			}
		}
		$answer = $builder->generate_text();
	} catch ( Throwable $error ) {
		return oxilay_ai_error( new WP_Error( 'ai_client', '', array( 'status' => $error->getCode() ) ) );
	}
	if ( is_wp_error( $answer ) ) {
		return oxilay_ai_error( $answer );
	}
	if ( ! is_string( $answer ) || '' === trim( $answer ) || strlen( $answer ) > 1048576 ) {
		return new WP_Error( 'ai_response', __( 'The model returned an empty or oversized reply. Try another model or a smaller request.', 'oxilay' ), array( 'status' => 502 ) );
	}
	return trim( $answer );
}

add_action(
	'admin_post_oxilay_remove_legacy_ai',
	static function () {
		if ( ! current_user_can( 'manage_options' ) || ! oxilay_builder_allowed() ) {
			wp_die( esc_html__( 'Access denied.', 'oxilay' ), '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'oxilay_remove_legacy_ai' );
		delete_user_meta( get_current_user_id(), oxilay_provider_meta() );
		wp_safe_redirect( oxilay_dashboard_url( 'oxilay-mcp' ) . '#om-chat' );
		exit;
	}
);
