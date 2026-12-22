<?php
/**
 * In-memory provider for the real WP AI Client on disposable test sites only.
 *
 * @package Oxilay
 */

use WordPress\AiClient\Messages\DTO\MessagePart;
use WordPress\AiClient\Messages\DTO\ModelMessage;
use WordPress\AiClient\Providers\AbstractProvider;
use WordPress\AiClient\Providers\Contracts\ModelMetadataDirectoryInterface;
use WordPress\AiClient\Providers\Contracts\ProviderAvailabilityInterface;
use WordPress\AiClient\Providers\DTO\ProviderMetadata;
use WordPress\AiClient\Providers\Enums\ProviderTypeEnum;
use WordPress\AiClient\Providers\Models\Contracts\ModelInterface;
use WordPress\AiClient\Providers\Models\DTO\ModelConfig;
use WordPress\AiClient\Providers\Models\DTO\ModelMetadata;
use WordPress\AiClient\Providers\Models\DTO\SupportedOption;
use WordPress\AiClient\Providers\Models\Enums\CapabilityEnum;
use WordPress\AiClient\Providers\Models\Enums\OptionEnum;
use WordPress\AiClient\Providers\Models\TextGeneration\Contracts\TextGenerationModelInterface;
use WordPress\AiClient\Results\DTO\Candidate;
use WordPress\AiClient\Results\DTO\GenerativeAiResult;
use WordPress\AiClient\Results\DTO\TokenUsage;
use WordPress\AiClient\Results\Enums\FinishReasonEnum;

defined( 'ABSPATH' ) || exit;
// phpcs:disable WordPress.NamingConventions.ValidFunctionName, Squiz.Commenting.FunctionComment, Squiz.Commenting.VariableComment -- Test doubles implement the upstream PHP AI Client interfaces.

/**
 * Test provider. No network or credentials.
 */
final class Oxilay_Test_Provider extends AbstractProvider {
	protected static function createProviderMetadata(): ProviderMetadata {
		return new ProviderMetadata( 'oxilay-test', 'Oxilay test', ProviderTypeEnum::server() );
	}
	protected static function createProviderAvailability(): ProviderAvailabilityInterface {
		return new class() implements ProviderAvailabilityInterface {
			public function isConfigured(): bool {
				return true;
			}
		};
	}
	protected static function createModelMetadataDirectory(): ModelMetadataDirectoryInterface {
		return new class() implements ModelMetadataDirectoryInterface {
			public function listModelMetadata(): array {
				return array( $this->getModelMetadata( 'test' ), $this->getModelMetadata( 'missing' ) );
			}
			public function hasModelMetadata( string $id ): bool {
				return in_array( $id, array( 'test', 'missing' ), true );
			}
			public function getModelMetadata( string $id ): ModelMetadata {
				return new ModelMetadata( $id, 'Test', array( CapabilityEnum::textGeneration() ), array( new SupportedOption( OptionEnum::systemInstruction() ), new SupportedOption( OptionEnum::inputModalities() ), new SupportedOption( OptionEnum::outputModalities() ) ) );
			}
		};
	}
	protected static function createModel( ModelMetadata $model, ProviderMetadata $provider ): ModelInterface {
		return new class( $model, $provider ) implements ModelInterface, TextGenerationModelInterface {
			private $config;
			private $model;
			private $provider;

			public function __construct( $model, $provider ) {
				$this->model    = $model;
				$this->provider = $provider;
				$this->config   = new ModelConfig();
			}
			public function metadata(): ModelMetadata {
				return $this->model;
			}
			public function providerMetadata(): ProviderMetadata {
				return $this->provider;
			}
			public function setConfig( ModelConfig $config ): void {
				$this->config = $config;
			}
			public function getConfig(): ModelConfig {
				return $this->config;
			}
			public function generateTextResult( array $prompt ): GenerativeAiResult {
				$text  = '';
				$image = false;
				foreach ( $prompt as $message ) {
					foreach ( $message->getParts() as $part ) {
						$text .= $part->getText() ?? '';
						$image = $image || $part->getFile();
					}
				}
				if ( 'missing' === $this->model->getId() ) {
					throw new \WordPress\AiClient\Providers\Http\Exception\ClientException( 'never-echo-provider-data', 404 );
				}
				if ( 'Reply OK' !== $text && ! $this->config->getSystemInstruction() ) {
					throw new RuntimeException( 'Expected separate system instructions.' );
				}
				$answer    = oxilay_test_ai_reply( $text, $image );
				$candidate = new Candidate( new ModelMessage( array( new MessagePart( $answer ) ) ), FinishReasonEnum::stop() );
				return new GenerativeAiResult( 'test', array( $candidate ), new TokenUsage( 1, 1, 2 ), $this->provider, $this->model );
			}
		};
	}
}
// phpcs:enable
