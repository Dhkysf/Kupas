---
trigger: glob
globs: "tests/**, tools/**"
description: Unit test rules: zero-dependency runner, offline fixtures with expected outputs, fail-first discipline, golden updates, and the test file map.
---

# Testing Rules

## Core discipline
- Run everything with `node tests/run_all.js` (no npm packages, no network). It runs every `tests/unit/*_test.js` and exits non-zero on any failure.
- **Fail first:** for a feature or bug fix, write the test or fixture expectation first and confirm it fails before changing the code.
- New logic in `src/core/` gets a test in the matching `tests/unit/*_test.js` in the same commit.
- No throwaway scripts in the repo; use a temp folder.

## Loading code in Node
- `tests/helpers/harness.js` loads `src/core/*.js` in manifest order into a `vm` context with a fake `globalThis.Kupas` and returns it. `src/core/` must not touch `document`, `window`, or `chrome`; the harness fails the test if it does. `loadWithContent(extraRelPaths, globals)` loads `src/core/*.js` plus content scripts (e.g. `src/content/fetch.js`) with injected globals like `fetch`.

## Fixtures (ADR-09)
- `tests/fixtures/videos/<videoId>/`:
  - `watch.json` — trimmed `{ initialData, playerResponse, ytcfg }` from the watch page.
  - `comments.json` — trimmed first-page response (names, channel IDs, avatars removed).
  - `transcript.json` — optional, once P03 picks a method.
  - `expected.json` — human-reviewed expected output per mode (only the fields that matter: counts, first/last items, warnings, sources).
- Captured only with `tools/capture_fixture.js` (see `.agents/skills/add-fixture/SKILL.md`). Raw captures go to git-ignored `tests/fixtures/raw/`.
- `fixtures_test.js` runs the full pipeline on all 11 offline fixtures (including `3_lLFXZEvs4`) and compares with `expected.json`.
- **Changing an `expected.json`:** only when the owner agreed or the prompt says so. Print the old vs new values in the reply.

## Test files (`tests/unit/`)
Keep this list current when adding a test file.
- `agents_test.js`: `AGENTS.md` ≤ 9,000 bytes, no frontmatter, required headings, every path in "Where to find more" exists; every `.agents/rules/*.md` has a valid `trigger` frontmatter and ≤ 12,000 bytes; every committed skill has `name` + `description`.
- `numbers_test.js`: `parseCount` on Indonesian/English counts, empty/nullish, and invalid inputs.
- `pagedata_test.js`: `extractJsonVar` (braces/semicolons/escaped quotes, `window["..."]`, missing/truncated) and `extractYtcfg`.
- `youtube_test.js`: `videoIdFromUrl` and `parseWatch` (creator chapters, `auto_chapter` fallback, `LOGIN_REQUIRED` fallback, bad input).
- `comments_test.js`: `parseComments` (pinned, creator, viewer, likes/replies, order, no PII, `no_comments`, `parse_error`).
- `classify_test.js`: `classifyVideo` scoring, ties (`recipe > list > review`), all-zero `overview`, and invalid inputs.
- `fixtures_test.js`: runs `parseWatch`, `parseComments`, `buildOverview`, `extractRecipe`, `extractList`, `extractReview`, and `classifyVideo` on every folder in `tests/fixtures/videos/` against `expected.json`.
- `text_test.js`: `formatTime`, `parseTimestamp`, `lexicon`, `findTimestamps`, `parseTimestampList`, and `cleanDescription`.
- `transcript_test.js`: `normalizeTranscript` (whitespace, invalid/empty rows, sorting, consecutive deduplication, never throws).
- `overview_test.js`: `isSeekable`, `buildOverview`, and `overviewToText`.
- `recipe_test.js`: `extractRecipe` (bullets, fractions/units, exclusions, blocks/groups, written steps, chapter/transcript/comment fallbacks) and `recipeToText`.
- `list_test.js`: `extractList` (titleCount, rank-only chapters, nonRanked, gap/mismatch/disagreement warnings, viewer lists, fallbacks, seekability) and `listToText`.
- `review_test.js`: `extractReview` (`-nya` suffix, `A300+`/`chip+`, group ordering, per-segment hits, non-hit context, `kurang` excluded, 15-hit verdict-first cap, viewer comments ignored) and `reviewToText`.
- `fetch_test.js`: `loadVideo` caching, `refresh`, failed-load & transient comment-failure non-caching, `mismatch`, comments 403 `omit` retry, network retry, timeout, and comments-failure isolation.
- `settings_test.js`: `getSettings`, `setSettings`, `onSettingsChanged`, and `Kupas.log` in `vm` with a fake `chrome.storage.sync`.
- `main_test.js`: covers `src/content/main.js` navigation with fakes; `src/content/transcript.js` needs a real DOM and stays covered by the preview checks (`tools/preview.html`, A2).
- `repo_check_test.js`: no `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`eval`/`new Function` in `src/`; no `fetch(` outside `src/content/fetch.js`; no `.click(` outside `src/content/transcript.js`; no `chrome.storage` outside `src/content/settings.js`; no stray selector literals in `src/content/transcript.js`; no `http(s)://` hosts other than `www.youtube.com` in `src/`; no local paths or emails in tracked text files; manifest permissions exactly `storage` + the YouTube host; every `manifest.json` script exists; every `__MSG_` key and every `getMessage("...")` key exists in both locales; both locales have the same keys; fixtures within size limits, anonymised, and `ytcfg` redacted.
