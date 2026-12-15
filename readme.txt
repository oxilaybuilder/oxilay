=== Oxilay ===
Tags: page builder, theme builder, responsive, visual editor, flexbox
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 0.21.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Build WordPress pages and theme templates with a visual editor, responsive layout controls and light and dark color palettes.

== Description ==

Oxilay renders pages in PHP. The editor uses a bundled Rust/WebAssembly document engine with a JavaScript fallback. Site Settings and public theme templates require permission to edit theme options.

This build is intended for supervised testing. Back up your site and test your theme, add-ons and caching setup on staging before deploying client work.

== Installation ==

1. Upload oxilay.zip using Plugins > Add Plugin > Upload Plugin.
2. Activate Oxilay.
3. Open Pages and select Edit with Oxilay.

== Source and credits ==

The WebAssembly source and dependency lock are included. Install the wasm32-unknown-unknown Rust target. From the plugin directory, run cargo build --locked --manifest-path rust/Cargo.toml --target wasm32-unknown-unknown --release and copy rust/target/wasm32-unknown-unknown/release/oxilay_core.wasm into assets/wasm/. The source archive also contains build-wasm.sh. Editable JavaScript and CSS are shipped directly. The bundled Font Awesome Free assets have their license in assets/fontawesome/LICENSE.txt.

The admin screens use locally bundled IBM Plex Sans and IBM Plex Mono from Fontsource. The SIL Open Font License notices are included in assets/plex/.

Image Carousel uses Swiper 12.2.0 (MIT, assets/swiper/LICENSE) from the swiper npm package. The distributed JS bundle exposes OxilaySwiper instead of Swiper to avoid collisions with other builders. The layout CSS is scoped to Oxilay widgets.

== Changelog ==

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
