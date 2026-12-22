# Oxilay 1.0.1

Public page, template and widget styles are now attached to the WordPress stylesheet queue. The private canvas keeps independent live updates. The release also escapes preview titles and excerpts and checks rich text at output.

Oxilay now uses menu position 58, just before Appearance in a standard installation. Subsites have separate layout guides and appearance preferences. Existing unscoped preferences stay on the main site. WordPress personal data tools support editor settings and optional connections. Uninstall removes legacy Assistant and MCP credentials while keeping authored content.

## Building the distribution

Use Node 22, npm, Python 3.11+, PHP CLI and Rust 1.100.1. Install the wasm32-unknown-unknown target. Run npm ci --ignore-scripts, python3 build-release.py --tag v1.0.1 and npm run check:assets. Check the SHA-256 file from inside dist. The install package is oxilay-1.0.1.zip. Keep the developer archive available with the release.

## Add-on rendering

PHP widget renderers own their HTML output. Escape plain strings with esc_html, attributes with esc_attr and links with esc_url at output. Use wp_kses with a specific allowlist for user HTML. Register assets with WordPress and declare their handles as dependencies. Oxilay preserves trusted PHP markup for embeds, forms, SVG and WordPress block directives. Control sanitization alone does not replace output escaping.

## Assistant setup

Assistant now requires the WordPress AI Client (WordPress 7.0+). Configure the provider under Settings → Connectors and check availability under Oxilay → AI & MCP. Existing direct keys are neither migrated nor used. Administrators may remove their legacy keys there. The builder and MCP remain independent of AI availability.

1. Sign in as a site administrator on HTTPS or localhost. In WordPress, go to **Settings → Connectors**. Install or activate a compatible provider and configure its connection. Review its pricing and privacy policy.
2. Open **Oxilay → AI & MCP → Check availability**. This checks text generation support without submitting a test prompt. If AI is disabled at site level, contact your site administrator. Screenshots require an image-capable model.
3. Choose a model in **Assistant model**. **Test connection** sends “Reply OK” once and may incur charges. **Save model** sets your own preference for this site. A missing model (404) may still be advertised by the provider. Choose a different model to test. After a failed chat request you can explicitly select a different model and click **Retry once**. This sends the same input and any attachments to that provider and leaves your saved model unchanged.
4. Select **Open assistant** or use **Assistant** in the header. Try “Draft a landing page with a hero and three services.” Review generated blocks before inserting or publishing them.
5. Use **Remove old Oxilay key** if you previously configured a direct connection. This removes only your legacy copy for this site. Revoke the original key with the provider if no longer needed. Manage current site credentials through WordPress.

### Testing the integration

On a disposable local WordPress 7.0+ installation, load the source tree’s `tests/provider-fixture.php` via an MU plugin after defining `OXILAY_API_STUB` as true. The in-memory provider exercises the core client without external requests. Set the environment variable `OXILAY_API_STUB=1` when running `tests/mcp.cjs` against that installation. The suite changes the test site's MCP key and drafts. Keep it isolated from production.
