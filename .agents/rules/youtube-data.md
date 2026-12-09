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
- **Length:** `videoDetails.lengthSeconds` (can be missing).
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

## Transcript (NOT verified yet — P03 spike landed; P03b decides)
P03 added a temporary "Run transcript test" button (`Kupas.testTranscript`) in the debug drawer that probes `timedtext`, `get_transcript`, and `get_transcript_omit` in order. Results from the owner's browser will be recorded in an ADR in `docs/DECISIONS.md` in P03b.
Candidates, to be tried in the owner's browser in this order:
1. `captionTracks[].baseUrl` + `&fmt=json3` → `events[].segs[].utf8`, `tStartMs`.
2. `POST /youtubei/v1/get_transcript` with `{ context, params }` → `transcriptSegmentRenderer` (`startMs`, `snippet`).
3. Open YouTube's own transcript panel and read `ytd-transcript-segment-renderer` nodes (last resort; touches YouTube UI).
Prefer a manual track in the video's language over `asr`. Record the chosen method and why in `docs/DECISIONS.md`.

## Parsing rules
- Known paths first; a recursive `walk(obj, key)` only as a fallback.
- Never throw on unexpected shapes. Return `{ ok: false, reason }` (`no_chapters`, `no_comments`, `comments_disabled`, `no_transcript`, `blocked`, `parse_error`) and let the panel show it.
- Text helpers: `simpleText`, `runs[].text`, `content` — one helper `textOf(node)` in `src/core/`.

## Requests (ADR-07)
- Only after the drawer opens or Refresh is pressed. One watch page + one comments page + one transcript per video, cached per video ID for the tab's life. At most one retry on a network error, or one retry with `credentials: "omit"` on comments HTTP 401/403.
- No requests to any host other than `www.youtube.com`.
