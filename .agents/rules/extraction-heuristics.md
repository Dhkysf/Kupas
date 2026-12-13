---
trigger: glob
globs: "src/core/**, tests/**"
description: Item format, source labels, description noise filter, timestamp parsing, and the recipe/list/review/classifier extraction rules (Indonesian + English).
---

# Extraction Heuristics

All keyword lists live in `src/core/lexicon.js` (Indonesian + English). Never copy a list into another file.

## Item format (ADR-02)
- Every extractor returns items `{ text, t, source, detail }`: `t` = seconds or `null`; `source` ∈ `chapter`, `auto_chapter`, `description`, `comment_pinned`, `comment_creator`, `comment_viewer`, `transcript`; `detail` = e.g. `{ likes: 2800 }` or `{ group: "Bumbu halus" }`.
- Results are `{ ok, items, groups?, warnings[], notFound? }`. Warnings are codes (`rank_missing`, `count_mismatch`, `sources_disagree`, `steps_not_written`, `description_only_links`) rendered via i18n.
- Text is trimmed and de-duplicated but otherwise unchanged (no spelling fixes, no translation).

## Description noise filter
Keyword matching uses whole-word / whole-phrase, case-insensitive, Unicode-aware boundaries (`Kupas.compileWordList`), never raw substrings (so `2 buah belimbing` survives `beli`).
Drop a line when it:
- contains a URL (`http`, `www.`, `.com/`, `.link/`, `s.shopee`, `tokopedia`, `invol.co`, `linktr.ee`) or is only `@handle`s (`url` / `social`);
- contains an e-mail address or `[email]` placeholder (`email`);
- is hashtags only (`hashtag`), or a separator (`====`, `----`, `____`, `separator`; lone `-` is kept);
- is emoji/arrow-only with no letters or digits (`👇👇👇`, `emoji`);
- is promo text (`promo`): voucher, code/kode, claim, checkout, diskon/discount, promo, "beli di", belinya, "link di bawah", "link dibawah", affiliate, pembelian, "official store", belanja, "support channel", saweria, trakteer, nyawer, member, copyright, "do not own", sub_confirmation;
- is social/sign-off (`social`): subscribe, follow, instagram, twitter, tiktok, facebook, "social media", "business email", "music:", "musik:", "thank you";
- is an orphan header (`orphan_header`): a header line (ends with `:`, all caps, or spaced letters like `V I D E O S`) whose entire block until the next blank line, separator, or kept line was removed.
Keep the remaining lines in order with `t` = first timestamp on the line (or `null`). Empty-line runs collapse to one; leading/trailing blanks are dropped. If the description had text but zero lines were kept, emit `description_only_links`.

## Timestamps
- Formats: `m:ss`, `mm:ss`, `h:mm:ss`. Line shapes: `0:45 Title`, `00:45 - Title`, `Title - 0:45`, `1. 0:14 - Neon nights`, `#3 Title (2:10)`.
- A block counts as a timestamp list only with ≥ 3 timestamps in increasing order. Ignore single timestamps inside normal sentences.
- Do not use a timestamp beyond the video length when the length is known. `Kupas.isSeekable(t, lengthSeconds)` returns `true` only for finite `t >= 0` that is `<= lengthSeconds` when `lengthSeconds` is known.
- `buildOverview` returns `nav` (chapters when present, otherwise `timestampList`) and `navDuplicates` (`true` when chapters and `timestampList` have the same times).

## Recipe
- **Work on `overview.description.kept`**, never on the raw description. Strip a leading bullet (`-`, `•`, `*`) for display only; keep the original line in `detail.raw`.
- **Ingredient line:** after stripping a leading bullet, starts with a quantity (`2`, `1/2`, `½`, `2,5`, `1.5`, `2-3`, `135`) and/or contains a `LEXICON.units` word, AND is short (≤ 10 words), AND has no timestamp (`findTimestamps` empty), AND is not a numbered step (`1. Campur ...`, `2) ...`).
- **Block acceptance & groups:** accept candidate lines only after a `LEXICON.ingredientHeaders` header or when ≥ 3 candidate lines are consecutive. A header line (ends with `:`, or contains `:` with a 1–4 word non-quantity prefix, or short all-caps) followed by ≥ 1 ingredient starts a group with title as written. Blank lines inside a block do not end it when the next line is an ingredient; lone `-` ends a group; headers with no ingredients after them are ignored.
- **Steps:** block after `LEXICON.recipeStepHeaders`, or ≥ 3 sequentially numbered lines (`1.`, `2.`, `3.`) averaging > 30 chars (`source: "description"`).
- **Fallbacks & warnings:** when no written steps: (a) chapters (`steps_not_written`); (b) loaded transcript segments matching a unit or `LEXICON.cookingVerbs`, max 20, sorted by time (`steps_from_transcript`); (c) nothing → `steps_not_written` + `needsTranscript: true`. Ingredients may fall back to `comment_pinned` / `comment_creator` when the description has none. `hasRecipe = totalIngredients >= 3 || writtenSteps.length > 0`. `Kupas.recipeToText(recipe, labels)` formats Ingredients + Steps for Copy.

## List
- **Creator-first priority → `primary`:** (a) creator/auto chapters with names; (b) description timestamp list when `!overview.navDuplicates`; (c) pinned/creator comment list (≥ 3 lines with rank prefix or seekable timestamp); (d) rank-only chapters (`Nomor 10`, `Number 10`, `No. 10`, `#10`, `Top 10` → `{ text: null, detail: { rank, raw } }`, UI shows "name not written").
- **Viewer lists** (non-pinned, non-creator comments): ≥ 5 lines each with a seekable timestamp or written number prefix (`1.`, `1)`, `#1`, `# 1`); header/footer lines skipped; highest `likes` (`parseCount`) wins. Becomes `primary` only when no creator source exists; otherwise goes to `candidates` (never mixed into creator data). `detail.likes` is always set.
- **Non-ranked chapters** (`LEXICON.nonRankedChapters`: `Intro`, `Pendahuluan`, `Bonus`, `Honorable Mentions`, `Sebutan terhormat`, `Outro`, `Kesimpulan`) go to `nonRanked` in time order, never numbered.
- **Mostly-ranked chapters (75 % rule):** when ≥ 3 non-lexicon chapters exist and ≥ 75 % carry a written rank (`parseRankPrefix` or `parseRankOnly`), every remaining chapter without a written rank moves to `nonRanked` in time order (creator text unchanged); below 75 %, behaviour is unchanged.
- **Notes:** pinned/creator comments not used as `primary` that mention ranks (`🎬 number 6: ...`) go to `notes` with their written rank.
- **No invented ranks:** `detail.rank` is set only when the creator/commenter wrote a rank; otherwise `null`.
- **Warnings:** `rank_missing` when written ranks have a gap; `count_mismatch` when `titleCount` (number ≥ 3 at title start or after `top`) differs from `primary.items.length` AND no `rank_missing` explains it; `sources_disagree` when a note or candidate gives a non-containing name for the same written rank.
- **`hasList`:** `(titleCount !== null || LEXICON.listTitleWords in title)` AND `primary.items.length >= 3`. `Kupas.listToText(list, labels)` formats warnings, primary, non-ranked, notes, and candidates for Copy.

## Review
- **Three keyword groups (`src/core/lexicon.js`):** `reviewVerdict`, `reviewCons`, `reviewPros` (plus combined `reviewKeywords` for compatibility). Compiled with `{ indonesianNya: true }` so Indonesian `-nya` / `nya` suffixes (`minusnya`, `kekurangannya`, `kelebihannya`, `kesimpulannya`) match while `plus` never matches `A300+` or `chip+`. `reviewCons` keeps `kekurangan`/`kekurangannya` and excludes bare `kurang` (too noisy due to common phrases like `kurang lebih`).
- **Highlights:** chapters matching a group (`detail.kind` = `verdict` | `cons` | `pros`), skipping `t === 0` when `chapters.length > 1`; ordered `verdict` → `cons` → `pros`, sorted by `t` within each group.
- **Chapters & notes:** `chapters` keeps all chapters for full navigation; `notes` keeps only `comment_pinned` / `comment_creator` (with `detail.likes`). Viewer comments are never used.
- **Transcript hits:** when transcript is loaded, each matching segment is its own hit with its own `t`, `text` (as written, no joining), and `detail.kind`. `detail.context: { before, after }` includes the neighbouring segment only when that neighbour is not itself a hit (otherwise `null`), so no line is shown twice. Capped at 15 (keep `verdict` first, then `cons`, then `pros`, then sort kept by `t`).
- **Status & Copy:** `needsTranscript` = no transcript loaded; `hasReview = highlights.length >= 1 || transcriptHits.length >= 3`; warning `no_written_review` when `highlights.length === 0`. `Kupas.reviewToText(review, labels)` formats highlights, transcript hits, and notes. Never build pros/cons lists from viewer comments or invent text.

## Classifier
- `Kupas.classifyVideo({ recipe, list, review })` (`src/core/classify.js`) reuses the extractor results (no second keyword system):
  - `recipe = hasRecipe ? 2 + (written steps from description ? 1 : 0) : 0`
  - `list = hasList ? 2 + (titleCount !== null ? 1 : 0) : 0`
  - `review = hasReview ? 2 + (highlights include a verdict ? 1 : 0) : 0`
- Highest score wins; ties break `recipe > list > review`; all zero → `overview`.
- All tabs stay available and clickable; empty tabs are muted with `"Nothing found for this video"`.
