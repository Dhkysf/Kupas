---
trigger: glob
globs: "manifest.json, src/background/**, src/content/**, src/panel/**, _locales/**"
description: Manifest V3, permissions, toolbar/shortcut, YouTube SPA navigation, Shadow DOM drawer, seeking, theme, and i18n rules for the extension shell.
---

# Extension (MV3) Rules

## Manifest
- `manifest_version: 3`, `default_locale: "en"`, `minimum_chrome_version: "121"`, `browser_specific_settings.gecko` (`id: "kupas@dhkysf"`, `strict_min_version: "140.0"`, `data_collection_permissions.required: ["none"]`).
- `name`, `description`, and `action.default_title` use `__MSG_*__` keys from `_locales/*/messages.json`.
- `permissions: ["storage"]`, `host_permissions: ["https://www.youtube.com/*"]`. Nothing else without an ADR.
- One content script entry: `matches: ["https://www.youtube.com/*"]` (YouTube is a single-page app: users land on the home page and navigate to a video without a reload), `run_at: "document_idle"`, `js` = `src/core/*` then `src/content/*` then `src/panel/*` in the order in `.agents/rules/project-layout.md`.
- Background script `src/background/worker.js` (dual `background.service_worker` + `background.scripts` in `manifest.json`) only handles `chrome.action.onClicked` and sends `{ type: "kupas:toggle" }` to that tab. It never fetches anything. If the tab has no content script (not YouTube, or opened before the extension was reloaded), swallow the "Receiving end does not exist" error.
- `commands`: `_execute_action` with `suggested_key` `Alt+Shift+K` (it fires `action.onClicked`, so no extra handler); the user can change it at `chrome://extensions/shortcuts`.
- No `web_accessible_resources` unless a decision requires it.

## YouTube navigation
- Detect the video with `new URL(location.href).searchParams.get("v")` on `/watch` pages only.
- Listen to `yt-navigate-finish` on `document` (YouTube's own event) and `popstate`. Read only `location`; never rely on the event's `detail` (not readable from the isolated world).
- When the video ID changes: drop the old results, and if the drawer is open, load the new video. On non-watch pages, the toggle shows a short "open a video first" message.

## Drawer (panel)
- Host element `<div id="kupas-root">` appended to `document.body`, `attachShadow({ mode: "open" })`. All CSS lives in `src/panel/panel.css.js` as a string constant, injected into a `<style>` inside the shadow root (no `web_accessible_resources` needed).
- Fixed on the right, width 380 px (max 90 vw), full height below YouTube's masthead, scrollable. Close button + `Escape` closes. Focus moves into the drawer when opened and back when closed.
- Theme: YouTube sets `html[dark]` for dark mode. Mirror it with a `data-theme` attribute on the host; colours must pass WCAG AA in both themes.
- Toggle visibility with the `hidden` attribute; the shadow CSS keeps `[hidden] { display: none !important; }` so class `display` rules cannot override it.
- Never change YouTube's own DOM besides adding the host element, except the ADR-12 transcript panel interaction (clicking YouTube's "Show transcript" / Transcript chip / panel close button only on user request, and restoring scroll + focus).

## Seeking and copying
- Click on a timestamp (only when `Kupas.isSeekable(t, lengthSeconds)` is true): `const v = document.querySelector("#movie_player video") || document.querySelector("video"); v.currentTime = t;` Do not call `play()`/`pause()`. Announce `Jumped to m:ss` (or `Could not find the video player` if missing).
- Item row component (`makeItemRow`): `[m:ss button] text [source chip]`, reused across Overview sections.
- Tabs: `role="tablist"` / `role="tab"` / `role="tabpanel"` with `aria-selected`, `aria-controls`, roving `tabIndex`, and `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation. Empty tabs stay clickable and are muted (`title` + `aria-description`). The `Data` tab is hidden unless `debug` is enabled in settings.
- Settings: `src/content/settings.js` stores `{ defaultTab: "auto", debug: false }` under `chrome.storage.sync` key `kupas.settings` (validated on read, live `onChanged` updates). A gear button in the header opens the in-drawer Settings view (Back button, focus moves to heading on open and back to gear on close).
- Copy uses `navigator.clipboard.writeText` (falling back to a hidden `<textarea>` + `document.execCommand("copy")` inside the shadow root if blocked, e.g. in Firefox content scripts) with plain text: header (`title`, `channel`, `https://www.youtube.com/watch?v=<id>`) + the active tab's `*ToText` (`Kupas.recipeToText`, `Kupas.listToText`, `Kupas.reviewToText`, or `Kupas.overviewToText` — one item per line, `m:ss` timestamps, source labels in brackets; transcript included only if loaded). Show a short `"Copied"` / `"Copy failed"` status.

## Safety
- Build every node with `createElement` + `textContent`. Links from page data are shown as text, not clickable, in v0.1.
- Every entry point (`toggle`, navigation handler, fetch chain) is wrapped in `try/catch`; on error the drawer shows an error state with a "Refresh" button. Log with the prefix `[Kupas]` via `Kupas.log` only when the `debug` setting is on.

## i18n
- `chrome.i18n.getMessage(key, substitutions)`; keys are `snake_case`, grouped by prefix (`panel_`, `recipe_`, `list_`, `review_`, `source_`, `error_`, `debug_`).
- Every key exists in both `_locales/en/messages.json` and `_locales/id/messages.json` (checked by tests).
