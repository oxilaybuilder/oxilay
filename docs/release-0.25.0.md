# Ask Oxilay and AI & MCP

## Start in WordPress

1. Sign in as a WordPress administrator with page editing access. Open **Oxilay → AI & MCP** over HTTPS or local loopback.
2. If a key is active, use the account that created it. Otherwise choose **New drafts only**, set an expiry and select **Create access key**. Save the key securely and choose **I saved my key**. Only one key is active per site. Replacing it disconnects existing clients.
3. Choose one of the two chat options below. Open **Ask Oxilay** in the lower corner of any Oxilay admin page or visual editor.

**Key active** means WordPress accepts that credential. **Last tool** records the latest successful external MCP tool call. MCP lets an agent call the builder. To send a prompt from WordPress, the assistant also needs a model. You can skip external agent setup if you only want the floating assistant.

## Option 1 · WordPress AI

On WordPress 7.0 or later, open **Settings → Connectors**, install and activate a supported provider if required, and connect its account. Enable a text model. Choose a vision-capable model for screenshots. Return to Oxilay and send a chat message. Your site administrator can disable AI features. Check the provider's data policy and usage charges.

## Option 2 · Local Codex

Use a trusted computer and a private, trusted WordPress origin. Install Node.js 20+ and a recent [Codex CLI](https://developers.openai.com/codex/cli/). Verify that the command `codex login status` works in the terminal you will use. Sign in with `codex login` if needed.

1. Expand **Pair local Codex**. Download and review [the companion](../assets/mcp/oxilay-codex.cjs). It uses built-in Node modules.
2. In the download folder run the command shown for your site. For a local WordPress site at `http://localhost/dacsora` run `node oxilay-codex.cjs http://localhost`. Use the exact browser origin, including a nonstandard port and excluding paths.
3. Keep the terminal open. Enter the private **session code** printed there under **Pair local Codex** or **Ask Oxilay → Settings** and select **Pair**. Grant local network access if prompted. Never paste an MCP key or an API key here.
4. Keep working in this tab. Pair again in another tab if necessary. **Disconnect local Codex** clears the pairing in the current tab. Press Ctrl+C in the terminal to invalidate the code everywhere.

The foreground companion listens on 127.0.0.1 port 47321. It checks the browser origin and session code. It invokes [Codex in non-interactive mode](https://developers.openai.com/codex/noninteractive/) with a temporary working directory, read-only sandbox, ephemeral sessions and user configuration ignored. Local refers to the companion. Codex processes prompts using your signed-in account and may consume quota. The companion never needs the MCP key. WordPress never launches a system command.

## Work in the assistant

- **Chat** answers layout questions. Press Enter to send or Shift+Enter for another line. Clear chat discards the current conversation. Closing the panel stops capture. Navigating away discards conversation history.
- **Template** returns native editable widgets. Describe the section, copy, device layout and destination links. Check the widget outline and placeholders. From admin, name the proposal and choose **Create page draft**. In the editor use **Insert at end** or select a container and choose **Insert in selected container**. Undo removes the entire insertion. Save or publish separately.
- **AI drafts** lists up to 20 recent unpublished pages and theme templates made with this key by its owner. No model is required. In the editor, select a draft to reuse its widgets. Existing page settings and display conditions stay in place.
- **Attach screen** opens the browser's screen picker. Choose a tab, window or display. Review or remove the image before sending. For multiple questions, enable **Keep screen preview on between prompts** under the assistant's Settings, then attach a screen. Only a still image at the moment you send each prompt is transferred. Use **Stop sharing**, the browser's stop control or close the panel to end capture. Hide secrets and personal data before sharing. No audio or remote browser control is involved.

Prompts include the current view, up to four recent turns and supported widget types. Template requests include field names and four site colors. Screenshots are optional. The plugin does not save chat history or screenshots to WordPress. A provider may retain submitted data. Never paste credentials into chat. A read-only connection disables template generation and draft creation.

## Connect an external agent

Use **Connect an agent** to work from Codex, Claude Desktop, Cursor, VS Code or another Streamable HTTP client. Follow the [app-specific installation guide](release-0.24.1.md). Expand **Check your agent connection** and ask the agent to call `oxilay_site`. Refresh AI & MCP to verify the last tool. The connection test after key creation checks the endpoint separately.

If a local site cannot be reached, run the MCP client on that computer. For HTTP 401 check the key, expiry and whether the web server forwards Authorization. If the companion cannot pair, check the console for port conflicts and the site origin. If the session has ended, disconnect and pair with a fresh code. If an AI provider times out, review drafts before retrying a save. Revoking the key blocks future assistant requests. Previously created drafts stay in WordPress.
