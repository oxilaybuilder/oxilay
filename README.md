# Oxilay

Oxilay is a WordPress plugin for building pages and theme templates in a full-screen visual editor. The editor runs on a bundled Rust engine compiled to WebAssembly (WASM). PHP renders the pages visitors see.

**[Download Oxilay 1.0.1 for WordPress](https://github.com/oxilaybuilder/oxilay/releases/download/v1.0.1/oxilay-1.0.1.zip)** · [All releases](https://github.com/oxilaybuilder/oxilay/releases) · [Read the release notes](docs/release-1.0.1.md).

Oxilay provides one Assistant conversation for questions, navigation, pages and theme templates. On WordPress 7.0+, activate and configure an AI provider under **Settings → Connectors**, then choose **Check availability** in **Oxilay → AI & MCP**. Choose a text model, click **Test connection** (one potentially billable “Reply OK” request), then **Save model**. The optional Assistant uses only the WordPress AI Client. Legacy Oxilay keys are ignored and can be removed in AI & MCP. External agents use the separate MCP URL and Oxilay key. [Assistant setup](docs/release-1.0.1.md#assistant-setup) · [Published packages](https://github.com/oxilaybuilder/oxilay/releases).

The installation ZIP includes the plugin, the compiled WASM module, and the Rust source. The developer package, `dist/oxilay-source.zip`, also includes lint configuration, release scripts, tests, and a sample add-on.

The following guides and release notes are in Indonesian. They cover [containers, nested tabs, and navigation](docs/release-0.21.0.md), [the color picker and widgets](docs/release-0.20.0.md), [the redesigned dashboard](docs/release-0.19.0.md), [Site Settings](docs/release-0.18.0.md), [Structure performance](docs/release-0.16.0.md), [backward compatibility tests](docs/release-0.15.0.md), and [a comparison of editor features](docs/release-0.14.0.md).

## Finding settings

Select a widget and use **Find a control** to jump to a setting across tabs. Open **Oxilay → Theme Builder → Edit conditions** to edit template placement. Read the dialog before saving. Published templates without a pending draft update immediately. When a draft exists, publish it in the editor to apply its rules.

## Getting started

**Requirements** — WordPress 6.2 or later and PHP 7.4 or later.

1. Download the versioned Oxilay ZIP from **Assets** in a GitHub release or build `dist/oxilay.zip` from source. In WordPress, go to **Plugins → Add Plugin → Upload Plugin**, upload the ZIP, and activate **Oxilay**.
2. Go to **Pages → Edit with Oxilay** or create a page under **Oxilay → Dashboard → Pages → Create draft**. In the WordPress block editor, open the **Page** sidebar and choose **Edit with Oxilay**. Save WordPress edits first.
3. Click **+** to open **Elements**. Search for a widget or select **Show all elements**. Drag a **Container** onto the canvas to start a Flexbox layout.
4. Drag a widget over the center of the container. Release it when the drop area lights up. You can also click **+** inside an empty container and choose a widget from the panel. Drop an element on the container's edge to place it alongside the container.
5. Edit the widget's **Content**, set the container's **Layout**, customize widget parts under **Style**, and adjust positioning and spacing under **Advanced**. Tablet settings apply at widths up to 1024 px and mobile settings at widths up to 767 px. Reset a value to inherit the setting from the next larger device.
6. Click the eye icon for **Live Preview** in a separate tab. Click it again to focus the existing preview. Click the page title to open **Page Settings** or select **Save draft**. For published pages, visitors see the previous version until you click **Save changes**. Use **Publish** to make a draft public.

Click the **Oxilay** logo in the upper left to open **Site Settings**, **User Preferences**, **History**, or **Canvas Preview**, or to return to Theme Builder or WordPress. The menu adapts to the document type and your permissions. Press Escape or click outside the menu to close it.

### Organizing elements in Structure

Use **Structure** to see how elements nest and to move them around the page.

- Click the arrow next to a parent element to collapse or expand its branch. With the arrow focused, press ← to collapse or → to expand. The editor remembers collapsed branches for the current session. Moving an element into a collapsed branch opens that branch.
- Drag a row to the top or bottom edge of another row to reorder elements. Drop it in the center of a container row to move it inside. Drop it on **Drop here at page level** to move it to the end of the page.
- **Move in** places an element inside the preceding container. **Move out** places it after its parent. Use **Undo** and **Redo** to reverse or repeat a move.
- For documents with more than 250 elements, Structure loads rows as you scroll. With a row focused, use ↑ and ↓ to navigate, Home and End to jump to the first and last rows, and Page Up and Page Down to move one screen at a time. Press Enter to select an element.

## Saving and recovering documents

If the WASM engine stops while you edit, Oxilay switches to JavaScript. Save a draft before closing the editor. Local recovery can only restore changes the browser has finished writing.

### Drafts and backups

- **Ctrl/Cmd+S** saves an Oxilay draft, even for a published page. Click **Publish** or **Save changes** to update the public site. In the Site Settings panel, **Ctrl/Cmd+S** saves a local copy only. Click **Save site settings** to apply global changes.
- The editor backs up changes to IndexedDB about 700 ms after they enter the document. Press Tab or click outside a field to finish editing it. Backups are separate for each site, user, document, and tab. During recovery checks, the editor clears copies older than seven days. Backups may be lost if browser storage is blocked, cleared, or full.
- While you have unsaved changes, the editor tries to save a WordPress draft every 30 seconds. If you lose your connection, leave the tab open. The editor tries again when you reconnect. It retries temporary failures up to three times, waiting longer between attempts. If publishing fails, check the result manually.

### History and conflicts

- In **History → Versions**, select **Recover copy** for a backup from this browser or **Restore version** for a WordPress version. Review the canvas before saving. Autosave pauses after recovery until you save manually.
- **History → Actions** keeps up to 200 document actions from the current session. **Page actions → Discard local edits** reverts to the last WordPress save.
- If someone else saved changes first, select **Keep copy and reload**, review the latest version, then open **Versions**. Restoring a copy replaces the editor contents. Oxilay does not merge changes from two tabs automatically. If your session expires, sign in with the same account in a new tab and try saving again.
- Oxilay keeps up to 20 versions of each document, including page settings or template conditions, in WordPress options with autoload disabled. When history exceeds 4 MiB, Oxilay trims older versions and retains at least the two most recent ones. Consecutive autosaves from the same account share a slot. Permanently deleting the document clears its history. History excludes Site Settings changes, media files, and WordPress block editor content.

### REST API saves

Fetch the document with GET before writing. Include the `revision` value from the latest response when saving. A missing revision returns HTTP 428. If a newer revision exists, the server returns HTTP 409. Reload the document and review the changes before saving again. Never overwrite a newer revision automatically. The same rules apply to legacy endpoint aliases.

## Color transparency and copying styles

Click a color swatch in **Style** or **Site Settings** in the editor or dashboard. Drag the marker in the color field or use the arrow keys to adjust saturation and brightness. Choose HEX, RGB, or HSL. Set **Alpha** with the slider or enter a percentage from 0 to 100.

| Control | Effect |
| --- | --- |
| Original swatch | Reverts the changes made since you opened the picker. |
| **Transparent** | Keeps the base color and sets opacity to zero. |
| **Opaque** | Restores full opacity. |
| **Reset** | Clears an optional value so the color is inherited again. |

A checkerboard indicates transparency. **Default** means no custom color is set. Short HEX codes such as `#2468` and long codes such as `#22446680` include an alpha channel. Entering a HEX value without alpha preserves the current opacity. Each end of a gradient has its own opacity setting.

Editing a linked widget color manually creates a local color. To change the color everywhere it is used, edit it under **Site Settings → Global Colors** and click **Save site settings**.

To copy styles, select the source element and press **Ctrl/Cmd+C**. Select another element of the same type in the same document, then press **Ctrl/Cmd+Shift+V** or right-click and choose **Paste style**. This copies responsive styles and interaction states while preserving the target's content. Use **Undo** to restore its previous styles.

## Editor navigation

- Press **Ctrl/Cmd+K** to find elements in the active document, open panels, and view shortcuts.
- Press **F2** or right-click and select **Rename** to change a label in Structure without changing the text on the site. **Expand all** and **Collapse all** affect every branch.
- On desktop, drag the sidebar divider or focus it and use the arrow keys. Double-click to reset the width. The browser remembers the width for this site and account.

## Preview and Page Settings

The editor opens the page permalink with the WordPress template, stylesheets, header, title, and footer. The WordPress admin toolbar is hidden in the preview.

- **Live Preview** opens one tab per editor session. Click the eye icon again to return to that tab. If you close it, the next click opens a new one. Allow pop-ups for the site if your browser blocks them.
- The preview follows changes applied in the editor, including unsaved edits. Press Tab or click outside a field to finish editing. Widgets, undo and redo actions, page settings, and site design changes appear without a reload.
- Keep the editor and preview open on the same origin. Navigating to another page in the preview tab stops synchronization to protect your draft. Close that tab and click the eye icon to reopen the preview.
- **Oxilay → Canvas Preview** hides panels and editing markers inside the editor. Select **Back to editor** to resume editing.

Open **Page Settings → General** to edit the title, excerpt, featured image, title visibility, and layout.

| Layout | What visitors see |
| --- | --- |
| **Theme default** | The active theme's page template. |
| **Oxilay Full Width** | Full-width content with the header and footer. |
| **Oxilay Canvas** | Page content without the header or footer. |

Use **Style** for colors, background images, and typography. In **Advanced**, set the content width and spacing on each side for desktop, tablet, and mobile. Undo and redo include Page Settings changes. On a published page, **Save draft** keeps those changes private until you click **Save changes**.

## User Preferences

Click the Oxilay logo and choose **User Preferences**. **Light** and **Dark** change the editor interface immediately. **Auto** follows your device's appearance, including changes during an editing session. The default is Light.

WordPress saves your preference automatically for your account, separately from page and site settings. The canvas continues to use the public page's theme and styles.

## Editor controls and site settings

Double-click a Heading to edit it on the canvas. Press Enter to apply your text changes in the editor or Escape to cancel. The selected element's toolbar lets you select its parent, add an element, edit, duplicate, or delete. Right-click an element on the canvas or in **Structure** to copy, paste, or reset styles. **Paste style** works between widgets of the same type. **History** shows document changes from the current session.

Choose a widget part under **Style → Element part**, then select **Normal**, **Hover**, or **Active**.

- **Background** supports Media Library images and linear or radial gradients.
- **Border** sets the border type, color, width on each side, and radius at each corner. Click the chain icon to link values.
- Click the pencil under **Style → Box shadow** for outer or inset shadows, **Style → Text shadow** for text shadows, or **Advanced → Motion effects → Transform** for transforms.
- In **Advanced → Spacing**, the chain icon links all four sides. **Responsive** lets you control visibility separately for each device.

## Layout guides

Open **Page Settings → Grid**, select desktop, tablet, or mobile, and enable **Show layout grid**. Adjust the column count, gutters, side margins, maximum width, color, and opacity. Set the width to 0 to fill the canvas between the margins. Any other value limits the width and centers the grid.

WordPress saves guides automatically for the selected account, page, and device. Guides leave the layout and drag-and-drop behavior unchanged. They stay hidden in Canvas Preview, Live Preview, and on the public page. To lay out elements in a grid, use **Layout → Container layout → Grid**.

## Group controls

Click the pencil to the right of a group name to open its settings. Click the globe to choose a global value while keeping the group open. Escape closes the topmost panel. Resetting a local group clears its settings for the active device, widget part, and state.

### Sizes and units

Single-value size controls use a number field with a unit selector beside it. Where supported, select `auto` or `none`. Switch back to a numeric unit to enter a number.

**Margin**, **Padding**, **Border width**, and **Border radius** have a shared unit selector above the four fields. Choose **Mix** to set each unit separately. Selecting a shared unit again changes all four units. You can still paste values such as `1.25rem`. For **Line height**, choose the dash for a unitless ratio. Transition durations accept ms or s.

### Layout, media, and effects

See the [reference for 11 core control groups and 3 additional groups](docs/addons.md#daftar-group-control) for control locations and add-on integration.

- **Layout → Container layout** lets you choose Flexbox or Grid. In **Grid Container**, choose **Equal** for 1–24 columns or rows, or **Custom** for track sizes such as `1fr 2fr` or `120px auto`. **Grid outline** shows item boundaries in the editor. In Gallery, Layout settings override the Columns and Gap values in Content for each device. Reset them to use the original values.
- **Advanced → Flex Item** controls the position and size of a container's children. Grow, shrink, and basis follow Flexbox rules.
- **Content → Image Size** offers WordPress image sizes and **Custom** for Image, Image Box, Testimonial, Gallery, Image Carousel, Site Logo, and Featured Image. In Video, use **Poster Image Size** for a locally hosted video's poster. Custom dimensions preserve the image's original aspect ratio. Leave one dimension blank to use the other as the limit.
- **Style → Text Stroke** sets the outline width and color. Select the text under **Element part** if needed. **Style → CSS Filters** opens controls for blur, brightness, contrast, saturation, and hue.

## Site Settings and global styles

Users with the `edit_theme_options` capability can edit **Site Settings**. These include the four default colors and font families, content width, container spacing, typography, and the appearance of buttons, images, and form fields.

- **Global Colors** lets you create light and dark variants for each default or custom color. See [Light and dark global colors](#light-and-dark-global-colors).
- In **Global Fonts**, click **Add font** and enter a display name and font family. Click the globe beside **Font family** to select a global font. Choose a [bundled Google Font](#google-fonts) or enter a family that your theme or device provides.
- In **Design System → Global Typography**, click **Add typography** to create a named text style. Set the font, weight, size, spacing, and line height. Select a device in the style panel to adjust tablet and mobile values.
- Open **Theme Style → Typography** to style body text, links, and H1 through H6 headings. For example, enable **Apply to all H2 headings** under H2 to set the base style for every H2 in Oxilay documents. This option is off by default to preserve existing sites.
- In a widget, click the globe to the right of **Style → Typography** and select Primary, Secondary, Text, Accent, H1 through H6, or a custom style. Selecting H1 here changes the appearance only. The **Content** panel determines the HTML tag.
- Create other group presets under **Design System → Global Styles → Style group → Add style**. Select a preset using the globe on the matching widget group. The link applies to one widget part and state across all devices. **Unlink and keep style** or a local edit copies the style values into the widget and removes the link. Deleting the preset restores the values recorded when the link was created.
- In **Global Sizes**, click **Add size**, name the size, enter a number such as `1.5`, and select a unit such as `rem`. Use the globe on length controls, including font size and spacing, to apply it. Selecting a global margin or padding size sets all four sides.

### Google Fonts

Open **Style → Typography → Font family** on a widget, or use the typography controls in **Page Settings** or a global style. Open the dropdown to browse all 1,961 Google Fonts or type to filter. Use the arrow keys and Enter to choose a family or Escape to cancel. The Local filter shows 40 bundled families. Choose **Default** to restore inheritance.

To reuse a font, open **Site Settings → Global Fonts** in the editor or the WordPress dashboard. Type a family name such as **Plus Jakarta Sans** in an editable font field to filter suggestions. Click **Save site settings**, then use the globe beside **Font family** to link a widget to that global font.

Oxilay serves the [bundled fonts and licenses](assets/google-fonts/SOURCES.md) from your site. Searching stays in the browser. Selecting a family outside the local bundle loads CSS from fonts.googleapis.com and font files from fonts.gstatic.com. No API key is required. The bundle covers Latin and Latin Extended. Available weights and italics vary by family. Existing theme and system fonts remain available.

### Managing links and saving changes

Click the globe at the right of a control to open a searchable list. An orange globe indicates a linked value. **Unlink and keep value** stores the current value locally and removes the link. Press Escape to close the list without making a selection.

Renaming a global value preserves its links. Deleting a custom global value restores the original value at each location where you linked it. Resetting a local group affects only the active device. Resetting a linked group removes the link across all devices for the selected widget part and state. Use **Undo** to restore the group.

**Save site settings** immediately updates all Oxilay pages and templates that use those settings. **Discard** cancels unsaved global changes. Save pages and site settings separately. Global changes are outside the page's undo history.

## Page colors and spacing

Open **Site Settings → Theme Style → Body**. **Body text color** sets the base text color, and **Body background color** sets the background of the entire page wherever Oxilay loads. Existing text color links remain intact. **Canvas background** under **Settings → Background** colors only the content area and may cover part of the page background.

Use **Site Settings → Settings → Page Spacing** to set margins and padding on all four sides. Select desktop, tablet, or mobile. Click the chain icon to link the sides. Empty values inherit the settings for the next larger screen. The globe links spacing to **Global Sizes**.

Page-specific settings take precedence. Use **Review page colors** to open **Page Settings → Style** or **Review page spacing** to open **Page Settings → Advanced → Spacing**. Reset a page override to inherit the global value. Save page changes and site settings separately. A checkerboard with a diagonal line means the color is unset. A checkerboard without a line indicates transparency.

## Light and dark global colors

1. Click the Oxilay logo and go to **Site Settings → Design System → Global Colors**. Choose a **Site color mode**. **Light** preserves the existing design, **Dark** uses the dark palette, and **System** follows the visitor's device settings as they change.
2. Set both colors using the picker or HEX codes. An empty **Dark** field inherits **Light**. Clear or reset the Dark field to restore inheritance. Click **Add color** to create a custom pair. For example, create a color named Surface with Light `#e5f3f8` and Dark `#111f31`.
3. Link colors using the globe in widget, page, or site style settings. To apply the palette across the page, open **Theme Style → Body**. Choose Surface for **Body background color** and Text for **Body text color**. Check contrast in both modes. Local colors and WordPress theme colors still follow their own rules.
4. Click **Preview colors** beside the device selector or use **Preview only** to compare the canvas and the **Live Preview** tab. **Site default** clears the preview override. **User Preferences** controls only the editor interface.
5. Click **Save site settings** to apply the palette across Oxilay documents. Use **Save changes** or **Publish** to save widget and page settings.
6. Add **Elements → Basic → Light/Dark Button** to a page or header for one-click switching. Use **Content → Appearance** to choose an icon switch, plain switch or single icon. Use **Style → Style part** to adjust the track, sliding indicator and icons. The **Color Mode Switch** widget also offers Light, Dark, and Site default so visitors can return to the site's rules. The browser stores each site's selection in local storage and synchronizes it across tabs. If storage is blocked, the selection applies only to the current page.

## Icon library

Click **Choose icon** or the selected icon in Button, Icon, Icon List, Icon Box, or Social Icons. Search by name or browse Solid, Regular, and Brands. Oxilay loads Font Awesome Free 6.7.2 from the plugin. Older documents can still display previously saved icon characters. See the [Font Awesome license](assets/fontawesome/LICENSE.txt) for attribution and distribution terms.

## Theme Builder

Open **Oxilay → Theme Builder** to create a Header, Footer, Single Post, or 404 Page template. Dynamic widgets display the site logo, site title, navigation, search, post title, featured image, content, and post metadata. For a Single Post template, choose a sample post in **Preview article**.

Click the template title in the toolbar to set **Conditions** before publishing. Oxilay evaluates exclusions first. Specific pages or posts take priority over categories, followed by general rules. Overlapping conditions with equal priority trigger a conflict message when you publish.

Select **Switch to draft** in the Theme Builder list to deactivate a template. The 404 template preserves the HTTP 404 status. Theme integration has been tested with Hello Elementor and Twenty Twenty-Five.

## Data and compatibility

The main plugin file is `oxilay/oxilay.php`. New documents use the `_oxilay_document` meta key, and new templates use the `oxilay_template` post type. Oxilay reads and updates existing data under its original keys, including RustPress version 1 documents and Dacsora Builder templates. Saving a version 1 document converts it to version 2.

The primary API endpoints are `/oxilay/v1/document/{id}` and `/oxilay/v1/render/{id}`. The RustPress document endpoints and Dacsora Builder endpoints remain available for older integrations.

Document access follows WordPress editing permissions. Managing templates also requires permission to edit theme settings. The editor checks the document revision on save and reports a conflict if someone else changed it first. If WASM fails to load, the editor uses the JavaScript engine.

## Building and testing the editor engine

The installation ZIP includes `assets/wasm/oxilay_core.wasm`. If you clone the Git repository or download GitHub's automatic **Source code** archive, compile the module first. Run these commands from the project root to build and test the editor engine.

```sh
rustup target add wasm32-unknown-unknown
bash build-wasm.sh
cargo test --locked --manifest-path rust/Cargo.toml
node --test tests/*.test.cjs
```

## Creating a release

Use Rust with the WASM target above, Python 3.9+, Node.js 22, and PHP CLI. The version must match across the plugin header, the `OXILAY_VERSION` constant, `readme.txt`, and `package.json`. The Rust crate has its own version.

Run the following commands from the project root. The build runs PostCSS with Autoprefixer and cssnano on assets/css, Terser on assets/js, and compiles WASM before packaging. The installation ZIP contains the original and minified files. Set SCRIPT_DEBUG to true to load the originals. Run `npm run build:assets` after editing a source file and `npm run check:assets` to verify the generated files without rewriting them.

```sh
npm ci --ignore-scripts
export SOURCE_DATE_EPOCH="$(git log -1 --format=%ct)"
python3 build-release.py --tag v1.0.1
(cd dist && sha256sum --check oxilay-1.0.1.zip.sha256)
```

For a new release, update the version numbers and add release notes in `docs/release-X.Y.Z.md`. Once the changes are on the main branch, tag the release commit and push the tag to GitHub. Replace the example version below with the new version.

```sh
git tag -a v1.0.1 -m "Oxilay 1.0.1"
git push origin v1.0.1
```

[GitHub Actions](.github/workflows/release.yml) compiles the tagged Rust source with locked dependencies, runs the Rust and Node tests, and checks PHP syntax. After all checks pass, it publishes the installation ZIP, SHA-256 checksum, and developer source archive. Versions in the 0.x series are marked as pre-releases. Use **Re-run jobs** to retry a failure that occurred before publication. The workflow never overwrites an existing release.

## Integration tests

Use an isolated WordPress installation. Several tests publish sample content or change site settings. Give each test that publishes content its own empty, published page unless the test specifies otherwise.

### Test setup

- For Playwright tests, install Playwright, set `OXILAY_EDITOR_URL` to the test page's editor URL, and set `OXILAY_STORAGE_STATE` to the path of the test user's saved browser session.
- For PHP tests, point `OXILAY_WP_LOAD` to `wp-load.php` in the test installation.
- For visual regression testing, use a published page that already contains widgets and has no pending draft. Run `node tests/preview-parity.cjs` to compare the geometry of the canvas and the public page at three viewport widths.

### Design and editor tests

| Command | What the test checks |
| --- | --- |
| `php tests/design.php` | Design controls in the test WordPress installation. |
| `OXILAY_DESIGN_TEST=1 node tests/design-editor.cjs` | Interactive design controls. Use an administrator account. The test changes and restores global settings and publishes test content. Repeat on a separate page with `OXILAY_ENGINE=js` to check the fallback. |
| `OXILAY_DESIGN_TEST=1 node tests/body-editor.cjs` | Body styles, unset color indicators, responsive spacing, and the visitor's mode switch. Choose `OXILAY_LAYOUT=canvas`, `full`, or `theme`. The test publishes sample content and restores site settings. |
| `OXILAY_DESIGN_TEST=1 node tests/color-modes.cjs` | Global palettes, previews, device modes, visitor preferences, and synchronization across tabs. The test publishes a sample page and restores site settings. Use `OXILAY_TEST_BROWSER=firefox` or `webkit` to test other Playwright browsers. |
| `OXILAY_DESIGN_TEST=1 node tests/fonts-editor.cjs` | Local Google Fonts in the dashboard, widget controls, global links and published page. This test publishes a heading and restores site settings. |
| `OXILAY_DESIGN_TEST=1 node tests/globals-editor.cjs` | Custom value links, group resets, icons, and public output. The test restores site settings afterward. |
| `OXILAY_DESIGN_TEST=1 node tests/live-preview.cjs` | Menus, live updates without reloading, preview tab reuse, and draft isolation from the public page. This test opens two tabs and requires a test administrator account. |
| `OXILAY_DESIGN_TEST=1 node tests/preferences-editor.cjs` | Editor themes and control groups. The test changes the account theme, publishes a sample button, compares the canvas with the public page, and restores the account theme. |
| `php tests/group-controls.php` | Registration of all control groups. Set `OXILAY_WP_LOAD` before running the test. |
| `OXILAY_DESIGN_TEST=1 node tests/groups-editor.cjs` | Control groups on a published example. Set `OXILAY_MEDIA_ID` to the ID of a square image at least 60 × 60 px in the test site's Media Library to check image sizes and filters on the public page. |
| `OXILAY_DESIGN_TEST=1 node tests/structure-editor.cjs` | Structure operations on published test content. Use `OXILAY_ENGINE=js` to check the fallback. |
| `OXILAY_DESIGN_TEST=1 node tests/presets-editor.cjs` | Presets on published test content. This test changes and restores site settings. Use a separate page and repeat with `OXILAY_ENGINE=js` to check the fallback. |
| `OXILAY_DESIGN_TEST=1 node tests/popovers-grid.cjs` | Per-device layout guides, nested popovers, and units. The test publishes a sample and compares the result with the public page. |

### Recovery and performance tests

Use the test environment variables above and run these tests on an isolated installation.

- **Version history and permissions** — Run `OXILAY_DESIGN_TEST=1 php tests/versions.php` to check history and permissions.
- **Recovery** — Run `OXILAY_DESIGN_TEST=1 node tests/recovery-editor.cjs` on a separate empty, published page for each run. It publishes content, simulates session and server interruptions, and tests conflicts between two tabs and recovery of local settings. Choose `OXILAY_TEST_BROWSER=chromium`, `firefox`, or `webkit`. Set `OXILAY_WAIT_AUTOSAVE=1` to wait for the full autosave interval.
- **Move latency** — Run `OXILAY_DESIGN_TEST=1 node tests/benchmark-editor.cjs` to compare 100, 500, and 1,000 Heading widgets in Chromium. The test supplies sample data in the read response and blocks document writes. It measures the time from the move shortcut through the next two animation frames, including browser frame scheduling. It checks DOM order and reports the median and 95th percentile of 20 samples after warm-up. Set `OXILAY_STRESS=1` for 5,000 elements. Record panel opening time, mounted row and DOM element counts, and move latency.
- **Large documents** — Run `OXILAY_DESIGN_TEST=1 OXILAY_ENGINE=wasm node tests/large-structure.cjs` on an empty, published test page. Repeat on another page with `OXILAY_ENGINE=js`. The test publishes 554 elements, reloads the page, and verifies their order, parents, and names.

## Developing add-ons

Oxilay SDK 0.5.0 supports widget and control registration, sections, repeaters, conditions, responsive controls, style groups, and PHP and JavaScript hooks. See the [developer guide](docs/addons.md) for API contracts and code examples. To try the SDK, install and activate the sample plugin from `dist/oxilay-callout.zip`, then select **Agency Callout** in the Elements panel.
