=== Oxilay ===
Tags: page builder, theme builder, responsive, visual editor, flexbox
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Build WordPress pages and theme templates with a visual editor, responsive layout controls and light and dark color palettes.

== Description ==

Oxilay renders pages in PHP. The editor uses a bundled Rust/WebAssembly document engine with a JavaScript fallback. Site Settings and public theme templates require permission to edit theme options.

Start with a Flexbox container, drag in widgets and adjust spacing, type and colors for desktop, tablet and mobile. Use Structure to reorder items or move a widget between containers. Preview a page in a separate tab while editing.

* Theme Builder supports headers, footers, single posts and 404 pages with display conditions.
* Site Settings manages reusable colors and typography, including light and dark palettes.
* Keep changes to a published page in a draft until you are ready to publish.
* Use the editor without connecting any AI service or creating an external account.

Back up your database and files and test updates on a staging copy before using it for client work.

== AI-assisted drafting ==

In Oxilay > AI & MCP, choose either connection or use both.

* External agent. Copy the MCP server URL. Create an access key, save it privately and paste it in your agent’s bearer token field. For a manual HTTP header use Authorization with the value Bearer followed by a space and the key. See Connection guide for Codex, Antigravity, Claude Code, Claude Desktop, Cursor and VS Code. Add one server per site. Verify with oxilay_site. The guided Codex and Cursor installers can store a key in plain text in your personal file or reference an environment variable. Never commit a secret to a project.
* Assistant. Select a provider, confirm its HTTPS API URL, paste a provider API key and choose Connect. Select a chat model from your provider and choose Save model. Open Assistant in the header to ask questions, find pages and templates, or create and revise drafts without leaving WordPress. Custom services without a model list require a model ID. Review and publish changes yourself. Requires PHP Sodium to store the key and HTTPS outside local loopback.

== Installation ==

1. Upload oxilay.zip using Plugins > Add Plugin > Upload Plugin.
2. Activate Oxilay.
3. Open Pages and select Edit with Oxilay.

== Frequently Asked Questions ==

= Can I build a page without Rust on my server? =

Yes. WordPress renders the public page in PHP. The editor uses the bundled WebAssembly module in the browser and falls back to JavaScript if it cannot load.

= How can I check a page before publishing? =

Use Save draft and open Preview. For a published page, the live layout stays in place until you publish the changes. Check the active theme and the selected page layout if the theme adds a title or navigation.

= What should I do before an update? =

Keep a copy of the previous plugin ZIP and back up the database and files together. Test the update on a staging copy. To roll back, restore the matching files and database from your backup. Review any changes made since that backup first.

= Can I avoid sending data to external services? =

Leave Assistant and MCP disconnected, choose locally bundled fonts and use local media instead of external embeds. Disconnect removes the current administrator's saved provider key. Revoke the separate MCP key in AI & MCP to stop an agent.

== Screenshots ==

1. Build a landing page on the visual canvas using Flexbox containers and widgets.
2. Edit typography, color and spacing for the selected heading.
3. Browse the page hierarchy in Structure.
4. Manage shared light and dark palettes in Site Settings.

== Source and credits ==

The optional Claude Desktop extension packages the included assets/mcp/claude.js source and a site-specific manifest using WordPress PclZip. It relays messages to your Oxilay endpoint using the key you provide to the extension.

The WebAssembly source and dependency lock are included. Install the wasm32-unknown-unknown Rust target. From the plugin directory, run cargo build --locked --manifest-path rust/Cargo.toml --target wasm32-unknown-unknown --release and copy rust/target/wasm32-unknown-unknown/release/oxilay_core.wasm into assets/wasm/. The source archive also contains build-wasm.sh. The plugin contains the editable CSS and JavaScript alongside their .min files. WordPress loads the originals when SCRIPT_DEBUG is enabled. To reproduce the optimized assets, run npm ci --ignore-scripts and npm run build:assets in the developer source with Node.js 22. The source includes build-assets.cjs, postcss.config.cjs and package-lock.json. PostCSS runs Autoprefixer and cssnano. Terser minifies the browser scripts. The bundled Font Awesome Free assets have their license in assets/fontawesome/LICENSE.txt.

Oxilay bundles 40 Google Fonts through Fontsource for Latin and Latin Extended text. Font files are served locally. The source list and individual SIL Open Font License notices are in assets/google-fonts/.

The admin screens use locally bundled IBM Plex Sans and IBM Plex Mono from Fontsource. The SIL Open Font License notices are included in assets/plex/.

Image Carousel uses Swiper 12.2.0 (MIT, assets/swiper/LICENSE) from the swiper npm package. The distributed JS bundle exposes OxilaySwiper instead of Swiper to avoid collisions with other builders. The layout CSS is scoped to Oxilay widgets. Source: https://github.com/nolimits4web/swiper/tree/v12.2.0 . To reproduce the bundled script, extract swiper-bundle.min.js from the swiper@12.2.0 npm archive and change the exported global from Swiper to OxilaySwiper.

== External services ==

Font searches run locally. Choosing a catalog font outside the 40 bundled families requests CSS from fonts.googleapis.com and font files from fonts.gstatic.com in the editor and on pages using that family. Google receives the requested font and standard browser request information, including the IP address. Use bundled fonts to keep these requests local. See https://developers.google.com/fonts/faq/privacy and https://policies.google.com/terms for Google Fonts privacy and terms.

Video widgets with YouTube or Vimeo URLs embed the selected video from www.youtube-nocookie.com or player.vimeo.com. Loading a player sends the video ID and browser request information including the IP address to that provider. Review https://www.youtube.com/t/terms and https://policies.google.com/privacy or https://vimeo.com/terms and https://vimeo.com/privacy before embedding videos.

MCP access starts disabled. A connected client can request site styles, eligible image metadata and URLs, and layouts permitted by the selected scope, including unpublished content. The client may share this with its own provider. Review the terms of your chosen client and provider. WordPress stores a key hash, owner, scope, expiration, connection identifier, last successful tool and time, and up to five recent document IDs. Revoke access under AI & MCP. Existing drafts retain their connection identifier.

Local FreeLLMAPI is available when both the WordPress site and administrator use loopback. Start FreeLLMAPI on the same machine as WordPress, select Custom, enter the gateway URL, paste the unified key from Keys, connect, choose an available model and save. Desktop uses http://127.0.0.1:31415/v1 and Server uses http://127.0.0.1:3001/v1. Each destination requires its own key entry. It may forward content to other services depending on its routing configuration. Review those providers before sharing data. See https://github.com/tashfeenahmed/freellmapi for details.

Assistant is optional. Connect and Refresh models request the provider’s model list. Opening AI & MCP also refreshes that list for a saved connection. Custom services without a model list receive one short test prompt before saving. WordPress encrypts the provider key per administrator and site. Disconnect removes that saved key. AI requests include your prompt, recent conversation, previous AI proposal when it fits, editor context, widget fields and four site colors. Use layout copies a saved design locally. Attach layout to next prompt includes the saved content in the next AI request. Screen sharing sends a frame with each prompt while enabled. Close the assistant to stop sharing. API use may incur charges. Check your chosen service’s privacy policy and terms before connecting.

* OpenAI — https://openai.com/policies/privacy-policy/ and https://openai.com/policies/services-agreement/
* Anthropic — https://www.anthropic.com/legal/privacy and https://www.anthropic.com/legal/commercial-terms
* Google Gemini — https://policies.google.com/privacy and https://ai.google.dev/gemini-api/terms
* Custom API — review the privacy policy and terms of the host you enter.

== Changelog ==

= 1.0.0 =
* Deliver minified editor, admin, canvas and front-end styles and scripts with a source fallback.
* Check CSS and JavaScript at build time and preserve the original assets for debugging.

= 0.28.0 =
* Prevent caching of private editor, Assistant and MCP responses, including errors.
* Reject malformed MCP connection records and bind provider requests to validated destinations.
* Refresh WP Super Cache after public template or global style changes.
* Register block navigation assets before the head is printed and preserve small decorative boxes on the canvas.
* Prefix dashboard variables and document the recovery and privacy controls.

= 0.27.5 =
* Connect to local FreeLLMAPI through Custom. Existing connections keep their URL, API key and model.

= 0.27.4 =
* Preserve complete sections from interrupted AI layouts. Continue on request and review the combined draft.
* Keep incomplete layouts out of the existing draft replacement flow.

= 0.27.3 =
* Support FreeLLMAPI Desktop on port 31415 alongside the local server on port 3001.
* Accept local gateway root URLs and report URL and model problems separately.

= 0.27.2 =
* Add an optional FreeLLMAPI preset for local WordPress installations. Keep remote connections HTTPS-only.

= 0.27.1 =
* Distinguish OpenAI rate limits, API credit and spending limits. Show the suggested wait time when available. Keep prompts for manual resubmission.

= 0.27.0 =
* Show Assistant in the admin and editor headers after a model is saved. Use one conversation for help, navigation, search and design.
* Create pages and theme templates, copy layouts and stage reviewed revisions from the dashboard. Publishing stays manual.
* Allow longer generation requests, show elapsed time and offer a model switch without resending a timed-out prompt.
* Reduce the thinking level for Gemini 4 Hydrogen and Neon. Model discovery keeps its short timeout.

= 0.26.3 =
* Convert common AI style shorthand into editable controls and preserve valid widgets when individual styles are unsupported.
* Show skipped settings in the template preview. Keep strict validation for MCP writes.

= 0.26.2 =
* Load available models after connecting and select a chat model without entering an ID.
* Use native Gemini generation and show specific errors when a provider times out or is unavailable.

= 0.26.1 =
* Verify Gemini keys using model metadata without generating a reply. Distinguish timeouts, connection issues, invalid keys and unavailable models.

= 0.26.0 =
* Connect external agents with the site URL and an MCP key. Add Antigravity and Claude Code guides.
* Connect Assistant directly to a compatible provider once per administrator. Remove terminal pairing.
* Keep existing settings on failed tests and distinguish provider errors from MCP authentication errors.

= 0.25.2 =
* Detect Codex in common desktop app locations and verify sign-in before connecting.
* Show distinct messages for outdated companions, CLI errors, authentication, limits and connectivity.


= 0.25.1 =
* Use your signed-in Codex CLI directly for Assistant.
* Check saved MCP keys and detect duplicate site profiles before installing.
* Connect from the editor or admin using a tab-specific command.

= 0.25.0 =
* Chat from the floating Assistant button on Oxilay admin screens and in the editor.
* Pair a local Codex companion or use a configured WordPress AI provider.
* Attach a screen image, review native widgets, create drafts and insert templates with undo support.

= 0.24.1 =
* Add guided profile setup for Codex and Cursor, direct install links for Cursor and VS Code, and a site-specific Claude Desktop extension.
* Check the connection from the assistant with a ready-to-copy test prompt.

= 0.24.0 =
* Connect an MCP assistant with an expiring key and three access levels.
* Prepare a project brief, create pages and theme templates as drafts, and review recent edits in Oxilay.
* Validate native blocks and update individual widgets with revision checks.


= 0.23.2 =
* Choose an icon switch, plain switch or single icon for the Light/Dark Button. Adjust the label, track, indicator and icons.
* Show icons, labels or both in Color Mode Switch. Choose a layout, style active options and optionally hide Site default.
* Preview color modes directly in either widget. Keep the visitor's preference synchronized across controls.

= 0.23.1 =
* Browse and search 1,961 Google Fonts in the same dropdown. Filter by source and select a font with the keyboard.
* Find reset at the end of the group actions, after edit and global styles.
* Click the eye again to return to the open Live Preview tab.
* Launch Oxilay from the Page sidebar or Options menu without crowding the block editor toolbar.

= 0.23.0 =
* Preview text and styles while typing and dragging controls. Find widget controls across tabs.
* Search the bundled catalog of 1,961 Google Fonts with background indexing and a local fallback.
* Edit display conditions from Theme Builder with draft isolation and revision checks.


= 0.22.0 =
* Choose from 40 locally hosted Google Fonts in widget typography, Page Settings, global styles and the WordPress dashboard.
* Preview the selected font without sending visitor requests to Google.

= 0.21.0 =
* Add responsive Full Width, Boxed and Custom containers and a global boxed width.
* Add editor shortcuts, WordPress page states and template settings with a standalone header and footer canvas.
* Keep an insertion area below the document with portable clipboard actions and undoable removal.
* Nest containers and widgets in tabs, improve accordion, icon and testimonial controls, and group inspector settings.
* Add responsive dropdown navigation and switch Image Carousel to bundled SwiperJS.


= 0.20.0 =
* Use one local color picker with alpha, visual comparisons and HEX, RGB and HSL in the editor and admin.
* Add entrance animation previews, timing controls and optional hover effects.
* Improve widget styling, image selection, gallery lightbox, responsive menus and keyboard navigation.
* Support touch gestures and optional autoplay on carousels. Respect reduced motion.

= 0.19.0 =
* Use shared, permission-aware navigation across the Oxilay administration screens.
* Show a summary of the five most recently edited pages, status filters and site palette shortcuts.
* Refresh the template tree, global design controls, settings and diagnostics for light and dark screens.

= 0.18.0 =
* Left-align the admin dashboard, add recent page filters and keep draft creation in Pages.
* Switch between light, dark and system appearance in the admin header.
* Organize theme templates in collapsible branches by location.
* Edit site styles directly in admin with responsive controls and stale-save protection.

= 0.17.0 =
* Add an Oxilay dashboard with first-run actions, recent work and unpublished changes.
* Search pages and theme templates, review conditions and open saved versions.
* Preview global palettes and open Site Settings in the existing visual editor.
* Manage role exclusions and appearance preferences. Run browser checks from Tools.

= 0.16.0 =
* Render visible Structure rows on documents with more than 250 elements.
* Keep keyboard navigation and drag sources available while scrolling.
* Update only the affected range when sorting siblings in large documents.

= 0.15.0 =
* Preserve document state and undo history if the running WebAssembly instance fails.
* Reject missing document revisions and invalid nested elements before saving.
* Keep Structure rows mounted when selecting elements and moving siblings.
* Improve legacy draft handling. REST clients must send the latest revision with writes.

= 0.14.0 =
* Set color opacity and enter HEX, RGB or HSL channels in the editor.
* Use independent opacity values for two gradient stops.
* Paste styling between elements of the same type with Ctrl/Cmd + Shift + V.
* Improve palette previews, save checks and accessible page navigation.
