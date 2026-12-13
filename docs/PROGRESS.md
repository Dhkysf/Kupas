# Progress

## Current state

- **Version:** 0.1.1
- **Phase:** P11–P13 complete (2026-12-14) — pending owner's manual release & store submissions.
- **Next:** Owner smoke-tests both `dist/kupas-0.1.1-chrome.zip` and `dist/kupas-0.1.1-firefox.zip`, tags/pushes/creates the GitHub Release, and submits to Chrome Web Store, Edge Add-ons, and Firefox AMO.

## Done

- P13 (Release v0.1.1 prep): bumped `manifest.json` to `0.1.1` with `short_name: "Kupas"` and store-ready `ext_name` in EN/ID locales, updated `CHANGELOG.md` (`[0.1.1] - 2026-12-14`), rewrote `docs/STORE.md` with per-store submission copy and `docs/store/` asset mapping, updated `README.md`, and packed `kupas-0.1.1-chrome.zip` and `kupas-0.1.1-firefox.zip`.

- Firefox support (ADR-14): added dual `background` keys (`service_worker` + `scripts`), `minimum_chrome_version` 121, and `browser_specific_settings.gecko` (`kupas@dhkysf`, `140.0`, `data_collection_permissions: { required: ["none"] }`) to `manifest.json`; updated `tools/pack.js` to build `dist/kupas-<ver>-chrome.zip` and `dist/kupas-<ver>-firefox.zip` in memory (`--target` optional); added `<textarea>` + `document.execCommand("copy")` fallback in `src/panel/panel.js` + `tests/unit/panel_copy_test.js`; updated `pack_test.js`, `repo_check_test.js`, and docs.

- v0.1.1 List fix: added 11th fixture `3_lLFXZEvs4` (Gnosis Power 15 RPGs) and the 75 % ranked-chapter rule in `src/core/list.js` so unranked intro/outro chapters move to `nonRanked` without triggering a false `count_mismatch` warning.
- Docs: centered `README.md` header with shields.io badges, download button, and nav links; moved `## How it works` above Install; clarified commenter data wording in `PRIVACY.md`.
- P10 (Release v0.1.0 prep): added `icons/icon-{16,32,48,128}.png` + `docs/assets/icon-1024.png`, bumped `manifest.json` to `0.1.0` with `icons` and `action.default_icon`, added `PRIVACY.md`, `CHANGELOG.md`, `docs/STORE.md`, updated `README.md` with release install guide, added zero-dependency deterministic `tools/pack.js` + `tests/unit/pack_test.js`, and added SemVer/icon/privacy/changelog checks to `tests/unit/repo_check_test.js`.

- P09 audit fixes (A1–A6): `347d290` (A1: zero/live `lengthSeconds` as unknown), `c8a0640` + `43beb46` (A2: transcript cleanup navigation guard, `truncated` flag), `6904169` + `3350f1a` (A3: cache cap at 30, `main_test.js`), `2347909` (A4: muted tab contrast, focus, `dir="auto"`), `4fcf400` + `ec9d064` (A5: `why_*` i18n, labels, restricted notice), `06c3dc5` (A6: single loading render, status line).

- P09 audit finding #5: added `tests/unit/main_test.js` covering `src/content/main.js` drawer navigation, stale-result guards, refresh, non-watch empty state, and `chrome.runtime.id` teardown with fakes; noted `src/content/transcript.js` preview coverage in `.agents/rules/testing.md`.
- P09 audit findings #6, #7, #9, #10: updated `debug_banner` and `panel_copy_label` in EN/ID locales, translated removed-line reason chips (`why_*`) with `REMOVED_REASON_KEYS` + `repo_check_test.js` scan, added `overview_restricted` notice in Overview when `watch.playability !== "OK"` (plus `?playability=` stub in `tools/chrome_stub.js`), opened the drawer once in `main.js` (`open(state)` skips `render` when `state` is omitted), and added `setStatus` (4 s auto-clear) + `.kupas-sr-only` live region for `panel_loaded` (`src/panel/panel.js`).
- P09 audit findings #3, #8, #16: removed `opacity: 0.78` from `.kupas-tab.is-muted` and added `flex-wrap: wrap` to `.kupas-tabs` (`src/panel/panel.css.js`); moved focus to the first newly added transcript row before removing "Show all" and documented duplicate `keydown` listener behaviour (`src/panel/panel.js`); set `dir = "auto"` on creator/viewer text elements (`src/panel/panel.js`); added an Arabic sample line to `tools/preview.html`.
- P09 audit findings #2, #4, #11, #14: `src/content/transcript.js` now skips UI/scroll/focus/collapse/last-panel cleanup when `currentPageVideoId() !== videoId` in `finally`, uses `findVisible(SELECTORS.panelCloseBtn, panel)` (removing unused `descriptionCollapse`), and sets `truncated: true` when lazy-scroll hits `MAX_ROWS` or `LAZY_TIMEOUT_MS` while rows are still growing; `src/panel/panel.js` + EN/ID locales show the `transcript_truncated` note in Overview/Recipe/Review; `tools/preview.html` adds `?panel=huge`; `src/content/fetch.js` and `src/content/transcript.js` cap per-video caches at 30 (LRU, never evicting in-flight Promises) with 3 fail-first tests in `fetch_test.js`.
- P09 audit finding #1: `Kupas.parseWatch` (`src/core/youtube.js`) now treats `lengthSeconds` <= 0, non-numeric, `isLive: true`, or `isUpcoming: true` as `null` (unknown) and exposes `isLive` (boolean); added unit tests in `youtube_test.js` and `overview_test.js`, and updated `.agents/rules/youtube-data.md`.

- P08 (Classifier + polish): added `Kupas.classifyVideo` (`src/core/classify.js`) + `classify_test.js` + `classify.tab` expectations on all 10 fixtures; computed overview/extractors once per video (and on transcript load); auto-selected default tab (or fixed `defaultTab` from settings) with screen-reader `auto` hint; muted empty tabs (`Nothing found for this video`, still clickable); added `src/content/settings.js` (`chrome.storage.sync` key `kupas.settings`, `Kupas.log` gated by `debug`), in-drawer Settings view (gear button, Back button, focus management, About), debug-gated Data tab, `tools/chrome_stub.js` storage/manifest/`?settings=` stubs, and `settings_test.js` + `repo_check_test.js` storage check. Confirmed description-collapse fix live 2026-12-10 after reloading the extension and the YouTube tab.
- P08 follow-up (drawer `[hidden]` fix): added `[hidden] { display: none !important; }` at the top of `src/panel/panel.css.js` so `.kupas-list` / `.kupas-tabs` / `.kupas-video-bar` display rules cannot override the `hidden` attribute (fixes removed-lines toggle, tab panels, video bar, and tab bar); added `repo_check_test.js` guard and updated `.agents/rules/extension-mv3.md`.

- P07 follow-up (Review transcript hits): changed `buildTranscriptHits` (`src/core/review.js`) to emit one hit per matching segment with its own `t` and `text` (no clustering/joining) and `before`/`after` context only from non-hit neighbours (`null` otherwise); removed noisy `kurang` from `reviewCons` (`src/core/lexicon.js`); updated `review_test.js`, `.agents/rules/extraction-heuristics.md`, and `.agents/rules/testing.md`.
- P07 (Review mode): split `Kupas.LEXICON.reviewKeywords` into `reviewVerdict`, `reviewCons`, and `reviewPros` with optional `-nya`/`nya` suffix matching in `compileWordList` (`src/core/lexicon.js`), added `Kupas.extractReview` + `Kupas.reviewToText` (`src/core/review.js`), added `Review` tab + kind chips + transcript search with context + collapsed all-chapters + Copy switch (`src/panel/panel.js`, `panel.css.js`, EN/ID locales), `tools/preview.html` review transcript sample lines, `review_test.js`, and `review` expectations in `fixtures_test.js` + all 10 `expected.json` files.

- P06 (List mode): added `Kupas.LEXICON.listTitleWords` (`src/core/lexicon.js`), `Kupas.extractList` + `Kupas.listToText` (`src/core/list.js`), `List` tab + warnings + collapsed viewer candidates + Copy switch (`src/panel/panel.js`, `panel.css.js`, EN/ID locales), `list_test.js`, and `list` expectations in `fixtures_test.js` + all 10 `expected.json` files.

- P05 (Recipe mode): added `Kupas.LEXICON.ingredientHeaders` (`src/core/lexicon.js`), `Kupas.extractRecipe` + `Kupas.recipeToText` (`src/core/recipe.js`), `Recipe` tab + transcript fallback + Copy switch (`src/panel/panel.js`, `panel.css.js`, EN/ID locales), `tools/preview.html` cooking transcript sample lines, `recipe_test.js`, and `recipe` expectations in `fixtures_test.js` + all 10 `expected.json` files.

- P04b (Panel framework): added `Kupas.isSeekable`, `nav`, and `navDuplicates` to `src/core/overview.js`; added `Kupas.getCachedTranscript` in `src/content/transcript.js` and passed cached transcript in `src/content/main.js`; turned `src/panel/panel.js` + `panel.css.js` into a tabbed drawer (`Overview` + `Data` with ARIA tabs and keyboard navigation, click-to-seek item rows, description/notes collapse + removed-lines toggle, 200-row paged transcript, and plain-text `Copy` button); updated EN/ID locales, `tools/preview.html` + `chrome_stub.js`, `overview_test.js`, `fixtures_test.js`, and all 10 `expected.json` files. Follow-up fixes: `overviewToText` now labels single-source sections once and turns lone `-` into blank lines; Overview Description renders inline clickable timestamps without duplicate prefixes, places toggles on separate rows, and truncates removed lines with ellipsis; `transcript.js` scopes description expand/collapse to visible `ytd-text-inline-expander > tp-yt-paper-button` and collapses via the same expander.

- P04 (Overview core logic + transcript reader fixes): added `src/core/lexicon.js` (ID+EN whole-word lists + `compileWordList`), moved `parseTimestamp` to `src/core/text.js` and added `findTimestamps`, `parseTimestampList`, `cleanDescription`, added `src/core/overview.js` (`buildOverview`, `overviewToText`), fixed `src/content/transcript.js` (collapse description if Kupas expanded it, restore `scrollTop` on already-open panel, per-video `inFlight` map, updated `debug_transcript_note`), updated `overview_test.js`, `text_test.js`, `fixtures_test.js`, and all 10 `expected.json` files.
- Live results (owner, Chrome, logged in, 2026-12-10): P02b = exactly 1 watch + 1 next request from `fetch.js` per opened video, HTTP 200, 20 comments; P03b = `RcakhQN0lOM` (17:49) 139 transcript segments, `n1j8vqOqcYg` (35:39) 327 segments; YouTube's transcript panel opens and closes behind the Kupas drawer, so the user does not see it.

- P03 (transcript panel reader, ADR-12): removed `testTranscript` spike; added `Kupas.parseTimestamp` + `Kupas.normalizeTranscript` (`src/core/transcript.js`), `Kupas.readTranscript` (`src/content/transcript.js`), debug drawer "Load transcript" UI (`src/panel/panel.js`, EN/ID locales), fake transcript panel in `tools/preview.html`, and `transcript_test.js` + `repo_check_test.js` rules. Spike confirmed `timedtext` json3 = 200 (0 bytes) and `get_transcript` = 400.
- P02b (live fetch + debug view): `src/core/text.js` (`formatTime`), `src/content/fetch.js` (`loadVideo` + per-tab cache + 15 s timeout + 401/403 `omit` retry), `src/content/main.js` (on-demand load, stale-result guard), `src/panel/` temporary debug view (loading/error/data, EN/ID locales), `tools/chrome_stub.js` + `preview.html` fixture runner, `text_test.js`, `fetch_test.js`.
- P01 Scaffold: MV3 manifest, EN/ID locales, `src/core/ns.js` + `youtube.js`, `src/background/worker.js`, `src/content/main.js`, Shadow DOM drawer (`src/panel/panel.js` + `panel.css.js`), test runner/harness/unit tests, `tools/serve.js` + `preview.html`, `README.md`, `LICENSE`.
- 10-video data check (2026-12-08): description, chapters, and first-page comments are readable for all 10; transcript could not be checked outside a real browser. Results are the acceptance set in `docs/PLAN.md` §7.
- Agent context files written: `AGENTS.md`, `.agents/rules/*`, `.agents/skills/*`, `docs/PLAN.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`.

## Milestones

- [x] P01 Scaffold
- [x] P02 Data layer + fixtures (offline parsers + 10 fixtures)
- [x] P02b Live fetch + debug view in panel
- [x] P03 Transcript reader (ADR-12)
- [x] P04 Overview core logic + transcript reader fixes
- [x] P04b Panel framework (tabs, Overview rendering, click-to-seek, Copy)
- [x] P05 Recipe mode
- [x] P06 List mode
- [x] P07 Review mode
- [x] P08 Classifier + polish
- [x] P09 Audit + fixes
- [x] P10 Release v0.1.0 (prep done; pending owner's manual release steps)
- [x] P11 Firefox 140+ desktop support + dual-target `tools/pack.js`
- [x] P12 Ranked-list chapter fix (75 % rule + `3_lLFXZEvs4` fixture)
- [x] P13 Release v0.1.1 prep + store listing copy (`docs/STORE.md`)

## Open manual checks (owner)

- **Smoke test (`@release-checklist` §3, Chrome AND Edge):**
  - Remove the unpacked dev copy, unzip `dist/kupas-0.1.1-chrome.zip` (Chrome/Edge) or `dist/kupas-0.1.1-firefox.zip` (Firefox 140+), and load the unzipped folder.
  - Open each acceptance video from `docs/PLAN.md` §7: the drawer opens on the expected tab and shows the expected result.
  - Click a timestamp → the video jumps. Copy → clipboard has plain text.
  - Navigate from one video to another without reloading → the drawer updates.
  - YouTube dark and light theme both readable.
  - DevTools console on the YouTube tab: no `[Kupas]` errors (with debug off there should be no output at all).

## Known issues

- None currently open (description-collapse on `LCx46_E4th0` fixed in P04c — confirmed live 2026-12-10 after reloading the extension and the YouTube tab).

## Backlog (not in v0.1)

- "Load more comments" button (v0.1 reads only the first page, about 20 top comments).
- Export notes to a `.md` / `.txt` file.
- YouTube Shorts support.
- More lexicon languages besides Indonesian and English.
- Share the *ToText formatting helpers in src/core/text.js (audit #12, after v0.1 — touches all extractors).
- Transcript chip text only matches English/Indonesian YouTube UI (audit #15).
- Recipe detector may flag 3+ short spec lines as ingredients; add a negative fixture when a real video does it (audit #17).
- Live stream support beyond unknown length.
