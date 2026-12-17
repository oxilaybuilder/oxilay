# Oxilay 0.25.1 · Connect Codex

Oxilay uses your signed-in Codex CLI for chat and templates. No WordPress AI connector or separate API key is required. Your Codex account's usage limits apply.

## Chat from the editor

1. Open **Oxilay → AI & MCP** as the administrator who owns the active key. If **Key active** is shown, keep your existing key. On a new installation, choose **New drafts only**, create a key, save it privately and click **I saved my key**.
2. Use a computer with Node.js 20+ and the Codex CLI. Run `codex login status` to check the CLI and `codex login` if required. Use HTTPS for a remote site.
3. In **Ask Oxilay**, choose **Copy command**. On a local installation this command points to the installed script. On a remote installation, download the companion first and run the command from the download folder. Review the script and only use a trusted origin.
4. Run the command in your terminal. Keep it open. Return to the **same browser tab** and click **Connect Codex**. Allow local network access if requested.
5. Open **Ask Oxilay** and use **Chat** or **Template**. Review the result, then insert it in the editor or create a page draft from admin. Undo reverses an insertion. Publishing is manual. **AI drafts** works without a running companion.

On localhost you can also open the floating assistant directly and run steps 3–4 inside the editor. The command includes a one-way verifier for this tab. The pairing secret stays in the browser session. If you reload before connecting or use another tab, select **Pair Codex** or **Companion already running?** and paste the private session code printed in your terminal. Never put it in a chat.

**Disconnect local Codex** clears this tab's pairing. Ctrl+C in the terminal ends the companion for all tabs. If port 47321 is already in use, check the existing companion before starting another one.

## External agents and HTTP 401

Skip **External agents** when you just want the floating chat. Use this section if you also want an app to call Oxilay tools via MCP. Follow the [client-specific instructions](release-0.24.1.md). Each site needs one enabled server profile per client.

- **401 on some calls** — Check for duplicate profiles with the same URL. Use **Test a saved MCP key** to verify the active credential, disable only the stale profile and restart the client.
- **401 on all calls** — Check expiration, WordPress site URL, and whether the server forwards the Authorization header. The MCP client needs a Bearer token beginning with `oxm_`. Opening the URL in a browser without that header is not a connection test.
- **Companion unreachable** — Check the running terminal, the exact browser origin and local network permissions. Reconnect using the private terminal code. The MCP key cannot pair a companion.
- **WordPress session expired** — Save work, sign in again and reload the editor. This does not require rotating the MCP key.

## Data flow

The browser requests a widget guide from WordPress. It sends prompts, up to four recent turns, editor context, a widget guide and any attached image to the companion only when you press Send. Template mode includes four site colors. Codex processes this data using your signed-in account. The assistant validates generated templates in WordPress before offering insertion. It never publishes automatically.

Screen capture is opt-in. A single image is attached per prompt, including when continuous preview is on. Stop sharing or close the panel to end capture. Hide personal information first. The companion listens on loopback, accepts only the specified site origin and a valid session secret, and uses a temporary directory with a read-only Codex sandbox.
