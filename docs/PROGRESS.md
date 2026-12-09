# Progress

## Current state

- **Phase:** P09 audit + fixes complete (2026-12-10) — Must-fix 3 fixed in A1–A3.
- **Next:** P10 — Release v0.1.0.

## Done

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
- [ ] P10 Release v0.1.0

## Open manual checks (owner)

- **Tip:** After every update: Reload Kupas at `chrome://extensions`, then refresh the YouTube tab.
- P09 (transcript nav guard): Reload → refresh YouTube → open a long video → Load transcript and immediately click another video in the sidebar → the new page does not jump and nothing on it closes; then Load transcript normally on `n1j8vqOqcYg` (gameranx) → still 327 lines.
- P08 (Chrome, then Edge): Reload Kupas → refresh YouTube → open `LCx46_E4th0` (opens on Recipe), click a top-N video in the sidebar (opens on List), `8FE9HxKxeWY` (Review), `RcakhQN0lOM` (Overview) → gear → "Open on: Overview" → next video opens on Overview → set back to Auto → turn on "Show raw data tab" → Data tab appears → turn it off → gone → close and reopen Chrome → settings are kept.

- P07 (Chrome, then Edge): Reload → refresh YouTube → Review tab on `8FE9HxKxeWY` (`Kesimpulan`, `Kekurangan ARM`, `Minus` at the top; click `Minus` → jumps to `12:55`), `oPZY7nKtUTc` (`Kesimpulan`; then Search transcript), `RcakhQN0lOM` (pinned note; Search transcript → lines with context, click one → jumps) → Copy on okemudin → paste into Notepad.

- P06 (Chrome, then Edge): Reload → refresh YouTube → List tab on `n1j8vqOqcYg` (20 games + Intro/Bonus apart), `0QqQwvTf1vY` (ranks without names, rank 6 missing, disagreement warning, open the viewer list), `xYnJFR-GE0w` (42 games from a viewer comment, click `0:14` → jumps), `QxUnueSg1Rs` (price chapters + viewer phone list), and one recipe video ("No list found") → Copy on Cnext → paste into Notepad.

- P05 (Chrome, then Edge): Reload → refresh YouTube → Recipe tab on `LCx46_E4th0` (4 groups + 7 steps), `5zHFg0F1_Ao` (3 groups + chapter outline, click a step time → jumps), `PzSHErWPv1M` (9 ingredients, then "Load transcript" → spoken steps appear), and one non-recipe video (honest "no recipe" line) → Copy on Rudy → paste into Notepad.
- P04b (Chrome, then Edge): Reload → refresh YouTube → `5zHFg0F1_Ao` (5 chapters once, inline clickable timestamps in Description, separate-row toggles, single-line ellipsis on removed lines, Copy → Notepad) → `RcakhQN0lOM` (links-only notice, removed lines toggle, Load transcript + seek) → `0QqQwvTf1vY` (pinned creator note + Data tab).
- P04/transcript collapse: Reload extension → refresh YouTube → `LCx46_E4th0` with description collapsed → "Load transcript" → description is collapsed again and page did not jump; then open description by hand → Refresh in drawer → "Load transcript" → description stays open.
- P02b/P03b: Edge and logged-out runs still open.

## Known issues

- None currently open (description-collapse on `LCx46_E4th0` fixed in P04c — confirmed live 2026-12-10 after reloading the extension and the YouTube tab).

## Backlog (not in v0.1)

- "Load more comments" button (v0.1 reads only the first page, about 20 top comments).
- Export notes to a `.md` / `.txt` file.
- Firefox port.
- YouTube Shorts support.
- More lexicon languages besides Indonesian and English.
- Share the *ToText formatting helpers in src/core/text.js (audit #12, after v0.1 — touches all extractors).
- Transcript chip text only matches English/Indonesian YouTube UI (audit #15).
- Recipe detector may flag 3+ short spec lines as ingredients; add a negative fixture when a real video does it (audit #17).
- Live stream support beyond unknown length.
