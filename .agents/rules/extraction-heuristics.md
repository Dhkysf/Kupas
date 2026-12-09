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
- **Ingredient line:** starts with a quantity (`2`, `1/2`, `½`, `1,5`, `2-3`, `-135 ml` → strip the leading dash) and/or contains a unit. Units ID: gr, g, gram, kg, ons, ml, l, liter, sdm, sdt, sendok, gelas, cangkir, butir, buah, biji, siung, ruas, lembar, batang, ekor, potong, bungkus, saset, sachet, secukupnya, sejumput. EN: g, kg, ml, l, cup(s), tbsp, tsp, oz, lb, pinch, clove(s), piece(s), slice(s), to taste.
- **Group header:** a short line ending with `:` or a short all-caps line (`BAHAN 1 :`, `Bumbu halus :`, `Sambal rawit :`, `Ingredients`, `For the sauce:`). A lone `-` line is a group break. Header text is shown as written.
- **Steps:** the block after a header matching `cara membuat|cara memasak|cara bikin|langkah|instructions|method|directions|steps`, numbered or one step per line, until the next header or noise.
- **Fallbacks, in order:** steps not written → creator chapters as an outline (warning `steps_not_written`) → transcript lines containing a unit or a cooking verb (masukkan, aduk, goreng, panggang, kukus, rebus, tumis, add, mix, bake, fry, boil) with timestamps, max 20.
- Ingredients can also come from a pinned/creator comment when the description has none.

## List
- **Priority:** creator chapters with names → description timestamp list → pinned/creator comment list → viewer comment with the most likes that has a timestamp list or a numbered list of ≥ 5 → chapters without names.
- **Rank without name:** chapter titles like `Nomor 10`, `Number 10`, `No. 10`, `#10`, `Top 10` → item `{ rank: 10, text: null }`, shown as "name not written" + jump button.
- Non-ranked chapters (`Intro`, `Pendahuluan`, `Bonus`, `Honorable mentions`, `Sebutan terhormat`, `Outro`, `Kesimpulan`) stay in the list but are not numbered.
- **Warnings:** a rank gap (10…1 without 6) → `rank_missing`; the number in the title (`10 Film`, `42 Game`, `20 Scariest`) differs from the items found → `count_mismatch`; two sources give different names for the same rank → `sources_disagree`, show both. Never merge sources silently.

## Review
- **Navigation:** all chapters, with the ones matching review keywords pinned on top and highlighted: kesimpulan, minus, kekurangan, kelebihan, plus, nilai, worth it, sayangnya, verdict, conclusion, pros, cons, final thoughts, should you buy.
- **Transcript hits:** segments containing those keywords, with one segment of context before and after, max 15, sorted by time.
- Show the pinned/creator comment when present. Never build a pros/cons list from viewer comments.

## Classifier
- Score each type from the title, description, and chapters: recipe (resep, recipe, cara membuat, how to make, + ingredient lines), list (`^\d+ ` / `top \d+` / `\d+ (game|film|hp|...)` in the title, ranked chapters, rekomendasi), review (review, ulasan, unboxing, vs, worth it, kesimpulan chapter).
- All tabs are always available; the drawer opens on the highest score. Tie or all zero → Overview (chapters + cleaned description).
