# Architecture Decisions (Kupas)

Short log of key decisions. Do not reverse one silently: add a new ADR that marks the old one **Superseded**.

## ADR-01: No AI, no API key, no server
- **Decision:** All results come from rule-based extraction of data already on the YouTube page.
- **Why:** Anyone must be able to use it without an API key, account, or strong PC (on-device AI needs 16 GB RAM / >4 GB VRAM and does not officially support Indonesian).
- **Consequences:** Things the creator only says out loud cannot become a clean list; the panel shows transcript lines instead and says so.
- **Rejected:** BYOK cloud AI, Chrome built-in Gemini Nano.

## ADR-02: Every item carries its source; creator text is never changed
- **Decision:** Each item has a source label (`chapter`, `auto chapter`, `description`, `pinned comment`, `creator comment`, `viewer comment`, `transcript`). Text is shown as written (typos included). Disagreeing sources are shown side by side with a warning.
- **Why:** Without AI the user must be able to judge trust; viewer comments can be wrong (Cnext: viewer list contradicts the pinned creator note).
- **Consequences:** Extractors return `{ text, t, source, detail }` items, never plain strings.

## ADR-03: Chrome + Edge only, Manifest V3
- **Decision:** One MV3 codebase for Chrome and Edge (both Chromium). `minimum_chrome_version` 120.
- **Why:** Owner's choice; Edge accepts Chrome extensions as-is.
- **Status:** Superseded by ADR-14.

## ADR-04: Zero-build classic scripts
- **Decision:** Plain JS files, one IIFE each, attached to `globalThis.Kupas`, listed in load order in `manifest.json`. No npm dependencies or bundler; Node only for tests/tools.
- **Why:** Content scripts cannot be ES modules; zero build keeps "edit → Reload" simple for a beginner and keeps the repo auditable.

## ADR-05: Fetch the watch page instead of reading page globals
- **Decision:** On panel open, the content script fetches `https://www.youtube.com/watch?v=<id>` (same origin) and parses `ytInitialData` / `ytInitialPlayerResponse` from the HTML; comments via `youtubei/v1/next`.
- **Why:** Content scripts run in an isolated world and cannot read page variables; after in-app navigation the page's initial data is stale. The same parser works on saved fixtures in Node.
- **Rejected:** MAIN-world script injection (more moving parts); scraping the rendered DOM (changes often, lazy-loaded).
- **Status:** Implemented in P02b; watch page + comments confirmed on the owner's browser (logged in, Chrome, 2026-12-10).

## ADR-06: Drawer panel inside the page (Shadow DOM), opened from the toolbar
- **Decision:** A fixed right-side drawer in a Shadow DOM, toggled by the toolbar button or a keyboard shortcut. No button injected into YouTube's own UI in v0.1.
- **Why:** Clicking a timestamp must seek the video in the same page (a popup closes on click); Shadow DOM isolates our CSS; not touching YouTube's layout means fewer breakages.
- **Rejected:** Popup (closes), `chrome.sidePanel` (separate page, cannot seek directly, Edge differences).
- **Status:** Amended by ADR-12 (Kupas may click YouTube's transcript button and its panel close button, only on the user's request, and restores the state).

## ADR-07: On-demand, polite requests
- **Decision:** Requests only when the panel opens or the user presses Refresh: 1 watch page + 1 comments page + 1 transcript per video, cached per video ID for the tab's life, at most 1 retry (plus a single `credentials: "omit"` retry on comments HTTP 401/403).
- **Why:** Avoid looking like a scraper, keep YouTube fast, and respect the "no background activity" promise.

## ADR-08: Minimal permissions
- **Decision:** `storage` + host `https://www.youtube.com/*` only.
- **Why:** Public extension; fewer permissions = easier store review and user trust.

## ADR-09: Fixtures from real videos, trimmed and anonymised
- **Decision:** `tools/capture_fixture.js` saves only the parts the parsers read and strips commenter names, channel IDs, and avatars. Expected outputs are human-reviewed `expected.json` files.
- **Why:** Public repo; tests must run offline and catch YouTube format changes.

## ADR-10: Interface languages English + Indonesian
- **Decision:** `chrome.i18n` with `_locales/en` (default) and `_locales/id`; the browser language decides. Extraction keyword lists cover both languages.
- **Why:** Public users + the owner's mostly Indonesian/English videos.
- **Status:** Accepted by the owner. UI language follows the browser (`chrome.i18n` cannot switch at runtime, so no language setting is added).
- **Consequences:** YouTube UI in other languages can make the redesigned transcript panel's chip lookup fail → `panel_timeout` (known v0.1 limit).

## ADR-11: Comments — first page only in v0.1
- **Decision:** Read only the first page of top comments (about 20).
- **Why:** Enough for the acceptance set (useful comments are pinned or top-liked); keeps requests to one.

## ADR-12: Transcript from YouTube's own transcript panel
- **Decision:** Read transcripts from YouTube's own engagement panel on the page (`src/content/transcript.js`), only when the user clicks to load them. If the panel is not already open, click YouTube's "Show transcript" button (expanding `#description #expand` once if needed), select the Transcript chip if the "In this video" panel opens, scroll any lazy list, normalize rows in `src/core/transcript.js`, and close the panel again (restoring `window.scrollY` and focus). If the user already opened the panel, leave it open.
- **Why:** Owner's live test on 2026-12-10 (logged in, Chrome, 4 videos) showed both direct methods are dead for an extension: `timedtext` (`&fmt=json3`) returned HTTP 200 with 0 bytes, and `youtubei/v1/get_transcript` returned HTTP 400 both with and without credentials.
- **Rejected:** `timedtext` json3 (0 bytes), `youtubei/v1/get_transcript` (HTTP 400; faking/generating YouTube tokens is out of bounds).
- **Consequences:** User-triggered only (ADR-07), brief UI change when Kupas opens/closes YouTube's panel, and breaks if YouTube redesigns its panel DOM — all selectors live in one `SELECTORS` constant in `src/content/transcript.js` (update via `fix-extraction` skill). Amends ADR-06.

## ADR-13: Default tab from extractor results
- **Decision:** `Kupas.classifyVideo` (`src/core/classify.js`) picks the default tab from the three extractor outputs (`recipe`, `list`, `review`) rather than a separate title-keyword heuristic. Scores: `recipe = hasRecipe ? 2 + (written steps ? 1 : 0) : 0`, `list = hasList ? 2 + (titleCount !== null ? 1 : 0) : 0`, `review = hasReview ? 2 + (verdict highlight ? 1 : 0) : 0`. Highest wins; ties break `recipe > list > review`; all zero → `overview`.
- **Why:** Reuses the exact extractor signals, avoids a second keyword system drifting out of sync, and stays deterministic and testable offline.
- **Consequences:** A video with no written chapters/description/comments (like `RcakhQN0lOM` before transcript load) honestly defaults to `overview`. Users can override the default tab in Settings (`kupas.settings`).

## ADR-14: Firefox from the same codebase
- **Decision:** Support Chrome 121+, Edge, and Firefox 140+ from one MV3 codebase using dual `background` keys (`service_worker` + `scripts`) in `manifest.json`, fixed gecko ID `kupas@dhkysf` with `data_collection_permissions.required: ["none"]`, and per-store zips built in memory by `tools/pack.js` (`kupas-<version>-chrome.zip` and `kupas-<version>-firefox.zip`).
- **Why:** Firefox 140+ is required for `data_collection_permissions`; Chrome 121+ and Firefox 121+ each ignore the other browser's `background` key when loading unpacked, while stripping per-store keys in `tools/pack.js` avoids store validator warnings. No `webextension-polyfill` is used because Firefox MV3 supports Promises on `chrome.*` for all APIs Kupas uses, keeping zero dependencies (ADR-04).
- **Consequences:** Clipboard Copy falls back to a hidden `<textarea>` + `document.execCommand("copy")` inside the shadow root if `navigator.clipboard.writeText` is blocked. Supersedes ADR-03.
