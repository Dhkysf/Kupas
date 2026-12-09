---
name: fix-extraction
description: >-
  Repair loop for a YouTube video that Kupas extracts wrong (missing items,
  junk lines, wrong tab, broken after a YouTube change) without breaking the
  other fixtures. Use when the owner reports "video X shows the wrong result".
---

# Fix Extraction

## 1. Pin down the problem
- Get the video ID and what the owner expected to see (which items, which tab).
- Classify: **data** (YouTube changed where data lives → `src/core/pagedata.js`, `youtube.js`, `comments.js`, `transcript.js`) or **heuristic** (data is there but the rule is wrong → `text.js`, `lexicon.js`, `recipe.js`, `list.js`, `review.js`, `classify.js`).
- When a DOM selector misbehaves on the live page, ask the owner to run a read-only DevTools console snippet that `copy()`s tag/id/text/visible/parent for the candidate elements, instead of guessing.

## 2. Make it fail first
- No fixture yet → follow `.agents/skills/add-fixture/SKILL.md`.
- Fixture exists but is old → re-capture it.
- Write the expected result in `expected.json` and run `node tests/run_all.js`. It must FAIL for the reported reason. Show the failing line in your reply.

## 3. Fix with the smallest rule change
- Prefer adding a word to `src/core/lexicon.js` over a new code path.
- Never special-case one channel or video ID.
- Keep ADR-02: never rewrite creator text to make a test pass.

## 4. No regressions
- `node tests/run_all.js` — every other fixture must still pass. If another `expected.json` would have to change, stop and list the differences for the owner instead of editing it.

## 5. Finish
- Update `docs/PROGRESS.md` (Known issues / Done).
- Commit: `fix(<mode>): <what was wrong>` with the fixture and code staged by path.
- Manual check for the owner: reload the extension, open the video, expected result.
