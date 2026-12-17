# Oxilay 0.28.0

This pre-release focuses on dashboard compatibility, private responses and access checks.

* Oxilay marks editor documents, settings, revisions and AI responses as private and non-cacheable. Configure any reverse proxy to respect these headers.
* MCP rejects incomplete connection records. A valid existing key keeps its scope and expiry. If a connection record was damaged, revoke it in AI & MCP and reconnect your client.
* Provider credentials stay bound to the administrator, site and API address. Requests do not follow redirects. Enter the final API URL under Custom.
* Dashboard templates use prefixed variables. The Post Content widget continues to use the WordPress content filter.
* WP Super Cache refreshes when a published template is changed, removed or moved to draft, or when site design settings change.
* Block theme navigation registers scripts before the page head renders. Small boxes with an explicit dimension under 120px keep their layout in the editor. Use Structure or drag onto the box to populate it.

## Updating a test site

Back up the database and files together. Install the ZIP in a staging copy. Open a published page with a pending draft, check Preview and confirm the public layout is unchanged. Test a theme template, a mobile override and a new draft before updating client sites. If necessary, restore a matching backup of both files and data.
