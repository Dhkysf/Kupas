---
name: add-fixture
description: >-
  Captures a YouTube video as an offline test fixture for Kupas: fetches the
  watch page and first comments page, trims and anonymises them, and writes an
  expected.json for review. Use when adding a new test video or refreshing a
  fixture after YouTube changed its data.
---

# Add Fixture

## 1. Capture (needs network → run outside the sandbox)
```powershell
node tools/capture_fixture.js <videoId>
```
- Writes the raw responses to `tests/fixtures/raw/<videoId>/` (git-ignored) and the trimmed files to `tests/fixtures/videos/<videoId>/` (`watch.json`, `comments.json`, and `transcript.json` once P03 has landed).
- If it prints `LOGIN_REQUIRED` or `blocked`, stop and report it to the owner. Never add cookies or login data to the script.

## 2. Check the anonymisation
- `comments.json` must contain no `displayName`, channel IDs (`UC...`), avatar URLs, or `@handles` of commenters. The creator's channel name in `watch.json` is fine (public video metadata).
- Search before committing: `git grep --no-index -n -E "displayName|avatar|\"UC[0-9A-Za-z_-]{22}\"" tests/fixtures/videos/<videoId>` must print nothing.

## 3. Write `expected.json`
- Run `node tools/capture_fixture.js <videoId> --print` to see the current pipeline output.
- Write only the facts that matter (counts, first and last items, groups, warnings, sources). Ask the owner what the correct result is when unsure; do not copy the current output blindly if it is wrong.

## 4. Verify
- `node tests/run_all.js` — the new fixture is picked up by `fixtures_test.js`.
- Add the video to `docs/PLAN.md` §7 if it is a new acceptance video, and note it in `docs/PROGRESS.md`.
- Commit: `test(<mode>): add <channel> fixture` (fixture files only, staged by path).
