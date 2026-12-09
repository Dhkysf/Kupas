"use strict";

const { loadWithContent } = require("../helpers/harness");

function makeWatchHtml(videoId, { withComments = true, captionTracks = null, transcriptParams = null } = {}) {
  const initialData = {
    currentVideoEndpoint: { watchEndpoint: { videoId } },
    engagementPanels: transcriptParams
      ? [{ getTranscriptEndpoint: { params: transcriptParams } }]
      : [],
    contents: {
      twoColumnWatchNextResults: {
        results: {
          results: {
            contents: withComments
              ? [
                  {
                    itemSectionRenderer: {
                      sectionIdentifier: "comment-item-section",
                      contents: [
                        {
                          continuationItemRenderer: {
                            continuationEndpoint: { continuationCommand: { token: `tok_${videoId}` } }
                          }
                        }
                      ]
                    }
                  }
                ]
              : []
          }
        }
      }
    }
  };
  const playerResponse = {
    playabilityStatus: { status: "OK" },
    videoDetails: {
      videoId,
      title: `Title ${videoId}`,
      author: "Creator",
      lengthSeconds: "120",
      shortDescription: "Desc"
    },
    captions: captionTracks
      ? { playerCaptionsTracklistRenderer: { captionTracks } }
      : undefined
  };
  const ytcfg = {
    INNERTUBE_API_KEY: "test_key",
    INNERTUBE_CLIENT_VERSION: "2.20261208.00.00",
    VISITOR_DATA: "vis",
    HL: "en",
    GL: "US"
  };
  return [
    `<script>ytcfg.set(${JSON.stringify(ytcfg)});</script>`,
    `<script>var ytInitialPlayerResponse = ${JSON.stringify(playerResponse)};</script>`,
    `<script>var ytInitialData = ${JSON.stringify(initialData)};</script>`
  ].join("\n");
}

function makeCommentsJson(text = "Nice video") {
  return {
    onResponseReceivedEndpoints: [
      {
        reloadContinuationItemsCommand: {
          continuationItems: [
            { commentThreadRenderer: { commentViewModel: { commentViewModel: { commentId: "c1" } } } }
          ]
        }
      }
    ],
    frameworkUpdates: {
      entityBatchUpdate: {
        mutations: [
          {
            payload: {
              commentEntityPayload: {
                properties: { commentId: "c1", content: { content: text } },
                author: { isCreator: false },
                toolbar: { likeCountNotliked: "5", replyCount: "0" }
              }
            }
          }
        ]
      }
    }
  };
}

function okText(text) {
  return { ok: true, status: 200, text: async () => text };
}

function okJson(obj) {
  return { ok: true, status: 200, json: async () => obj };
}

module.exports = (test, assert) => {
  test("fetch: concurrent & repeated calls share one request set; refresh re-fetches", async () => {
    let watchCalls = 0;
    let commentCalls = 0;
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        if (url.includes("/watch")) {
          watchCalls += 1;
          return okText(makeWatchHtml("aaaaaaaaaaa"));
        }
        commentCalls += 1;
        return okJson(makeCommentsJson());
      }
    });

    const [a, b] = await Promise.all([
      Kupas.loadVideo("aaaaaaaaaaa"),
      Kupas.loadVideo("aaaaaaaaaaa")
    ]);
    const c = await Kupas.loadVideo("aaaaaaaaaaa");
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    assert.equal(c.ok, true);
    assert.equal(watchCalls, 1);
    assert.equal(commentCalls, 1);

    const d = await Kupas.loadVideo("aaaaaaaaaaa", { refresh: true });
    assert.equal(d.ok, true);
    assert.equal(watchCalls, 2);
    assert.equal(commentCalls, 2);
  });

  test("fetch: failed watch load is not cached", async () => {
    let calls = 0;
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        calls += 1;
        if (calls === 1) return { ok: false, status: 403, text: async () => "" };
        if (url.includes("/watch")) return okText(makeWatchHtml("bbbbbbbbbbb"));
        return okJson(makeCommentsJson());
      }
    });

    const first = await Kupas.loadVideo("bbbbbbbbbbb");
    assert.equal(first.ok, false);
    assert.equal(first.reason, "blocked");

    const second = await Kupas.loadVideo("bbbbbbbbbbb");
    assert.equal(second.ok, true);
    assert.equal(calls, 3);
  });

  test("fetch: mismatched videoId returns mismatch without comments POST", async () => {
    let commentCalls = 0;
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        if (url.includes("/watch")) return okText(makeWatchHtml("other123456"));
        commentCalls += 1;
        return okJson(makeCommentsJson());
      }
    });

    const res = await Kupas.loadVideo("ccccccccccc");
    assert.equal(res.ok, false);
    assert.equal(res.reason, "mismatch");
    assert.equal(commentCalls, 0);
  });

  test("fetch: comments 403 retries once with credentials: omit, then blocks if still 403", async () => {
    const creds = [];
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url, init) => {
        if (url.includes("/watch")) return okText(makeWatchHtml("ddddddddddd"));
        creds.push(init && init.credentials);
        if (creds.length === 1) return { ok: false, status: 403, json: async () => ({}) };
        return okJson(makeCommentsJson("Recovered"));
      }
    });

    const okRes = await Kupas.loadVideo("ddddddddddd");
    assert.equal(okRes.ok, true);
    assert.equal(okRes.comments.ok, true);
    assert.deepEqual(creds, [undefined, "omit"]);

    let calls2 = 0;
    const Kupas2 = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        if (url.includes("/watch")) return okText(makeWatchHtml("eeeeeeeeeee"));
        calls2 += 1;
        return { ok: false, status: 403, json: async () => ({}) };
      }
    });
    const blockedRes = await Kupas2.loadVideo("eeeeeeeeeee");
    assert.equal(blockedRes.ok, true);
    assert.equal(blockedRes.watch.ok, true);
    assert.equal(blockedRes.comments.ok, false);
    assert.equal(blockedRes.comments.reason, "blocked");
    assert.equal(calls2, 2);
  });

  test("fetch: network error retries once and fails after two attempts", async () => {
    let watchAttempts = 0;
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        if (url.includes("/watch")) {
          watchAttempts += 1;
          if (watchAttempts === 1) throw new TypeError("net");
          return okText(makeWatchHtml("fffffffffff", { withComments: false }));
        }
        return okJson({});
      }
    });
    const recovered = await Kupas.loadVideo("fffffffffff");
    assert.equal(recovered.ok, true);
    assert.equal(watchAttempts, 2);
    assert.equal(recovered.comments.ok, false);
    assert.equal(recovered.comments.reason, "no_comments");

    let failAttempts = 0;
    const KupasFail = loadWithContent(["src/content/fetch.js"], {
      fetch: async () => {
        failAttempts += 1;
        throw new TypeError("offline");
      }
    });
    const failed = await KupasFail.loadVideo("ggggggggggg");
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, "network");
    assert.equal(failAttempts, 2);
  });

  test("fetch: timeout returns timeout reason", async () => {
    const fastTimeout = (fn) => setTimeout(fn, 5);
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      setTimeout: fastTimeout,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        })
    });

    const res = await Kupas.loadVideo("hhhhhhhhhhh");
    assert.equal(res.ok, false);
    assert.equal(res.reason, "timeout");
  });

  test("fetch: comments failure keeps watch data", async () => {
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        if (url.includes("/watch")) return okText(makeWatchHtml("iiiiiiiiiii"));
        return { ok: false, status: 500, json: async () => ({}) };
      }
    });

    const res = await Kupas.loadVideo("iiiiiiiiiii");
    assert.equal(res.ok, true);
    assert.equal(res.watch.ok, true);
    assert.equal(res.watch.title, "Title iiiiiiiiiii");
    assert.equal(res.comments.ok, false);
    assert.equal(res.comments.reason, "network");
  });

  test("fetch: transient comment failures are not cached; no_comments stays cached", async () => {
    let watchCalls = 0;
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        if (url.includes("/watch")) {
          watchCalls += 1;
          return okText(makeWatchHtml("jjjjjjjjjjj"));
        }
        if (watchCalls === 1) return { ok: false, status: 500, json: async () => ({}) };
        return okJson(makeCommentsJson("Recovered"));
      }
    });

    const first = await Kupas.loadVideo("jjjjjjjjjjj");
    assert.equal(first.comments.ok, false);
    assert.equal(first.comments.reason, "network");

    const second = await Kupas.loadVideo("jjjjjjjjjjj");
    assert.equal(second.comments.ok, true);
    assert.equal(watchCalls, 2);

    let noComWatchCalls = 0;
    const KupasNoCom = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url) => {
        if (url.includes("/watch")) {
          noComWatchCalls += 1;
          return okText(makeWatchHtml("kkkkkkkkkkk", { withComments: false }));
        }
        return okJson({});
      }
    });

    const r1 = await KupasNoCom.loadVideo("kkkkkkkkkkk");
    const r2 = await KupasNoCom.loadVideo("kkkkkkkkkkk");
    assert.equal(r1.comments.reason, "no_comments");
    assert.equal(r2.comments.reason, "no_comments");
    assert.equal(noComWatchCalls, 1);
  });

  test("testTranscript: reuses cached watch, runs 3 methods in order, does not cache report", async () => {
    let watchCalls = 0;
    const calls = [];
    const sampleTimed = {
      events: [
        { tStartMs: 0, segs: [{ utf8: "One" }] },
        { tStartMs: 2000, segs: [{ utf8: "Two" }] },
        { tStartMs: 4000, segs: [{ utf8: "Three" }] }
      ]
    };
    const samplePanel = {
      actions: [
        {
          transcriptSegmentRenderer: { startMs: "1000", snippet: { simpleText: "Alpha" } }
        },
        {
          transcriptSegmentRenderer: { startMs: "3000", snippet: { runs: [{ text: "Beta" }] } }
        }
      ]
    };

    const Kupas = loadWithContent(["src/content/fetch.js"], {
      fetch: async (url, init) => {
        if (url.includes("/watch")) {
          watchCalls += 1;
          return okText(
            makeWatchHtml("lllllllllll", {
              withComments: false,
              captionTracks: [
                { languageCode: "en", kind: "asr", baseUrl: "/api/timedtext?v=lllllllllll&lang=en&kind=asr" },
                { languageCode: "id", baseUrl: "/api/timedtext?v=lllllllllll&lang=id" }
              ],
              transcriptParams: "PARAM_123"
            })
          );
        }
        calls.push({ url, method: (init && init.method) || "GET", credentials: init && init.credentials, body: init && init.body, headers: init && init.headers });
        if (url.includes("/api/timedtext")) {
          return okText(JSON.stringify(sampleTimed));
        }
        if (url.includes("/youtubei/v1/get_transcript")) {
          return okText(JSON.stringify(samplePanel));
        }
        return okJson({});
      }
    });

    await Kupas.loadVideo("lllllllllll");
    const r1 = await Kupas.testTranscript("lllllllllll");
    const r2 = await Kupas.testTranscript("lllllllllll");

    assert.equal(watchCalls, 1);
    assert.equal(calls.length, 6);
    assert.equal(r1.videoId, "lllllllllll");
    assert.deepEqual(JSON.parse(JSON.stringify(r1.track)), { languageCode: "id", kind: "manual" });
    assert.equal(r1.methods.length, 3);
    assert.deepEqual(
      JSON.parse(JSON.stringify(r1.methods.map((m) => m.method))),
      ["timedtext", "get_transcript", "get_transcript_omit"]
    );
    assert.equal(r1.methods[0].outcome, "ok");
    assert.equal(r1.methods[0].status, 200);
    assert.equal(r1.methods[0].segments, 3);
    assert.equal(r1.methods[0].first.length, 2);
    assert.ok(r1.methods[0].bytes > 0);
    assert.ok(r1.methods[0].ms >= 0);

    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].url, "https://www.youtube.com/api/timedtext?v=lllllllllll&lang=id&fmt=json3");
    assert.equal(calls[1].method, "POST");
    assert.ok(calls[1].url.startsWith("https://www.youtube.com/youtubei/v1/get_transcript?prettyPrint=false&key=test_key"));
    assert.equal(calls[1].credentials, undefined);
    assert.equal(JSON.parse(calls[1].body).params, "PARAM_123");
    assert.equal(calls[2].method, "POST");
    assert.equal(calls[2].credentials, "omit");
    assert.equal(r2.methods[0].outcome, "ok");
  });

  test("testTranscript: handles empty, http_error, parse_error, skipped, and timeout without stopping", async () => {
    const fastTimeout = (fn) => setTimeout(fn, 5);
    const Kupas = loadWithContent(["src/content/fetch.js"], {
      setTimeout: fastTimeout,
      fetch: (url, init) => {
        if (url.includes("/watch")) {
          return Promise.resolve(
            okText(
              makeWatchHtml("mmmmmmmmmmm", {
                withComments: false,
                captionTracks: [{ languageCode: "en", kind: "asr", baseUrl: "/api/timedtext?v=mmmmmmmmmmm&lang=en" }],
                transcriptParams: "P_M"
              })
            )
          );
        }
        if (url.includes("/api/timedtext")) {
          return new Promise((_resolve, reject) => {
            init.signal.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          });
        }
        if (init && init.credentials === "omit") {
          return Promise.resolve({ ok: false, status: 403, text: async () => "" });
        }
        return Promise.resolve(okText("{}"));
      }
    });

    const rep = await Kupas.testTranscript("mmmmmmmmmmm");
    assert.equal(rep.methods[0].method, "timedtext");
    assert.equal(rep.methods[0].outcome, "timeout");
    assert.equal(rep.methods[0].status, null);
    assert.equal(rep.methods[1].method, "get_transcript");
    assert.equal(rep.methods[1].outcome, "empty");
    assert.equal(rep.methods[1].status, 200);
    assert.equal(rep.methods[2].method, "get_transcript_omit");
    assert.equal(rep.methods[2].outcome, "http_error");
    assert.equal(rep.methods[2].status, 403);

    const KupasSkip = loadWithContent(["src/content/fetch.js"], {
      fetch: async () => okText(makeWatchHtml("nnnnnnnnnnn", { withComments: false }))
    });
    const skipped = await KupasSkip.testTranscript("nnnnnnnnnnn");
    assert.equal(skipped.track, null);
    assert.equal(skipped.methods[0].outcome, "skipped");
    assert.equal(skipped.methods[0].reason, "no_tracks");
    assert.equal(skipped.methods[1].outcome, "skipped");
    assert.equal(skipped.methods[1].reason, "no_params");
    assert.equal(skipped.methods[2].outcome, "skipped");
    assert.equal(skipped.methods[2].reason, "no_params");
  });
};
