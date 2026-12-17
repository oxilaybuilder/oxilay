# Oxilay 0.23.0

## In the editor

Select a widget and type a control name such as **font size**, **padding**, or **CSS ID** in **Find a control**. Use the arrow keys and Enter to open the matching tab and section. A solid dot on a style label marks a value set for the current device. A ring marks an inherited value. On wide screens, the popover can move to the opposite side when it would cover the selected text.

Typing, dragging sliders, picking colors and adjusting responsive styles update the canvas and an open Live Preview before the WordPress response. Consecutive edits in one field can be undone together. WordPress still validates the document and renders the final markup. Media, server-rendered widgets, theme layout changes and add-ons may need a round trip. Changing only a style keeps the widget DOM in place.

The engine badge is removed. The Rust/WASM engine, fallback, recovery and history remain available.

## Fonts

**Search Google Fonts** covers a bundled snapshot of 1,961 families. The native selector keeps the local and system choices. Type a name to see more families. Arrow keys and Enter select a result, Escape clears the search. In editable global font fields type the family name or choose a suggestion. Use **Default** to inherit.

A Web Worker indexes and filters font names after a search field is focused. The first lookup can run locally during startup. Search continues locally when workers are unavailable. Queries stay in the browser.

The 40 bundled families use local assets and take priority. Other catalog families request a stylesheet from fonts.googleapis.com and font data from fonts.gstatic.com when used. Plan for these services in site privacy and content security settings. External fonts require a connection. Previously saved system and theme families retain their names. The snapshot ships with the plugin and does not update itself.

## Theme Builder

Open **Oxilay → Theme Builder → Edit conditions**. Choose **Include** or **Exclude**, select the target and save. A published template without a staged draft updates immediately. A staged draft keeps its own conditions until published from the editor. Editing rules leaves layout, title, page settings and document content intact. Exclusions take priority. The 404 template has a fixed target and a read-only summary.

The authenticated GET and POST routes at `oxilay/v1/conditions/{id}` share template permissions, conflict checks, revision validation, locking and history with document saves. POST accepts a revision and rules. Reopen the dialog if another editor has saved changes.

## Regression tests

Use an isolated site and the environment variables from the README. Run `node tests/instant-editor.cjs` on an empty published page for each engine. It publishes a test heading and intercepts external font requests. Run `php tests/conditions.php` on a site without active footer templates. For the browser dialog test set `OXILAY_TEMPLATE_ID` to a disposable header template with a single Include Entire Site rule, then run `node tests/conditions-admin.cjs`.
