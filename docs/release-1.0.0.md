## Highlights since 0.21.0

- Search the Google Fonts catalog directly in the font selector. Use **Find a control** to jump to a widget setting across tabs.
- Edit template conditions from **Oxilay → Theme Builder** and preview style changes as you work.
- Connect an optional AI provider in **Oxilay → AI & MCP** to draft pages and templates with Assistant. Use a separate MCP key to connect external agents.
- Load smaller CSS and JavaScript files on the front end and in the editor. The 28 first-party files are 40.5% smaller in total before HTTP compression.

## Installation and compatibility

Requires WordPress 6.2 or later and PHP 7.4 or later. The installation ZIP includes the compiled Rust/WebAssembly engine.

WordPress loads optimized scripts and styles for the visual editor, admin screens, canvas and public pages. The editor and the font search worker use the same versioned files. Original CSS and JavaScript are included for debugging.

Install the versioned ZIP through Plugins → Add Plugin → Upload Plugin. Back up your site before upgrading. Clear any external page cache that stores older HTML. Your WordPress server does not need Node.js or Rust.

## Rebuilding

Use Node.js 22 and run `npm ci --ignore-scripts`, then `npm run build:assets`. PostCSS checks CSS with Autoprefixer and cssnano. Terser compacts the browser scripts. Run `npm run check:assets` to detect missing, stale or orphaned files. The release packager also regenerates the assets.

Define `SCRIPT_DEBUG` as true in your development WordPress configuration to use original files. If a minified asset is missing, Oxilay loads the matching original.
