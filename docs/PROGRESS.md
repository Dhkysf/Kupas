# Progress

## Current state

- **Phase:** P02 offline data layer + 10 fixtures done.
- **Next:** P02b — Live fetch + debug view in panel.

## Done

- P02 (offline data layer): `src/core/numbers.js`, `pagedata.js`, `youtube.js` (`parseWatch`), `comments.js` (`parseComments`), `tools/capture_fixture.js`, and trimmed/anonymised fixtures + `expected.json` for all 10 acceptance videos.
- P01 Scaffold: MV3 manifest, EN/ID locales, `src/core/ns.js` + `youtube.js`, `src/background/worker.js`, `src/content/main.js`, Shadow DOM drawer (`src/panel/panel.js` + `panel.css.js`), test runner/harness/unit tests, `tools/serve.js` + `preview.html`, `README.md`, `LICENSE`.
- 10-video data check (2026-12-08): description, chapters, and first-page comments are readable for all 10; transcript could not be checked outside a real browser. Results are the acceptance set in `docs/PLAN.md` §7.
- Agent context files written: `AGENTS.md`, `.agents/rules/*`, `.agents/skills/*`, `docs/PLAN.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`.

## Milestones

- [x] P01 Scaffold
- [x] P02 Data layer + fixtures (offline parsers + 10 fixtures; P02b live fetch + debug view next)
- [ ] P03 Transcript spike
- [ ] P04 Panel framework (Overview tab)
- [ ] P05 Recipe mode
- [ ] P06 List mode
- [ ] P07 Review mode
- [ ] P08 Classifier + polish
- [ ] P09 Audit + fixes
- [ ] P10 Release v0.1.0

## Open manual checks (owner)

- P01: Load unpacked in Chrome and Edge, open a YouTube video, toggle the empty drawer with the toolbar icon and `Alt+Shift+K`, switch videos in the sidebar, go to YouTube home, and close with `Escape`.

## Known issues

None.

## Backlog (not in v0.1)

- "Load more comments" button (v0.1 reads only the first page, about 20 top comments).
- Export notes to a `.md` / `.txt` file.
- Firefox port.
- YouTube Shorts support.
- More lexicon languages besides Indonesian and English.
