# Progress

## Current state

- **Phase:** P03 transcript spike landed (temporary "Transcript test" in debug drawer).
- **Next:** P03b — Pick winning transcript method from owner's browser results and record ADR.

## Done

- P03 (transcript spike): `src/core/transcript.js` (`parseTimedText`, `parseTranscriptPanel`, `pickCaptionTrack`), `Kupas.testTranscript` in `src/content/fetch.js`, transient comment-failure cache fix in `loadVideo`, "Run transcript test" in debug drawer (`src/panel/panel.js`, EN/ID locales), `tools/chrome_stub.js` `?transcript=` simulation, `transcript_test.js` + `fetch_test.js` additions.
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

- P03: Run "Run transcript test" in Chrome/Edge on `n1j8vqOqcYg`, `5zHFg0F1_Ao`, `0QqQwvTf1vY`, `RcakhQN0lOM`, and one no-subtitles video (logged in, plus 2 in Guest window) and report results + DevTools Network statuses.
- P02b: Verify live `watch?v=` + `youtubei/v1/next` requests from `fetch.js` in Chrome and Edge (both logged in and logged out), sidebar navigation while open/closed, and cache reuse.

## Known issues

None.

## Backlog (not in v0.1)

- "Load more comments" button (v0.1 reads only the first page, about 20 top comments).
- Export notes to a `.md` / `.txt` file.
- Firefox port.
- YouTube Shorts support.
- More lexicon languages besides Indonesian and English.
