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
- **Rejected for now:** Firefox (backlog).

## ADR-04: Zero-build classic scripts
- **Decision:** Plain JS files, one IIFE each, attached to `globalThis.Kupas`, listed in load order in `manifest.json`. No npm dependencies or bundler; Node only for tests/tools.
- **Why:** Content scripts cannot be ES modules; zero build keeps "edit → Reload" simple for a beginner and keeps the repo auditable.

## ADR-05: Fetch the watch page instead of reading page globals
- **Decision:** On panel open, the content script fetches `https://www.youtube.com/watch?v=<id>` (same origin) and parses `ytInitialData` / `ytInitialPlayerResponse` from the HTML; comments via `youtubei/v1/next`.
- **Why:** Content scripts run in an isolated world and cannot read page variables; after in-app navigation the page's initial data is stale. The same parser works on saved fixtures in Node.
- **Rejected:** MAIN-world script injection (more moving parts); scraping the rendered DOM (changes often, lazy-loaded).
- **Status:** Implemented in P02b; confirmed on the owner's browser: pending.

## ADR-06: Drawer panel inside the page (Shadow DOM), opened from the toolbar
- **Decision:** A fixed right-side drawer in a Shadow DOM, toggled by the toolbar button or a keyboard shortcut. No button injected into YouTube's own UI in v0.1.
- **Why:** Clicking a timestamp must seek the video in the same page (a popup closes on click); Shadow DOM isolates our CSS; not touching YouTube's layout means fewer breakages.
- **Rejected:** Popup (closes), `chrome.sidePanel` (separate page, cannot seek directly, Edge differences).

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
- **Status:** Accepted by the owner.

## ADR-11: Comments — first page only in v0.1
- **Decision:** Read only the first page of top comments (about 20).
- **Why:** Enough for the acceptance set (useful comments are pinned or top-liked); keeps requests to one.
