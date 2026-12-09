---
trigger: glob
globs: "src/core/**, src/content/**, tools/capture_fixture.js, tests/fixtures/**"
description: Where each piece of YouTube data lives (watch page JSON, comments API, transcript candidates), how to parse it defensively, and how to request it politely.
---

# YouTube Data Rules

Facts below were measured on 10 real videos on 2026-12-08. YouTube changes these structures without notice: parse defensively and keep fixtures up to date.

## Watch page (`GET https://www.youtube.com/watch?v=<id>`, same origin, credentials included)
- The HTML contains `var ytInitialData = {...};` and `var ytInitialPlayerResponse = {...};`. Find the assignment, then decode exactly one JSON value from that position (a balanced-brace scan that respects strings). Never regex the whole object.
- `ytcfg.set({...})` holds `INNERTUBE_API_KEY`, `INNERTUBE_CLIENT_VERSION`, `VISITOR_DATA`, `HL`, `GL`.
- **Title:** `playerResponse.videoDetails.title`, else `videoPrimaryInfoRenderer.title` (runs).
- **Channel:** `videoDetails.author`, else `videoOwnerRenderer.title`.
- **Length:** `videoDetails.lengthSeconds` (can be missing; `"0"`, `isLive: true`, and `isUpcoming: true` are treated as unknown `null`).
- **Description:** `videoDetails.shortDescription`, else `videoSecondaryInfoRenderer.attributedDescription.content`. YouTube may auto-translate the description into the UI language while chapters stay in the original language (seen on Cnext). Show what YouTube returns.
- **Creator chapters:** `...decoratedPlayerBarRenderer...playerBar.multiMarkersPlayerBarRenderer.markersMap[].value.chapters[].chapterRenderer` → `title.simpleText`, `timeRangeStartMillis`.
- **Auto chapters ("key moments"):** `macroMarkersListItemRenderer` inside `engagementPanels` → `title`, `timeDescription`. Label as `auto chapter` and use only when no creator chapters exist.
- **Caption tracks:** `playerResponse.captions.playerCaptionsTracklistRenderer.captionTracks[]` → `baseUrl`, `languageCode`, `kind` (`asr` = auto-generated).
- **Transcript panel params:** `getTranscriptEndpoint.params` inside `engagementPanels`.
- `playabilityStatus.status` other than `OK` (e.g. `LOGIN_REQUIRED`, age-restricted) can hide `videoDetails` and captions; fall back to `ytInitialData` fields and show what is missing.

## Comments (first page)
- Continuation token: the `itemSectionRenderer` with `sectionIdentifier == "comment-item-section"` → first `continuationCommand.token`.
- `POST /youtubei/v1/next?prettyPrint=false` (add `key=<INNERTUBE_API_KEY>` when present), JSON body `{ context: { client: { clientName: "WEB", clientVersion, hl, gl, visitorData } }, continuation: token }`, headers `Content-Type: application/json`, `X-YouTube-Client-Name: 1`, `X-YouTube-Client-Version`.
- Comment data: `frameworkUpdates.entityBatchUpdate.mutations[].payload.commentEntityPayload` → `properties.commentId`, `properties.content.content`, `author.isCreator`, `toolbar.likeCountNotliked`, `toolbar.replyCount`. Pinned: the matching `commentViewModel` (same `commentId`) has `pinnedText`.
- Default order is "Top comments"; the first page has about 20.
- Like counts are localised strings: `"2,8 rb"`, `"1,5 rb"`, `"1.5K"`, `"12"`, `""`. Parse them in `src/core/numbers.js` (rb/K = thousand, jt/M = million, comma or dot decimal); empty = 0.
- Do not keep author names: the panel shows "creator", "pinned", or "viewer", never the commenter's name.

## Transcript (ADR-12)
- Read from YouTube's own transcript engagement panel on the page (`src/content/transcript.js`), only on user click. No network request is made for the transcript.
- **Dead direct methods** (measured 2026-12-10, logged in, Chrome, 4 videos): `timedtext` `&fmt=json3` → HTTP 200 with 0 bytes; `youtubei/v1/get_transcript` → HTTP 400 (with and without credentials). Never fake or generate YouTube tokens.
- **Selectors** (all in `SELECTORS` at the top of `src/content/transcript.js`):
  - **Rule:** scope YouTube buttons to the real element type and pick the visible one (`getClientRects().length > 0`); `id`s like `#expand` and `#collapse` are reused across hidden and decoy elements.
  - Description expander (measured 2026-12-10, 8 `#expand`/`#collapse` elements in document order): hidden `ytd-text-inline-expander` outside `#description` (`tp-yt-paper-button#expand` + `#collapse`), then inside `#description` the real `ytd-text-inline-expander > tp-yt-paper-button#expand` (`"...more"`), an empty `div#expand` (visible even when expanded) + hidden `div#collapse`, the real `ytd-text-inline-expander > tp-yt-paper-button#collapse` (`"Show less"`), and another hidden `div` pair outside `#description`.
  - Open button: `ytd-video-description-transcript-section-renderer button` (pick first visible; if missing, click visible `#description ytd-text-inline-expander > tp-yt-paper-button#expand` once, remember its `ytd-text-inline-expander`, and collapse via that same expander's `:scope > tp-yt-paper-button#collapse` after waiting until visible).
  - Chips: if the "In this video" panel opens, click the Transcript chip.
  - Rows: `transcript-segment-view-model` (`.ytwTranscriptSegmentViewModelTimestamp` + `span[role="text"]`, ignoring `.ytwTranscriptSegmentViewModelTimestampA11yLabel`), falling back to legacy `ytd-transcript-segment-renderer` (`.segment-timestamp` + `.segment-text`).
  - Lazy list: scroll the rows' scrollable ancestor to the bottom in steps (≤ 20 s, ≤ 5000 rows, 2 stable checks), then normalize via `Kupas.normalizeTranscript`. If it stops at `MAX_ROWS` or `LAZY_TIMEOUT_MS` while rows are still growing, return `{ ok: true, segments, layout, truncated: true }` and show a muted `transcript_truncated` note in panel transcript sections.
  - Cleanup: if Kupas opened the panel, click its visible close button (`findVisible(SELECTORS.panelCloseBtn, panel)`) in `finally` and restore `window.scrollY` + focus. If the page video changed before cleanup (`currentPageVideoId() !== videoId`), skip `window.scrollTo`, focus restore, description collapse, scroller restore, and the "last visible panel" fallback (only close `openedPanel` if still connected).
  - Cache: per-video transcript cache is capped at 30 videos (LRU; reading re-inserts; in-flight reads live in a separate map and are never evicted).
- **Failure reasons:** `no_transcript_button`, `panel_timeout`, `no_rows`, `video_changed`. Verify selectors on a live page when rows come back zero.

## Parsing rules
- Known paths first; a recursive `walk(obj, key)` only as a fallback.
- Never throw on unexpected shapes. Return `{ ok: false, reason }` (`no_chapters`, `no_comments`, `comments_disabled`, `no_transcript`, `blocked`, `parse_error`) and let the panel show it.
- Text helpers: `simpleText`, `runs[].text`, `content` — one helper `textOf(node)` in `src/core/`.

## Requests (ADR-07)
- Only after the drawer opens or Refresh is pressed. One watch page + one comments page + one transcript per video, cached per video ID (capped at 30 videos, LRU; reading re-inserts; in-flight Promises are never evicted). At most one retry on a network error, or one retry with `credentials: "omit"` on comments HTTP 401/403.
- No requests to any host other than `www.youtube.com`.
