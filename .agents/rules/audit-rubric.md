---
trigger: manual
description: Manual read-only audit rubric (privacy, permissions, DOM safety, YouTube breakage, extraction quality) and the AUDIT.md report format.
---

# Audit Rubric

## Rules
- **Read-only:** do not edit application code during an audit.
- **Output:** write findings to `AUDIT.md` at the repo root (git-ignored; never commit it). Save after each area so a cut-off keeps progress.
- **Evidence:** label every finding `Verified` (reproduced or seen in code/command output) or `Suspected` (needs a live browser to confirm).

## Audit areas
1. **Privacy & permissions:** manifest permissions/host permissions, no requests outside `www.youtube.com`, no requests before the drawer opens, no commenter names stored or shown, `chrome.storage` contents, fixtures anonymised.
2. **Code safety:** no `innerHTML`/`eval`/remote code, page text always rendered as text, links not clickable, error states instead of thrown errors.
3. **YouTube resilience:** behaviour when chapters/comments/transcript/`videoDetails` are missing, comments disabled, age-restricted or members-only videos, live streams, Shorts URLs, fast navigation between videos (stale results from the previous video).
4. **Extraction quality:** every acceptance video in `docs/PLAN.md` §7 vs its `expected.json`; false positives of the noise filter and ingredient detector; warnings shown when sources disagree.
5. **UI & accessibility:** keyboard use (open, tabs, Escape), focus handling, contrast in dark and light themes, i18n completeness (en + id).
6. **Docs & tests:** `AGENTS.md`/rules drift from the code, `PROGRESS.md` accuracy, test gaps.

## `AUDIT.md` format
1. `## 1. What this repo does`
2. `## 2. Main flow map` (toggle → fetch → core → panel)
3. `## 3. Findings` grouped into `### Must fix`, `### Should fix`, `### Nice to have` — each with `Where`, `Effort` (`S`/`M`/`L`), `Status` (`Verified`/`Suspected`), `What this is`, `Problem`, `Fix`.
4. `## 4. Checked and fine`
5. `## 5. Commands run and their results` (table)
6. `## 6. Fix plan` — ready prompts, max 3 findings each, with suggested reasoning level and commit message.
