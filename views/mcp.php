<?php
/**
 * AI connection settings, rendered inside oxilay_mcp_screen().
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
?>
<main id="ox-mcp" data-nonce="<?php echo esc_attr( wp_create_nonce( 'oxilay_mcp_access' ) ); ?>">
	<header class="om-title">
		<div>
			<h1><?php esc_html_e( 'AI & MCP', 'oxilay' ); ?></h1>
			<p><?php esc_html_e( 'Connect an agent to this site or chat inside WordPress. You can use either on its own.', 'oxilay' ); ?></p>
			<nav class="om-jump" aria-label="<?php esc_attr_e( 'Connection shortcuts', 'oxilay' ); ?>">
				<a href="#om-setup"><?php esc_html_e( 'Connection guide', 'oxilay' ); ?> ↓</a>
				<a href="#om-chat"><?php esc_html_e( 'Assistant', 'oxilay' ); ?> ↓</a>
			</nav>
		</div>
		<span id="om-state" data-active="<?php echo $key ? 'yes' : 'no'; ?>"><?php echo $key ? esc_html__( 'MCP key active', 'oxilay' ) : esc_html__( 'No MCP key', 'oxilay' ); ?></span>
	</header>
	<div class="om-grid">
		<div>
			<section>
				<h2><?php esc_html_e( 'MCP access', 'oxilay' ); ?></h2>
				<p><?php esc_html_e( 'Add a Streamable HTTP server in your agent. Use this URL and your oxm_ key. For a bearer token field, paste the key alone.', 'oxilay' ); ?></p>
					<label for="om-endpoint"><?php esc_html_e( 'MCP server URL', 'oxilay' ); ?></label>
					<div class="om-copy">
						<input readonly id="om-endpoint" value="<?php echo esc_attr( rest_url( 'oxilay/v1/mcp' ) ); ?>">
						<button type="button" class="ox-btn" data-copy="om-endpoint"><?php esc_html_e( 'Copy URL', 'oxilay' ); ?></button>
					</div>
				<?php if ( ! oxilay_mcp_secure() ) : ?>
					<p role="alert"><?php esc_html_e( 'Use HTTPS to enable MCP. Local development is available on loopback only.', 'oxilay' ); ?></p>
				<?php endif; ?>
				<?php if ( ! $key ) : ?>
					<form id="om-create">
						<div class="om-fields">
							<label><?php esc_html_e( 'What can AI do?', 'oxilay' ); ?>
								<select id="om-scope" aria-describedby="om-access">
									<?php foreach ( $scopes as $oxilay_mcp_value => $oxilay_mcp_label ) : ?>
										<option value="<?php echo esc_attr( $oxilay_mcp_value ); ?>"><?php echo esc_html( $oxilay_mcp_label ); ?></option>
									<?php endforeach; ?>
								</select>
							</label>
							<label><?php esc_html_e( 'Key expires in', 'oxilay' ); ?>
								<select id="om-days">
									<?php foreach ( array( 7, 30, 90 ) as $oxilay_mcp_days ) : ?>
										<option value="<?php echo esc_attr( $oxilay_mcp_days ); ?>" <?php selected( 30, $oxilay_mcp_days ); ?>><?php echo esc_html( sprintf( /* translators: %d: lifetime. */ __( '%d days', 'oxilay' ), $oxilay_mcp_days ) ); ?></option>
									<?php endforeach; ?>
								</select>
							</label>
						</div>
						<div id="om-access" aria-live="polite">
							<p data-scope="new"><?php esc_html_e( 'Create and edit only unpublished drafts made with this key. Existing layouts stay private.', 'oxilay' ); ?></p>
							<p data-scope="read" hidden><?php esc_html_e( 'Read editable Oxilay pages and templates, including unpublished changes. No writes.', 'oxilay' ); ?></p>
							<p data-scope="draft" hidden><?php esc_html_e( 'Read and change existing drafts, create layouts and stage changes to published pages and templates.', 'oxilay' ); ?></p>
						</div>
						<p><?php esc_html_e( 'Every key can read site styles and search images. Only connect an assistant you trust with this data.', 'oxilay' ); ?></p>
						<button class="ox-btn ox-primary" type="submit" disabled data-enabled="<?php echo oxilay_mcp_secure() ? 'yes' : 'no'; ?>"><?php esc_html_e( 'Create access key', 'oxilay' ); ?></button>
					</form>
				<?php else : ?>
					<p><strong><?php echo esc_html( $scopes[ $scope ] ); ?></strong> · <?php echo esc_html( sprintf( /* translators: %s: expiry date. */ __( 'Expires %s', 'oxilay' ), wp_date( 'j M Y, H:i T', $key['expires'] ) ) ); ?></p>
					<p><?php esc_html_e( 'The secret was shown once. To change access or replace a lost key, revoke it and create another.', 'oxilay' ); ?></p>
					<?php if ( ( $last['id'] ?? '' ) === $key['id'] ) : ?>
						<p><?php esc_html_e( 'Last tool', 'oxilay' ); ?> <code><?php echo esc_html( $last['tool'] ); ?></code> · <?php echo esc_html( wp_date( 'j M, H:i', $last['time'] ) ); ?></p>
						<?php
						if ( ! empty( $last['recent'] ) ) :
							?>
							<details><summary><?php esc_html_e( 'Recent drafts', 'oxilay' ); ?></summary><?php foreach ( $last['recent'] ?? array() as $oxilay_mcp_recent_id ) : ?>
								<?php if ( oxilay_mcp_can_read( $oxilay_mcp_recent_id, $key ) ) : ?>
								<a class="om-recent" href="<?php echo esc_url( oxilay_edit_url( $oxilay_mcp_recent_id ) ); ?>"><span><?php echo esc_html( get_the_title( $oxilay_mcp_recent_id ) ); ?></span> <span><?php esc_html_e( 'Review draft', 'oxilay' ); ?> ↗</span></a>
							<?php endif; ?>
						<?php endforeach; ?></details><?php endif; ?>
					<?php endif; ?>
				<?php endif; ?>
				<div id="om-secret" hidden>
					<label for="om-key"><?php esc_html_e( 'Access key · shown once', 'oxilay' ); ?></label>
					<div class="om-copy">
						<input readonly type="password" id="om-key" autocomplete="off">
						<button type="button" class="ox-btn" data-copy="om-key"><?php esc_html_e( 'Copy key', 'oxilay' ); ?></button>
					</div>
					<p><?php esc_html_e( 'Store this in your client’s secret manager now. Never paste it into a chat or shared file.', 'oxilay' ); ?></p>
					<button type="button" class="ox-btn" id="om-test"><?php esc_html_e( 'Test connection', 'oxilay' ); ?></button>
					<button type="button" class="om-link" id="om-done"><?php esc_html_e( 'I saved my key', 'oxilay' ); ?></button>
				</div>
				<?php if ( $key ) : ?>
					<details id="om-check"><summary><?php esc_html_e( 'Test a saved MCP key', 'oxilay' ); ?></summary>
					<p><?php esc_html_e( 'Check the key used by your external agent. This test only lists available tools and clears the input.', 'oxilay' ); ?></p>
					<label for="om-check-key"><?php esc_html_e( 'MCP key', 'oxilay' ); ?></label>
					<div class="om-copy"><input id="om-check-key" autocomplete="off" type="password" placeholder="oxm_…" maxlength="80"><button type="button" id="om-check-button" class="ox-btn"><?php esc_html_e( 'Check key', 'oxilay' ); ?></button></div>
					<p role="status" id="om-check-result"></p>
					</details>
				<?php endif; ?>
				<button class="om-link" type="button" id="om-revoke" <?php echo $key ? '' : 'hidden'; ?>><?php esc_html_e( 'Revoke key', 'oxilay' ); ?></button>
				<dialog id="om-confirm" aria-labelledby="om-question">
					<form method="dialog">
						<h2 id="om-question"><?php esc_html_e( 'Disconnect this key?', 'oxilay' ); ?></h2>
						<p><?php esc_html_e( 'All clients using this key will lose access. Your drafts will stay in WordPress.', 'oxilay' ); ?></p>
						<div class="om-links">
							<button class="ox-btn" autofocus value="cancel"><?php esc_html_e( 'Cancel', 'oxilay' ); ?></button>
							<button class="ox-btn ox-primary" value="revoke"><?php esc_html_e( 'Disconnect', 'oxilay' ); ?></button>
						</div>
					</form>
				</dialog>
				<p role="status" id="om-result"></p>
			</section>
			<section id="om-setup" data-server="<?php echo esc_attr( 'oxilay-' . substr( hash( 'sha256', rest_url( 'oxilay/v1/mcp' ) ), 0, 12 ) ); ?>">
				<h2><?php esc_html_e( 'Connection guide', 'oxilay' ); ?></h2>
				<p><?php esc_html_e( 'Choose your app. Add this server only once. To verify, ask your agent to run oxilay_site.', 'oxilay' ); ?></p>
				<div class="om-clients" role="group" aria-label="<?php esc_attr_e( 'MCP client', 'oxilay' ); ?>">
					<button type="button" data-client="codex" aria-pressed="true">Codex</button>
					<button type="button" data-client="antigravity" aria-pressed="false">Antigravity</button>
					<button type="button" data-client="claude-code" aria-pressed="false">Claude Code</button>
					<button type="button" data-client="claude" aria-pressed="false">Claude Desktop</button>
					<button type="button" data-client="cursor" aria-pressed="false">Cursor</button>
					<button type="button" data-client="code" aria-pressed="false">VS Code</button>
					<button type="button" data-client="http" aria-pressed="false">HTTP</button>
				</div>
				<div id="om-panel">
					<p id="om-guide"></p>
					<div class="om-actions">
						<button class="ox-btn ox-primary" id="om-install" type="button" hidden></button>
						<a id="om-open" class="ox-btn ox-primary" hidden></a>
					</div>
					<p id="om-response" role="status"></p>
					<p id="om-ready"><?php esc_html_e( 'Create an access key above to get started.', 'oxilay' ); ?></p>
					<details id="om-verify" hidden><summary><?php esc_html_e( 'Check your agent connection', 'oxilay' ); ?></summary>
						<p><?php esc_html_e( 'After setup, send this message in your assistant. Refresh here to see the last tool used.', 'oxilay' ); ?></p>
						<div class="om-copy">
							<p id="om-ping"><?php esc_html_e( 'Call oxilay_site and report the site name, access level and widget count. Do not save changes.', 'oxilay' ); ?></p>
							<button type="button" data-copy="om-ping" class="ox-btn"><?php esc_html_e( 'Copy test prompt', 'oxilay' ); ?></button>
						</div>
					</details>
				</div>
				<details id="om-manual">
					<summary><?php esc_html_e( 'Manual configuration', 'oxilay' ); ?></summary>
					<p id="om-instructions"></p>
					<pre id="om-config" tabindex="0" dir="ltr"></pre>
					<button type="button" class="ox-btn" data-copy="om-config"><?php esc_html_e( 'Copy configuration', 'oxilay' ); ?></button>
				</details>
				<dialog id="om-local" aria-labelledby="om-local-title">
					<h2 id="om-local-title"></h2>
					<p id="om-file-hint"></p>
					<code id="om-path" dir="ltr"></code>
					<p><?php esc_html_e( 'Choose your personal file on this computer. Its contents are processed in this tab. Oxilay adds its own server and keeps other entries.', 'oxilay' ); ?></p>
					<label for="om-auth"><?php esc_html_e( 'How should the app get your key?', 'oxilay' ); ?></label>
					<select id="om-auth">
						<option value="local"><?php esc_html_e( 'Save the key in my private configuration file', 'oxilay' ); ?></option>
						<option value="env"><?php esc_html_e( 'Use my OXILAY_MCP_KEY environment variable', 'oxilay' ); ?></option>
					</select>
					<div id="om-private">
						<p><?php esc_html_e( 'The file will contain your access key in plain text. Only use a private user profile. Never select a shared or project file.', 'oxilay' ); ?></p>
						<label id="om-existing" for="om-provided"><?php esc_html_e( 'Paste your saved Oxilay key', 'oxilay' ); ?>
							<input id="om-provided" type="password" maxlength="68" autocomplete="off" spellcheck="false">
						</label>
					</div>
					<p id="om-env" hidden><?php esc_html_e( 'Set OXILAY_MCP_KEY in the environment that starts the app. Only the variable name is saved.', 'oxilay' ); ?></p>
					<p id="om-error" role="alert"></p>
					<div class="om-actions">
						<button type="button" class="om-link" id="om-new-file" hidden><?php esc_html_e( 'Create new file', 'oxilay' ); ?></button>
						<button type="button" class="ox-btn" id="om-cancel"><?php esc_html_e( 'Cancel', 'oxilay' ); ?></button>
						<button type="button" class="ox-btn ox-primary" id="om-pick"><?php esc_html_e( 'Select file & add server', 'oxilay' ); ?></button>
					</div>
				</dialog>
			</section>
		</div>
		<div>
			<section id="om-chat">
				<h2><?php esc_html_e( 'Assistant', 'oxilay' ); ?></h2>
				<?php if ( oxilay_assistant_allowed() ) : ?>
					<?php $oxilay_profile = oxilay_provider_public( oxilay_provider_profile() ); ?>
					<p><?php esc_html_e( 'Save a model to show Assistant in the admin and editor headers. Ask questions, find pages or create page and theme template drafts in one conversation.', 'oxilay' ); ?></p>
					<form id="om-api" autocomplete="off" method="post">
						<div class="om-clients" role="group" aria-label="<?php esc_attr_e( 'API provider', 'oxilay' ); ?>">
							<?php foreach ( oxilay_provider_presets() as $oxilay_label => $oxilay_preset ) : ?>
								<button type="button" data-url="<?php echo esc_url( $oxilay_preset['url'] ); ?>" data-keys="<?php echo esc_url( $oxilay_preset['keys'] ); ?>"><?php echo esc_html( $oxilay_label ); ?></button>
							<?php endforeach; ?>
							<button type="button" data-url=""><?php esc_html_e( 'Custom', 'oxilay' ); ?></button>
						</div>
						<label for="om-api-url"><?php esc_html_e( 'API URL', 'oxilay' ); ?></label>
						<input type="url" id="om-api-url" dir="ltr" required maxlength="512" placeholder="https://api.example.com/v1" value="<?php echo esc_attr( $oxilay_profile['url'] ?? 'https://api.openai.com/v1' ); ?>">
						<div class="om-api-caption">
							<label for="om-api-key"><?php esc_html_e( 'Provider API key', 'oxilay' ); ?></label>
							<a id="om-api-link" target="_blank" rel="noopener noreferrer" hidden><?php esc_html_e( 'Get API key', 'oxilay' ); ?> ↗</a>
						</div>
						<input type="password" id="om-api-key" dir="ltr" autocomplete="new-password" maxlength="2048" required>
						<p id="om-freellm-info" data-urls="<?php echo esc_attr( oxilay_freellmapi_local() ? implode( ' ', OXILAY_FREELLMAPI_LOCAL ) : '' ); ?>" hidden><?php esc_html_e( 'Paste the unified API key from Keys in FreeLLMAPI. Your gateway may forward requests to its configured providers.', 'oxilay' ); ?></p>
						<p id="om-openai-info" hidden>
							<?php esc_html_e( 'OpenAI API usage is billed separately from ChatGPT. Loading models verifies your key, but does not check your available quota.', 'oxilay' ); ?>
							<a href="https://platform.openai.com/settings/organization/billing" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'API billing', 'oxilay' ); ?> ↗</a>
							<a href="https://platform.openai.com/settings/organization/limits" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'API limits', 'oxilay' ); ?> ↗</a>
						</p>
						<div id="om-api-options" hidden>
							<div class="om-api-caption">
								<label for="om-model" id="om-model-label"><?php esc_html_e( 'Chat model', 'oxilay' ); ?></label>
								<button type="button" id="om-refresh" class="om-link"><?php esc_html_e( 'Refresh models', 'oxilay' ); ?></button>
							</div>
							<select id="om-model" dir="ltr" disabled></select>
							<input id="om-model-manual" dir="ltr" maxlength="150" hidden disabled>
							<p id="om-manual-hint" hidden><?php esc_html_e( 'This custom server has no model list. Enter a model ID. Saving sends one short test prompt.', 'oxilay' ); ?></p>
						</div>
						<p id="om-api-hint"><?php esc_html_e( 'Connect to load chat models. Choose one to save your encrypted key. Chat usage may incur charges.', 'oxilay' ); ?></p>
						<div class="om-actions">
							<button type="submit" id="om-api-save" class="ox-btn ox-primary" disabled><?php esc_html_e( 'Connect', 'oxilay' ); ?></button>
							<button type="button" class="ox-btn" id="om-ask" hidden><?php esc_html_e( 'Open assistant', 'oxilay' ); ?></button>
							<button type="button" class="om-link" id="om-disconnect" hidden><?php esc_html_e( 'Disconnect', 'oxilay' ); ?></button>
						</div>
						<p id="om-provider" role="status"></p>
					</form>
				<?php else : ?>
					<p><?php esc_html_e( 'Use an administrator account with editor access on HTTPS or localhost.', 'oxilay' ); ?></p>
				<?php endif; ?>
				<details>
					<summary><?php esc_html_e( 'What does the assistant see?', 'oxilay' ); ?></summary>
					<p><?php esc_html_e( 'AI requests share your prompt, recent conversation, last AI layout, editor context, widget fields and four brand colors. Selecting Use layout copies the content locally. Attach screen captures one image. With continuous preview enabled, each Send attaches the current frame. Close the panel to stop. Hide passwords and private data first. Nothing is published automatically.', 'oxilay' ); ?></p>
				</details>
			</section>
			<section>
				<h2><?php esc_html_e( 'Connection help', 'oxilay' ); ?></h2>
				<details>
					<summary><?php esc_html_e( 'Agent cannot find Oxilay', 'oxilay' ); ?></summary>
					<p><?php esc_html_e( 'Enable the server and refresh the tool list in your agent. For a local WordPress site, run the client on this computer. Remote sites require HTTPS.', 'oxilay' ); ?></p>
				</details>
				<details>
					<summary><?php esc_html_e( 'MCP error 401 or lost key', 'oxilay' ); ?></summary>
					<p><?php esc_html_e( 'Use one Authorization header with the value Bearer followed by a space and your oxm_ key. Do not add Bearer twice. If some calls work, check for two enabled profiles pointing to this URL. Keep the working profile and disable the outdated one. If all calls fail, check the expiry, Bearer header and server forwarding. Replace a lost key only as a last resort.', 'oxilay' ); ?></p>
				</details>
				<div class="om-links">
					<a href="<?php echo esc_url( oxilay_dashboard_url( 'oxilay', array( 'view' => 'pages' ) ) ); ?>"><?php esc_html_e( 'Pages', 'oxilay' ); ?> ↗</a>
					<a href="<?php echo esc_url( oxilay_dashboard_url( 'oxilay-theme-builder' ) ); ?>"><?php esc_html_e( 'Theme Builder', 'oxilay' ); ?> ↗</a>
				</div>
			</section>
		</div>
	</div>
</main>
