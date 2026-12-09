# Plan — Kupas

> Name from the Indonesian phrase "kupas tuntas" (to peel open / go through thoroughly).

## 1. Goal

A Chrome/Edge extension that, on a YouTube watch page, shows a side panel with tidy notes for the current video:

- **Recipe** — ingredients (grouped by section) + steps.
- **List** — the ranked/numbered items of a "Top N" video, each with a jump-to-time button.
- **Review** — quick navigation to the verdict, pros, and cons, plus the matching transcript lines.
- **Overview** — chapters + cleaned description for anything else.

Anyone can use it: **no AI, no API key, no account, no strong PC**. It only reads what is already on the page.

## 2. Non-goals (v0.1)

- No AI summaries, no "smart" rewriting, no translation.
- No Firefox, no mobile, no YouTube Shorts.
- No own server, sync, accounts, or analytics.
- No bulk/background scraping: data is fetched only when the user opens the panel.
- No reading on-screen text from the video frames (OCR).

## 3. Honest limits (from the 10-video check)

- If the creator only **says** something (never writes it), the extension can show the transcript lines around it, not a clean list.
- Review videos rarely have written pros/cons. Review mode = navigation + transcript keyword hits.
- Viewer comments can be wrong or disagree with the creator. Those items are always labelled and conflicts are shown.

## 4. Where the data comes from

| Source | Example in the acceptance set | Label shown to the user |
|---|---|---|
| Creator chapters | gameranx: 20 game names | `chapter` |
| YouTube auto chapters ("key moments") | — | `auto chapter` |
| Description | Rudy Choirudin: ingredients + numbered steps | `description` |
| Pinned / creator comment | Cnext: "number 6 was trimmed" | `pinned comment` / `creator comment` |
| Top viewer comments | GadgetIn HP list (2.8K likes), FrostyBlox 42 timestamps | `viewer comment · 2.8K likes` |
| Transcript (subtitles) | GTID monitor review (nothing else exists) | `transcript 3:12` |

## 5. Architecture (short)

```
toolbar click / shortcut
  -> src/background/worker.js  (sends "toggle" to the tab)
  -> src/content/main.js       (knows the current video ID, follows YouTube navigation)
  -> src/content/fetch.js      (watch page HTML, comments; same origin; cached per video)
  -> src/content/transcript.js (reads YouTube's transcript panel on user click, ADR-12)
  -> src/core/*                (pure: parse -> clean -> extract recipe/list/review -> classify)
  -> src/panel/*               (Shadow DOM drawer: tabs, items with source chips, click = seek, Copy)
```

`tools/preview.html` renders the panel from saved fixtures without YouTube, so the agent can test the UI in its browser.

## 6. Milestones (one prompt each, run in order)

| # | Prompt | Result | Done when |
|---|---|---|---|
| P01 | Scaffold | Repo skeleton, manifest, i18n, toolbar toggle, empty drawer, test runner, `agents_test` + `repo_check_test`, `serve.js`, README, LICENSE | Owner loads it unpacked in Chrome + Edge and the drawer opens/closes on a watch page |
| P02 | Data layer | Watch page parse (title, channel, description, chapters, caption tracks), first page of comments (pinned/creator/likes), `capture_fixture.js`, 10 fixtures, "raw data" debug tab | All 10 fixtures parse; debug tab shows the same data on the live page |
| P03 | Transcript spike | Try the transcript methods on the owner's browser, pick one, implement + ADR | Transcript shows for videos with subtitles; clean "no transcript" otherwise |
| P04 | Panel framework | Text utils, timestamps, noise filter, source chips, tabs, click-to-seek, Copy, dark/light theme | Overview tab works on all fixtures |
| P05 | Recipe mode | Ingredients (sections), steps, chapter outline + transcript fallback | Acceptance rows 1–3 |
| P06 | List mode | Chapters / description / comment lists, rank without name, conflicts | Acceptance rows 4–7 |
| P07 | Review mode | Keyword chapter navigation, transcript hits, pinned comment | Acceptance rows 8–10 |
| P08 | Classifier + polish | Default tab, empty states, settings (default tab + debug; no UI language setting, ADR-10), keyboard shortcut | Each acceptance video opens on the right tab |
| P09 | Audit | `/ponytail-audit` with `@audit-rubric`, then fix prompts | No open Must-fix |
| P10 | Release v0.1.0 | Icons, `PRIVACY.md`, packed zip, GitHub Release; store listing optional | `@release-checklist` complete |

Prompts may be split (P05b, …) if a step grows. Each prompt updates `docs/PROGRESS.md`.

## 7. Acceptance set (the owner's 10 videos, checked 2026-12-08)

| # | Video | Type | Expected result |
|---|---|---|---|
| 1 | `PzSHErWPv1M` Luvita Ho — cheddar cheesecake | Recipe | 9 ingredients from description. Steps: "not written — see transcript" + transcript lines with units |
| 2 | `5zHFg0F1_Ao` Willgoz — ayam goreng ketumbar | Recipe | Ingredients in 3 groups (main, Bumbu halus, Sambal rawit). Voucher lines removed. Steps = 5-chapter outline |
| 3 | `LCx46_E4th0` Rudy Choirudin — es pisang ijo | Recipe | Ingredients in 4 groups (BAHAN 1–4) + 7 numbered steps. Shop links removed |
| 4 | `n1j8vqOqcYg` gameranx — 20 horror games | List | 20 named items from chapters (Intro/Bonus kept as non-ranked) |
| 5 | `0QqQwvTf1vY` Cnext — 10 action films 2026 | List | Ranks 10…1 without names (chapter says only "Number N"), warning "rank 6 missing", pinned creator note shown, viewer list shown as a separate, labelled candidate |
| 6 | `xYnJFR-GE0w` FrostyBlox — 42 Roblox games | List | 42 items from the viewer timestamp comment, labelled "viewer comment" |
| 7 | `QxUnueSg1Rs` GadgetIn — HP recommendations | List | Price-range chapters + phone names from the top comment, labelled; creator's typo "2 - 1.5 Juta" shown as written |
| 8 | `oPZY7nKtUTc` GadgetIn — Itel A300+ review | Review | Jump buttons, "Kesimpulan" highlighted first; transcript keyword hits |
| 9 | `RcakhQN0lOM` GTID — Skyworth monitor review | Review (opens on Overview) | Description is only links → "nothing written"; no chapters and no transcript before the user asks, so it opens on Overview by default; transcript keyword hits on demand |
| 10 | `8FE9HxKxeWY` okemudin — ASUS ProArt P16 review | Review | "Minus", "Kekurangan ARM", "Kesimpulan" highlighted; transcript keyword hits |

## 8. Risks

- **YouTube changes its page data** → parsers are defensive, fixtures catch breakage, `fix-extraction` skill is the repair loop.
- **Transcript access** is unverified (could not be tested from outside a real browser) → P03 is a spike before building on it.
- **Store publishing** needs a privacy policy and screenshots; Chrome Web Store has a one-time developer fee (check current price), Edge Add-ons is free.
