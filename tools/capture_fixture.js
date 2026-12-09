"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { loadCore, ROOT } = require("../tests/helpers/harness");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const HANDLE_RE = /(^|[\s(])@[A-Za-z0-9._-]{2,}/g;

function cleanEmails(str) {
  return typeof str === "string" ? str.replace(EMAIL_RE, "[email]") : str;
}

function cleanCommentText(str) {
  if (typeof str !== "string") return str;
  return cleanEmails(str).replace(HANDLE_RE, "$1@user");
}

function cleanCaptionUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  try {
    const u = new URL(rawUrl, "https://www.youtube.com");
    const keep = new URLSearchParams();
    for (const k of ["v", "lang", "kind", "name"]) {
      const v = u.searchParams.get(k);
      if (v !== null) keep.set(k, v);
    }
    const qs = keep.toString();
    return `/api/timedtext${qs ? `?${qs}` : ""}`;
  } catch {
    return null;
  }
}

function trimWatch(Kupas, { initialData, playerResponse, ytcfg }) {
  const parsed = Kupas.parseWatch({ initialData, playerResponse, ytcfg });
  const trimmedPlayer = {
    playabilityStatus: parsed.playability ? { status: parsed.playability } : undefined,
    videoDetails: playerResponse?.videoDetails
      ? {
          videoId: playerResponse.videoDetails.videoId,
          title: playerResponse.videoDetails.title,
          author: playerResponse.videoDetails.author,
          lengthSeconds: playerResponse.videoDetails.lengthSeconds,
          shortDescription: cleanEmails(playerResponse.videoDetails.shortDescription)
        }
      : undefined,
    captions:
      parsed.captionTracks.length > 0
        ? {
            playerCaptionsTracklistRenderer: {
              captionTracks: parsed.captionTracks.map((tr) => ({
                languageCode: tr.languageCode,
                kind: tr.kind === "asr" ? "asr" : undefined,
                name: tr.name ? { simpleText: tr.name } : undefined,
                baseUrl: cleanCaptionUrl(tr.baseUrl)
              }))
            }
          }
        : undefined
  };

  const resultsContents = [];
  if (parsed.title) {
    resultsContents.push({ videoPrimaryInfoRenderer: { title: { simpleText: parsed.title } } });
  }
  if (parsed.channel || parsed.description) {
    resultsContents.push({
      videoSecondaryInfoRenderer: {
        owner: parsed.channel
          ? { videoOwnerRenderer: { title: { simpleText: parsed.channel } } }
          : undefined,
        attributedDescription: parsed.description
          ? { content: cleanEmails(parsed.description) }
          : undefined
      }
    });
  }
  if (parsed.commentsToken) {
    resultsContents.push({
      itemSectionRenderer: {
        sectionIdentifier: "comment-item-section",
        contents: [
          {
            continuationItemRenderer: {
              continuationEndpoint: { continuationCommand: { token: parsed.commentsToken } }
            }
          }
        ]
      }
    });
  }

  const engagementPanels = [];
  const autoChapters = parsed.chapters.filter((c) => c.source === "auto_chapter");
  if (autoChapters.length > 0) {
    engagementPanels.push({
      engagementPanelSectionListRenderer: {
        content: {
          macroMarkersListRenderer: {
            contents: autoChapters.map((c) => ({
              macroMarkersListItemRenderer: {
                title: { simpleText: c.title },
                startTimeSeconds: c.t
              }
            }))
          }
        }
      }
    });
  }
  if (parsed.transcriptParams) {
    engagementPanels.push({ getTranscriptEndpoint: { params: parsed.transcriptParams } });
  }

  const creatorChapters = parsed.chapters.filter((c) => c.source === "chapter");
  const trimmedInitial = {
    currentVideoEndpoint: parsed.videoId ? { watchEndpoint: { videoId: parsed.videoId } } : undefined,
    contents: {
      twoColumnWatchNextResults: {
        results: { results: { contents: resultsContents } }
      }
    },
    playerOverlays:
      creatorChapters.length > 0
        ? {
            playerOverlayRenderer: {
              decoratedPlayerBarRenderer: {
                decoratedPlayerBarRenderer: {
                  playerBar: {
                    multiMarkersPlayerBarRenderer: {
                      markersMap: [
                        {
                          key: "DESCRIPTION_CHAPTERS",
                          value: {
                            chapters: creatorChapters.map((c) => ({
                              chapterRenderer: {
                                title: { simpleText: c.title },
                                timeRangeStartMillis: c.t * 1000
                              }
                            }))
                          }
                        }
                      ]
                    }
                  }
                }
              }
            }
          }
        : undefined,
    engagementPanels: engagementPanels.length > 0 ? engagementPanels : undefined
  };

  const trimmedYtcfg = {
    apiKey: ytcfg?.apiKey ? "REDACTED" : null,
    clientVersion: ytcfg?.clientVersion || null,
    visitorData: ytcfg?.visitorData ? "REDACTED" : null,
    hl: ytcfg?.hl || null,
    gl: ytcfg?.gl || null
  };

  return {
    initialData: trimmedInitial,
    playerResponse: trimmedPlayer,
    ytcfg: trimmedYtcfg
  };
}

function trimComments(Kupas, rawComments) {
  if (!rawComments || typeof rawComments !== "object") return {};
  const parsed = Kupas.parseComments(rawComments);
  if (!parsed.ok) return {};

  return {
    onResponseReceivedEndpoints: [
      {
        reloadContinuationItemsCommand: {
          continuationItems: parsed.comments.map((c) => ({
            commentThreadRenderer: {
              commentViewModel: {
                commentViewModel: {
                  commentId: c.id,
                  ...(c.isPinned ? { pinnedText: { simpleText: "Pinned" } } : {})
                }
              }
            }
          }))
        }
      }
    ],
    frameworkUpdates: {
      entityBatchUpdate: {
        mutations: parsed.comments.map((c) => ({
          payload: {
            commentEntityPayload: {
              properties: {
                commentId: c.id,
                content: { content: cleanCommentText(c.text) }
              },
              author: { isCreator: c.isCreator },
              toolbar: {
                likeCountNotliked: String(c.likes ?? 0),
                replyCount: String(c.replies ?? 0)
              }
            }
          }
        }))
      }
    }
  };
}

function printSummary(videoId, watchData, commentsData, Kupas) {
  const w = Kupas.parseWatch(watchData);
  const c = Kupas.parseComments(commentsData);
  const firstChap = w.chapters[0] ? `${w.chapters[0].t}s "${w.chapters[0].title}"` : "none";
  const lastChap =
    w.chapters.length > 0
      ? `${w.chapters[w.chapters.length - 1].t}s "${w.chapters[w.chapters.length - 1].title}"`
      : "none";
  const langs = w.captionTracks.map((t) => `${t.languageCode}(${t.kind})`).join(", ") || "none";
  const pinnedCount = c.comments.filter((x) => x.isPinned).length;
  const creatorCount = c.comments.filter((x) => x.isCreator).length;
  const top3Likes = c.comments.slice(0, 3).map((x) => x.likes);

  console.log(`\n=== ${videoId} ===`);
  console.log(`Title:    ${w.title}`);
  console.log(`Channel:  ${w.channel}`);
  const lengthText = w.lengthSeconds != null ? `${w.lengthSeconds}s` : "unknown";
  console.log(`Length:   ${lengthText} | Playability: ${w.playability}`);
  console.log(`Chapters: ${w.chapters.length} (${w.chapters[0]?.source || "none"}) | first: ${firstChap} | last: ${lastChap}`);
  console.log(`Captions: ${langs}`);
  console.log(`Comments: ${c.comments.length} (pinned: ${pinnedCount}, creator: ${creatorCount}) | top 3 likes: [${top3Likes.join(", ")}]`);
}

async function main() {
  const args = process.argv.slice(2);
  const videoId = args.find((a) => !a.startsWith("--"));
  const doPrint = args.includes("--print");

  if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    console.error("Usage: node tools/capture_fixture.js <11-char-videoId> [--print]");
    process.exit(1);
  }

  const Kupas = loadCore();
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}&hl=id&gl=ID`;
  const res = await fetch(watchUrl, {
    headers: {
      "User-Agent": UA,
      "Accept-Language": "id-ID,id;q=0.9,en;q=0.8"
    }
  });

  if (!res.ok) {
    console.error(`Watch page HTTP ${res.status} for ${videoId}`);
    process.exit(1);
  }
  if (res.url && /consent\.(youtube|google)\.com/i.test(res.url)) {
    console.error(`Redirected to consent page: ${res.url}`);
    process.exit(1);
  }

  const html = await res.text();
  if (/consent\.(youtube|google)\.com/i.test(html) && !html.includes("ytInitialData")) {
    console.error(`Consent page returned for ${videoId}`);
    process.exit(1);
  }

  const initialData = Kupas.extractJsonVar(html, "ytInitialData");
  const playerResponse = Kupas.extractJsonVar(html, "ytInitialPlayerResponse");
  const ytcfg = Kupas.extractYtcfg(html);

  if (!initialData) {
    const status = playerResponse?.playabilityStatus?.status || "unknown";
    console.error(`Missing ytInitialData for ${videoId} (playability: ${status})`);
    process.exit(1);
  }

  const rawWatch = { initialData, playerResponse, ytcfg };
  const parsedWatch = Kupas.parseWatch(rawWatch);

  let rawComments = {};
  if (parsedWatch.commentsToken) {
    const nextUrl = new URL("https://www.youtube.com/youtubei/v1/next?prettyPrint=false");
    if (ytcfg.apiKey) nextUrl.searchParams.set("key", ytcfg.apiKey);

    const headers = {
      "Content-Type": "application/json",
      "User-Agent": UA,
      "X-YouTube-Client-Name": "1"
    };
    if (ytcfg.clientVersion) headers["X-YouTube-Client-Version"] = ytcfg.clientVersion;
    if (ytcfg.visitorData) headers["X-Goog-Visitor-Id"] = ytcfg.visitorData;

    const cRes = await fetch(nextUrl.toString(), {
      method: "POST",
      headers,
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB",
            clientVersion: ytcfg.clientVersion || "2.20261208.00.00",
            hl: ytcfg.hl || "id",
            gl: ytcfg.gl || "ID",
            ...(ytcfg.visitorData ? { visitorData: ytcfg.visitorData } : {})
          }
        },
        continuation: parsedWatch.commentsToken
      })
    });

    if (!cRes.ok) {
      console.error(`Comments API HTTP ${cRes.status} for ${videoId}`);
      process.exit(1);
    }
    rawComments = await cRes.json();
  }

  const rawDir = path.join(ROOT, "tests", "fixtures", "raw", videoId);
  const outDir = path.join(ROOT, "tests", "fixtures", "videos", videoId);
  fs.mkdirSync(rawDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.join(rawDir, "watch.json"), JSON.stringify(rawWatch, null, 2));
  fs.writeFileSync(path.join(rawDir, "comments.json"), JSON.stringify(rawComments, null, 2));

  const trimmedWatch = trimWatch(Kupas, rawWatch);
  const trimmedComments = trimComments(Kupas, rawComments);

  fs.writeFileSync(path.join(outDir, "watch.json"), JSON.stringify(trimmedWatch, null, 2));
  fs.writeFileSync(path.join(outDir, "comments.json"), JSON.stringify(trimmedComments, null, 2));

  if (doPrint) {
    printSummary(videoId, trimmedWatch, trimmedComments, Kupas);
  }
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : String(err));
  process.exit(1);
});
