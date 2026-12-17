# Oxilay 0.24.1 · One-click MCP setup

Open **Oxilay → AI & MCP** on the computer that runs your assistant. Sign in as a WordPress administrator. Choose **New drafts only** for a first project, select an expiry, then click **Create access key**. Save the key in your password manager before leaving the page. The connection check tests the WordPress endpoint. Use the test prompt below to check the app as well.

## Choose your app

* **Codex** — On desktop Chrome or Edge, choose **Add to Codex**. Select your personal `~/.codex/config.toml` or create it there. Confirm the browser's file access request. Restart the app, then check `/mcp`. The alternative **Copy CLI command** uses the Codex CLI and requires `OXILAY_MCP_KEY` in the environment that launches Codex. [Codex MCP settings](https://developers.openai.com/codex/mcp/)
* **Claude Desktop** — Choose **Download for Claude Desktop**, open `oxilay.mcpb`, review the site address and accept the installation. Paste your key in the extension's password field. If needed, use Settings → Extensions → Advanced settings → Install Extension. The unsigned local extension uses the app's Node runtime to relay messages over HTTP. Your organization's policies can restrict installation. [Claude Desktop extensions](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)
* **Cursor** — Choose **Add to Cursor** in desktop Chrome or Edge and select your personal `~/.cursor/mcp.json`. Restart Cursor. Alternatively, if the app has access to the `OXILAY_MCP_KEY` environment variable, choose **Open in Cursor** and approve the installation. [Cursor install links](https://cursor.com/docs/context/mcp/install-links)
* **VS Code** — Choose **Open in VS Code**, review the HTTP server, select your user profile and start the server. Provide the key when prompted. Use a current desktop version that supports MCP inputs. [VS Code MCP installs](https://code.visualstudio.com/api/extension-guides/ai/mcp) and [input variables](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

## Private profiles

The guided installer reads the selected file inside the dashboard tab. Only use it on a trusted WordPress installation. Choose your personal profile, never a repository or shared file. On Windows, home is normally `%USERPROFILE%`. On Linux use Ctrl+H and on macOS use Command+Shift+period to reveal hidden folders. Use **Create new file** only for a missing profile in the indicated folder. To update an existing profile use **Select file & add server**.

The local key option stores a bearer token **in plain text** in the selected file. For storage outside the profile, choose the environment option and set `OXILAY_MCP_KEY` in the environment that starts the app. The installer adds a server name derived from the site URL. Rerunning setup updates the managed entry for that address. Cursor needs plain UTF-8 JSON without comments. The browser must support local file access, which may be disabled by policy. Manual setup remains available under each tab.

## Verify and disconnect

Use **Copy test prompt** and send it to the connected app. Confirm the site name and access level. Refresh the dashboard to check the latest successful tool. Use **Revoke key** to stop all clients using that key. Remove the server from the client if you no longer need it. Revocation does not edit local files. To rotate the key, repeat the guided setup or update the secret in the client.

Hosted sites require HTTPS. A loopback WordPress address works with clients running on the same computer. Cloud-only connectors cannot reach a local address. See [access scopes, review workflow and test fixtures](release-0.24.0.md). The integration test also needs the unzip command and a Chromium browser with the File System Access API.
