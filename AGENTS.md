# AGENTS.md

Rules for AI coding agents working in this repository. Read this file fully before every task. If this file and the code disagree, the code wins. Fix this file in the same change.

## 1. Project

**Kupas** is a Chrome/Edge/Firefox extension (Manifest V3) that turns the YouTube video being watched into tidy notes: a recipe (ingredients + steps), a numbered list (top N), or review navigation (jump to verdict/cons).
It uses **no AI, no API key, and no server**. Everything comes from data already on the watch page (chapters, description, comments, transcript), and every item shows where it came from.
Owner: a beginner on Windows (Antigravity + VS Code). The repo is **public** on GitHub.

- Before every task, read `docs/PROGRESS.md`.
- Before changing a design choice, check `docs/DECISIONS.md`.
- The full plan and the 10-video acceptance set are in `docs/PLAN.md`.

## 2. Hard constraints

- No AI/LLM calls, API keys, analytics, telemetry, or own server. Network requests go only to `https://www.youtube.com/*` (same origin as the page) and only after the user opens the panel.
- Manifest V3, one codebase for Chrome, Edge, and Firefox 140+; no browser-only APIs without a feature check.
- No remote code: never load JS/CSS/fonts from a URL or CDN. No `eval`, `new Function`, or string timers.
- Zero build: classic scripts listed in `manifest.json` in load order. No npm dependencies, bundler, framework, or TypeScript. Node is used only for `tests/` and `tools/`.
- Permissions stay `storage` + host `https://www.youtube.com/*`. A new permission needs an ADR in `docs/DECISIONS.md` and the owner's OK first.
- Layers: `src/core/` = pure functions (no DOM, no `chrome.*`, testable in Node); `src/content/` = page access, fetching, YouTube navigation; `src/panel/` = UI in a Shadow DOM; `src/background/` = toolbar/shortcut only. Shared code is attached to `globalThis.Kupas` (one IIFE per file), never bare globals.
- Never invent, translate, or "correct" creator text. Show it as written with its source label. When nothing is found, say so.
- Never use `innerHTML`, `outerHTML`, or `insertAdjacentHTML`. Build DOM with `createElement` + `textContent`.
- All UI text goes through `chrome.i18n` (`_locales/en`, `_locales/id`). Keyword lists live only in `src/core/lexicon.js`.
- The extension must never break YouTube: entry points catch their own errors and show a "not found / error" state.

## 3. Public repo hygiene

- No local paths (`C:\`, `E:\`), emails, tokens, cookies, or personal data in committed files.
- Test fixtures are trimmed and anonymised by `tools/capture_fixture.js` (commenter names, channel IDs, and avatars removed). Never commit raw captures. `tests/fixtures/raw/` is git-ignored.
- Never use `git add -f`.

## 4. Ponytail

Apply Ponytail (`DietrichGebert/ponytail`) to **every** coding task in this repo:

- Check in order: does it need to exist → already in this codebase (`Kupas.*` helpers) → browser/platform feature → minimum code that works.
- Shortest *complete* diff: finish every caller. No speculative options, wrappers, or "for later" code.
- Never cut validation, error handling, privacy (sections 2–3), or accessibility.
- End your reply with 1–2 lines: what you skipped or did not check, and any risk the owner must know.
- Run `/ponytail-review` on your diff before committing non-trivial changes.

## 5. Codegraph

If `codegraph_*` MCP tools are available, use them first to find symbols, callers, and impact before reading whole files or grepping. Query callers before changing `src/core/`. Never invent codegraph output. Otherwise read files directly.

## 6. Verification (before every commit)

Run these and report the results in your reply:

1. `node --check` on every changed `.js` file.
2. `node tests/run_all.js` (all must pass, no network). New logic in `src/core/` gets a test in the same commit. A bug fix gets a test or fixture expectation that fails first.
3. UI changed: start `node tools/serve.js`, open `http://localhost:8766/tools/preview.html`, check every fixture renders with zero console errors, then stop the server (also when a check fails).
4. The real extension can only be checked by the owner. End your reply with exact manual steps: `chrome://extensions` → **Reload** on Kupas → which video to open → what should appear.
5. `git -C "<repo root>" status --short` shows only the files you meant to change. If git reports "must be run in a work tree", run git outside the sandbox; if it still fails, skip and say so.

Do not create throwaway scripts inside the repo. Use a temp folder or delete them before committing.

## 7. Git and commits

Commit automatically when a task is finished **and** section 6 passes. Do not ask first. Do not commit half-done or failing work.

- **One logical change per commit.** Stage files explicitly by path. Avoid `git add .` / `-A`. Check `git status` and `git diff --cached` before committing.
- **Never** `git push`, `git push --force`, `git commit --amend` on pushed commits, `git rebase` on pushed history, or `git reset --hard`. The owner pushes manually.
- Do not change git config (`user.name`, `user.email`, remotes).
- Run each git command as a separate command (no `;`, `&&`, `Write-Host`, or `$LASTEXITCODE` chaining).
- Search repo text with `git grep --no-index --exclude-standard ...` so `.gitignore` is respected.

### Conventional Commits

Format: `<type>(<optional scope>): <summary>` (imperative, lowercase start, no trailing period, max 72 chars).

- Types: `feat`, `fix`, `refactor`, `style`, `docs`, `chore`, `perf`, `test`, `revert`
- Scopes: `core`, `content`, `panel`, `recipe`, `list`, `review`, `i18n`, `manifest`, `tests`, `tools`, `docs`, `agents`, `readme`
- Examples: `feat(recipe): group ingredients by section header`, `fix(content): reset panel on video change`, `test(list): add Cnext conflict fixture`

## 8. Docs & talking to the owner

- **When a task is finished, update `docs/PROGRESS.md` (and `docs/DECISIONS.md` if you made or reversed a decision) in the same commit.**
- Update `.agents/rules/project-layout.md` when files are added, moved, or removed.
- Keep `README.md` beginner-friendly (Windows, Chrome/Edge "Load unpacked" steps).
- Reply in **English**, simple and beginner-friendly. Report what changed, section 6 results, commit hash(es), the manual check steps, and the Ponytail "skipped / risks" lines. If a request conflicts with this file, explain the risk and ask first.

## Where to find more

- `docs/PLAN.md` — Goal, non-goals, milestones P01–P10, and the 10-video acceptance set.
- `docs/PROGRESS.md` — Current state, next prompt, open manual checks, backlog.
- `docs/DECISIONS.md` — Architecture decision log (ADR-NN).
- `.agents/rules/extension-mv3.md` — Manifest, permissions, toolbar/shortcut, YouTube SPA navigation, Shadow DOM panel, seeking.
- `.agents/rules/youtube-data.md` — Where each piece of data lives in YouTube's page/API and how to request it politely.
- `.agents/rules/extraction-heuristics.md` — Source labels, noise filter, timestamp parsing, recipe/list/review/classifier rules.
- `.agents/rules/testing.md` — `tests/run_all.js`, fixtures, expected outputs, fail-first discipline.
- `.agents/rules/project-layout.md` — Directory tree and script load order.
- `.agents/rules/release-checklist.md` — Manual release steps (`@release-checklist`).
- `.agents/rules/audit-rubric.md` — Manual read-only audit rubric (`@audit-rubric`).
- `.agents/skills/add-fixture/SKILL.md` — Capture and anonymise a video as a test fixture.
- `.agents/skills/fix-extraction/SKILL.md` — Fix a video that extracts wrong, without breaking the others.
