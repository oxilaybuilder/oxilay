# Ask Oxilay · Codex connection checks

After upgrading the WordPress plugin, stop the old companion in its terminal with Ctrl+C. Save any changes and reload the editor. Open **Ask Oxilay**, click **Copy command**, run the command and click **Connect Codex** in the same tab. For remote sites, download the updated companion first. The MCP key remains unchanged.

The companion now checks Codex sign-in before confirming a connection. It searches the terminal's PATH and known Linux and macOS desktop app locations. A local administrator can select a specific CLI by setting the OXILAY_CODEX_BIN environment variable to an absolute executable path before starting the companion. This setting only comes from the terminal environment.

## Check the installation

From the folder containing the companion run `node oxilay-codex.cjs --check`. It prints the selected executable and login result, without sending a chat prompt. If needed, run the displayed executable with the `login` command, then check again.

- **CLI missing or permission error** — Check the executable path and permissions.
- **Sign-in expired** — Sign in to Codex again. The MCP credential does not sign in to Codex.
- **Usage limit** — Check Codex usage and wait for capacity to return.
- **Network or timeout** — Check connectivity and any proxy, then try a shorter prompt.
- **Previous companion** — Stop the running process and start the current script. Refreshing WordPress alone cannot update a running Node process.

Raw CLI output stays out of the browser and WordPress. For first-time setup and external agents, see the [connection guide](release-0.25.1.md).
