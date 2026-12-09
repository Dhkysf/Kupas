# Progress

## Current state

- **Phase:** P01 Scaffold done (pending owner's Chrome + Edge manual check).
- **Next:** P02 — Data layer + fixtures (see `docs/PLAN.md` §6).

## Done

- P01 Scaffold: MV3 manifest, EN/ID locales, `src/core/ns.js` + `youtube.js`, `src/background/worker.js`, `src/content/main.js`, Shadow DOM drawer (`src/panel/panel.js` + `panel.css.js`), test runner/harness/unit tests, `tools/serve.js` + `preview.html`, `README.md`, `LICENSE`.
- 10-video data check (2026-12-08): description, chapters, and first-page comments are readable for all 10; transcript could not be checked outside a real browser. Results are the acceptance set in `docs/PLAN.md` §7.
- Agent context files written: `AGENTS.md`, `.agents/rules/*`, `.agents/skills/*`, `docs/PLAN.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`.

## Milestones

- [x] P01 Scaffold
- [ ] P02 Data layer + fixtures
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

- P01: Load unpacked in Chrome and Edge, open a YouTube video, toggle the empty drawer with the toolbar icon and `Alt+Shift+K`, switch videos in the sidebar, go to YouTube home, and close with `Escape`.

## Backlog (not in v0.1)

- "Load more comments" button (v0.1 reads only the first page, about 20 top comments).
- Export notes to a `.md` / `.txt` file.
- Firefox port.
- YouTube Shorts support.
- More lexicon languages besides Indonesian and English.
