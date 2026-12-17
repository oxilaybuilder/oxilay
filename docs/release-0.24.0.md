# Oxilay 0.24.0 · Build with an AI assistant

Use an MCP client to plan a site, create editable WordPress drafts, or review an existing layout. The assistant runs in your own client. Oxilay works without any model account or active connection.

## Connect a client

1. As an administrator, open **Oxilay → AI & MCP**. Choose **New drafts only** for a first project. Set the key lifetime to 7, 30 or 90 days.
2. Select **Create access key**. Save the key in your client's secret manager. The automatic check tests whether WordPress answers a tool list request. It cannot check your assistant's credentials or model.
3. Copy **Server URL** exactly, including any subdirectory or query string. Choose one client below.
4. Ask your assistant to call `oxilay_site` and report the site name, current access and widget count. Check the last successful tool by refreshing **AI & MCP** after saving your key.
5. Write your brief, expand a task, and select **Copy prompt**. Review the prompt and paste it into the connected assistant. The brief field stays in the browser until copied. Keep private data and credentials out of prompts.

**Codex** — Copy the generated TOML into `~/.codex/config.toml`. Supply `OXILAY_MCP_KEY` securely in the environment that starts Codex. Restart the client. See [Codex MCP configuration](https://developers.openai.com/codex/mcp/).

**VS Code** — Merge the generated inputs and servers into your user-level `mcp.json`. Start Oxilay and enter the key in the password prompt. See [VS Code MCP configuration](https://code.visualstudio.com/docs/copilot/reference/mcp-configuration).

**Other clients** — Use [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) with a manually supplied `Authorization: Bearer <key>` header. The endpoint responds to POST with JSON. OAuth-only and stdio-only clients need another integration. The URL must be reachable from the client. A cloud assistant cannot reach your machine's localhost. Use HTTPS on a hosted site. Plain HTTP works only for a loopback installation accessed locally. A 401 may mean the key expired or the server stripped Authorization. A 403 may indicate an unrecognized Origin.

## Build a website

> Create three pages in Indonesian for a small interior design studio in Bandung. Make a Home page with a short introduction, a Services page with three service cards, and a Contact page. Ask me for missing contact details. Use my site palette, suitable Media Library images, and stacked mobile layouts. Connect the pages with buttons. Create matching header and footer drafts. Validate the layouts, then return all five editor links.

Open each draft, confirm factual claims, links, image rights and responsive layout. Set template display conditions in Theme Builder. Publish from WordPress and select the homepage in Settings → Reading if needed. Draft links for visitors work after publication. The last five saves for the current key appear under **Access** after refreshing the dashboard.

## Access and data

Only one key is active per site. WordPress stores a hash, connection ID, owner, scope, expiry, last successful tool, time and up to five recent document IDs. Created drafts carry the connection ID. Revoke a key to stop access or change scope. Revoking keeps the drafts. A replacement **New drafts only** key cannot see the previous key's work. Continue those drafts manually or choose broader access deliberately.

* **New drafts only** can create, read and edit unpublished drafts created with the current key.
* **Read existing layouts** can review editable Oxilay pages and templates including staged edits. Write tools are unavailable.
* **New & existing drafts** can also update existing drafts and stage edits on published documents. The public version is unchanged until a person publishes.
* All three scopes can retrieve site design information and search eligible images, including unattached media. Only share access with a trusted client. Its AI provider may receive requested data. Review its privacy terms first. Oxilay does not send a prompt to a provider on its own.
* Password-protected documents are excluded. There are no publish, deletion, user administration, site settings write or code execution tools. Restrict client approvals and treat returned content as data.

## Tool reference

| Tool | Typical use |
| --- | --- |
| `oxilay_site` | Read language, design tokens, widget types, and a responsive sample. |
| `oxilay_widgets` | Supply a widget type for supported fields, style parts and controls. |
| `oxilay_media` | Look up images, IDs, alternative text and URLs by keyword. |
| `oxilay_list` | Search accessible layouts and obtain editor links. |
| `oxilay_get` | Read the latest document, settings, rules and revision. |
| `oxilay_validate` | Check a proposed block tree and review the normalized output before saving. |
| `oxilay_create` | Create a page or a header, footer, single post or 404 template. Use pageLink for links between pages. |
| `oxilay_edit` | Patch a widget by ID, append blocks or update layout settings. |
| `oxilay_save` | Replace a complete draft layout. Preserve existing IDs. |

Send the revision from the latest read for edits. On conflict, read again and reconcile changes. Check the document list before retrying an interrupted creation. Requests are limited to 1 MiB, 200 top-level blocks per supplied array and 500 total elements with a maximum nesting depth of 40.

## Integration test

Use a disposable WordPress test instance on 127.0.0.1, with an administrator Playwright storage state and a published Oxilay page containing a heading with ID `hero` and text `Original headline`. The test replaces the active key and writes drafts. Install development dependencies, set `OXILAY_DESIGN_TEST=1`, `OXILAY_MCP_TEST_URL` (origin only), `OXILAY_STORAGE_STATE`, `OXILAY_PUBLISHED_ID` and optionally `OXILAY_BROWSER` (Chromium executable). Run `node tests/mcp.cjs`.
