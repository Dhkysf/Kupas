# Progress

## Current state

- **Phase:** P02b live watch + comments fetch and temporary debug view done.
- **Next:** P03 — Transcript spike.

## Done

- P02b (live fetch + debug view): `src/core/text.js` (`formatTime`), `src/content/fetch.js` (`loadVideo` + per-tab cache + 15 s timeout + 401/403 `omit` retry), `src/content/main.js` (on-demand load, stale-result guard), `src/panel/` temporary debug view (loading/error/data, EN/ID locales), `tools/chrome_stub.js` + `preview.html` fixture runner, `text_test.js`, `fetch_test.js`.
- P01 Scaffold: MV3 manifest, EN/ID locales, `src/core/ns.js` + `youtube.js`, `src/background/worker.js`, `src/content/main.js`, Shadow DOM drawer (`src/panel/panel.js` + `panel.css.js`), test runner/harness/unit tests, `tools/serve.js` + `preview.html`, `README.md`, `LICENSE`.
- 10-video data check (2026-12-08): description, chapters, and first-page comments are readable for all 10; transcript could not be checked outside a real browser. Results are the acceptance set in `docs/PLAN.md` §7.
- Agent context files written: `AGENTS.md`, `.agents/rules/*`, `.agents/skills/*`, `docs/PLAN.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`.

## Milestones

- [x] P01 Scaffold
- [x] P02 Data layer + fixtures (offline parsers + 10 fixtures)
- [x] P02b Live fetch + debug view in panel
- [ ] P03 Transcript spike
- [ ] P04 Panel framework (Overview tab)
- [ ] P05 Recipe mode
- [ ] P06 List mode
- [ ] P07 Review mode
- [ ] P08 Classifier + polish
- [ ] P09 Audit + fixes
- [ ] P10 Release v0.1.0

## Open manual checks (owner)

- P02b: Verify live `watch?v=` + `youtubei/v1/next` requests from `fetch.js` in Chrome and Edge (both logged in and logged out), sidebar navigation while open/closed, and cache reuse.

## Known issues

None.

## Backlog (not in v0.1)

- "Load more comments" button (v0.1 reads only the first page, about 20 top comments).
- Export notes to a `.md` / `.txt` file.
- Firefox port.
- YouTube Shorts support.
- More lexicon languages besides Indonesian and English.
