---
trigger: model_decision
description: Full directory tree of the repository and the content-script load order. Read when adding, moving, or looking for files.
---

# Project Layout

Target layout. Items marked *(P0x)* do not exist until that prompt lands. Update this file whenever files are added, moved, or removed.

```
manifest.json
_locales/
  en/messages.json
  id/messages.json
icons/                      16/32/48/128 px PNG (P10; until then Chrome shows a default letter icon)
src/
  background/worker.js      toolbar + shortcut -> "kupas:toggle" message
  core/                     pure functions, Node-testable
    ns.js                   creates globalThis.Kupas
    youtube.js              videoIdFromUrl, textOf, parseWatch
    lexicon.js              ID + EN keyword lists + compileWordList
    numbers.js              like-count parsing
    pagedata.js             find + decode ytInitialData / player response / ytcfg
    comments.js             comment entities, pinned, creator, likes
    transcript.js           transcript normalization
    text.js                 formatTime, parseTimestamp, findTimestamps, parseTimestampList, cleanDescription
    overview.js             isSeekable, buildOverview, overviewToText
    recipe.js               extractRecipe, recipeToText
    list.js                 extractList, listToText
    review.js               extractReview, reviewToText
    classify.js             classifyVideo (default tab from extractor results)
  content/
    fetch.js                watch page + comments requests + per-video cache
    transcript.js           reads YouTube's transcript panel on user click + getCachedTranscript
    settings.js             chrome.storage.sync settings (kupas.settings) + debug-gated Kupas.log
    main.js                 video ID, YouTube navigation, toggle handling
  panel/
    panel.js                Shadow DOM drawer, tabs, items, seek, copy
    panel.css.js            CSS as a string constant for the shadow root
tests/
  run_all.js
  helpers/harness.js
  unit/*_test.js            agents, classify, comments, fetch, fixtures, list, main, numbers, overview, pagedata, recipe, repo_check, review, settings, text, transcript, youtube
  fixtures/videos/<id>/     watch.json, comments.json, expected.json (transcript.json in P03)
  fixtures/raw/             git-ignored raw captures
tools/
  serve.js                  static dev server on http://localhost:8766 (repo files only)
  preview.html              fake watch page that loads the content scripts with stubbed chrome.* APIs (fixtures from P02)
  chrome_stub.js            chrome.i18n / runtime / storage stubs for preview.html
  capture_fixture.js        fetch + trim + anonymise a video into tests/fixtures/
  pack.js                   (P10) allowlisted zip for release
docs/
  PLAN.md  PROGRESS.md  DECISIONS.md
.agents/rules/*.md  .agents/skills/*/SKILL.md
AGENTS.md  README.md  LICENSE  PRIVACY.md (P10)  .gitignore
```

## Content-script load order (`manifest.json`)
1. `src/core/ns.js`
2. other `src/core/*.js` (dependency order: `lexicon`, `numbers`, `text`, `pagedata`, `youtube`, `comments`, `transcript`, `overview`, `recipe`, `list`, `review`, `classify`)
3. `src/content/fetch.js`, `src/content/transcript.js`, `src/content/settings.js`, `src/content/main.js`
4. `src/panel/panel.css.js`, `src/panel/panel.js`

`tools/preview.html` loads the same files in the same order (tests check it matches the manifest).
