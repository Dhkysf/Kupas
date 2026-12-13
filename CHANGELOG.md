# Changelog

All notable changes to Kupas are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 2026-12-14

### Added
- **Firefox (desktop 140+) support** from the same MV3 codebase (`background.scripts` + `browser_specific_settings.gecko` with `data_collection_permissions: { required: ["none"] }`), clipboard fallback in `src/panel/panel.js`, and separate Chrome/Edge (`kupas-0.1.1-chrome.zip`) and Firefox (`kupas-0.1.1-firefox.zip`) release zips in `tools/pack.js`.

### Fixed
- Unranked intro/outro chapters are no longer counted in ranked lists (75% ranked-chapter rule in `src/core/list.js`), avoiding false count-mismatch warnings such as "The title says 15, Kupas found 16."

### Known limits
- Reads only the **first page of comments** (~20 top comments).
- Transcript panel chip lookup matches **English and Indonesian** YouTube UI only.
- **No YouTube Shorts** support.
- **Firefox for Android is not supported** (desktop Firefox 140+ only).
- **Live streams** are treated as unknown length (`lengthSeconds` is `null`).

## [0.1.0] - 2026-12-10

### Added
- **Overview, Recipe, List, and Review tabs** in a Shadow DOM side drawer on YouTube watch pages.
- **Click-to-seek** timestamps on chapters, steps, list items, review highlights, and transcript lines.
- **Copy** button to copy the active tab's notes as plain text.
- **On-demand transcript reading** via YouTube's own transcript panel on the page.
- **Automatic default tab** selection based on what the video contains, with manual override in **Settings** (plus a raw `Data` debug tab toggle).
- **English and Indonesian** UI (`chrome.i18n`) and extraction keyword lists.
- Toolbar icon and `Alt+Shift+K` keyboard shortcut to toggle the drawer.

### Known limits
- Reads only the **first page of comments** (~20 top comments).
- Transcript panel chip lookup matches **English and Indonesian** YouTube UI only.
- **No YouTube Shorts** support.
- **Chrome and Edge only** (no Firefox).
- **Live streams** are treated as unknown length (`lengthSeconds` is `null`).
