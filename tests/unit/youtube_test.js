"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();

  test("youtube: standard watch URL", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  });

  test("youtube: watch URL with extra params", () => {
    assert.equal(
      Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=PzSHErWPv1M&t=42s&list=PL123"),
      "PzSHErWPv1M"
    );
  });

  test("youtube: v param not first", () => {
    assert.equal(
      Kupas.videoIdFromUrl("https://www.youtube.com/watch?list=PL123&v=5zHFg0F1_Ao"),
      "5zHFg0F1_Ao"
    );
  });

  test("youtube: rejects m.youtube.com", () => {
    assert.equal(Kupas.videoIdFromUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ"), null);
  });

  test("youtube: rejects /shorts/", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ"), null);
  });

  test("youtube: rejects youtu.be", () => {
    assert.equal(Kupas.videoIdFromUrl("https://youtu.be/dQw4w9WgXcQ"), null);
  });

  test("youtube: rejects home and channel URLs", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/"), null);
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/@GadgetIn"), null);
  });

  test("youtube: rejects 10-char and 12-char IDs", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXc"), null);
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQQ"), null);
  });

  test("youtube: rejects invalid characters in ID", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXc!"), null);
  });

  test("youtube: rejects missing v, http, javascript:, empty, non-string", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch"), null);
    assert.equal(Kupas.videoIdFromUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ"), null);
    assert.equal(Kupas.videoIdFromUrl("javascript:alert(1)"), null);
    assert.equal(Kupas.videoIdFromUrl(""), null);
    assert.equal(Kupas.videoIdFromUrl(null), null);
    assert.equal(Kupas.videoIdFromUrl(undefined), null);
  });

  test("youtube: parseWatch extracts fields, creator chapters, captions, transcriptParams, commentsToken", () => {
    const res = Kupas.parseWatch({
      playerResponse: {
        playabilityStatus: { status: "OK" },
        videoDetails: {
          videoId: "abc12345678",
          title: "Test Video",
          author: "Test Channel",
          lengthSeconds: "125",
          shortDescription: "Desc line"
        },
        captions: {
          playerCaptionsTracklistRenderer: {
            captionTracks: [
              { languageCode: "id", kind: "asr", name: { simpleText: "Indonesian (auto)" }, baseUrl: "https://www.youtube.com/api/timedtext?v=abc12345678" }
            ]
          }
        }
      },
      initialData: {
        playerOverlays: {
          playerOverlayRenderer: {
            decoratedPlayerBarRenderer: {
              decoratedPlayerBarRenderer: {
                playerBar: {
                  multiMarkersPlayerBarRenderer: {
                    markersMap: [
                      {
                        key: "DESCRIPTION_CHAPTERS",
                        value: {
                          chapters: [
                            { chapterRenderer: { title: { simpleText: "Second" }, timeRangeStartMillis: 60000 } },
                            { chapterRenderer: { title: { simpleText: "First" }, timeRangeStartMillis: 0 } },
                            { chapterRenderer: { title: { simpleText: "First" }, timeRangeStartMillis: 0 } }
                          ]
                        }
                      }
                    ]
                  }
                }
              }
            }
          }
        },
        engagementPanels: [
          {
            engagementPanelSectionListRenderer: {
              content: {
                macroMarkersListRenderer: {
                  contents: [
                    { macroMarkersListItemRenderer: { title: { simpleText: "Auto" }, timeDescription: { simpleText: "0:10" } } }
                  ]
                }
              }
            }
          },
          { getTranscriptEndpoint: { params: "tp123" } }
        ],
        contents: {
          twoColumnWatchNextResults: {
            results: {
              results: {
                contents: [
                  {
                    itemSectionRenderer: {
                      sectionIdentifier: "comment-item-section",
                      contents: [{ continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: "ctok" } } } }]
                    }
                  }
                ]
              }
            }
          }
        }
      }
    });

    assert.equal(res.ok, true);
    assert.equal(res.videoId, "abc12345678");
    assert.equal(res.title, "Test Video");
    assert.equal(res.channel, "Test Channel");
    assert.equal(res.lengthSeconds, 125);
    assert.equal(res.description, "Desc line");
    assert.deepEqual(JSON.parse(JSON.stringify(res.chapters)), [
      { t: 0, title: "First", source: "chapter" },
      { t: 60, title: "Second", source: "chapter" }
    ]);
    assert.equal(res.captionTracks.length, 1);
    assert.equal(res.captionTracks[0].kind, "asr");
    assert.equal(res.transcriptParams, "tp123");
    assert.equal(res.commentsToken, "ctok");
  });

  test("youtube: parseWatch falls back on LOGIN_REQUIRED and uses auto_chapter when no creator chapters", () => {
    const res = Kupas.parseWatch({
      playerResponse: { playabilityStatus: { status: "LOGIN_REQUIRED" } },
      initialData: {
        currentVideoEndpoint: { watchEndpoint: { videoId: "xyz12345678" } },
        contents: {
          twoColumnWatchNextResults: {
            results: {
              results: {
                contents: [
                  { videoPrimaryInfoRenderer: { title: { runs: [{ text: "Fallback Title" }] } } },
                  {
                    videoSecondaryInfoRenderer: {
                      owner: { videoOwnerRenderer: { title: { runs: [{ text: "Fallback Channel" }] } } },
                      attributedDescription: { content: "Fallback Desc" }
                    }
                  }
                ]
              }
            }
          }
        },
        engagementPanels: [
          { macroMarkersListItemRenderer: { title: { simpleText: "Key moment" }, timeDescription: { simpleText: "1:05" } } }
        ]
      }
    });

    assert.equal(res.ok, true);
    assert.equal(res.playability, "LOGIN_REQUIRED");
    assert.equal(res.videoId, "xyz12345678");
    assert.equal(res.title, "Fallback Title");
    assert.equal(res.channel, "Fallback Channel");
    assert.equal(res.description, "Fallback Desc");
    assert.deepEqual(JSON.parse(JSON.stringify(res.chapters)), [{ t: 65, title: "Key moment", source: "auto_chapter" }]);
  });

  test("youtube: parseWatch treats zero, live, and upcoming lengthSeconds as null", () => {
    const zero = Kupas.parseWatch({
      playerResponse: { videoDetails: { videoId: "abc12345678", lengthSeconds: "0" } }
    });
    assert.equal(zero.lengthSeconds, null);
    assert.equal(zero.isLive, false);

    const live = Kupas.parseWatch({
      playerResponse: { videoDetails: { videoId: "abc12345678", isLive: true, lengthSeconds: "3600" } }
    });
    assert.equal(live.lengthSeconds, null);
    assert.equal(live.isLive, true);

    const upcoming = Kupas.parseWatch({
      playerResponse: { videoDetails: { videoId: "abc12345678", isUpcoming: true, lengthSeconds: "3600" } }
    });
    assert.equal(upcoming.lengthSeconds, null);
    assert.equal(upcoming.isLive, false);

    const normal = Kupas.parseWatch({
      playerResponse: { videoDetails: { videoId: "abc12345678", lengthSeconds: "405" } }
    });
    assert.equal(normal.lengthSeconds, 405);
    assert.equal(normal.isLive, false);
  });

  test("youtube: parseWatch returns parse_error on bad input", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseWatch(null))), { ok: false, reason: "parse_error" });
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseWatch({}))), { ok: false, reason: "parse_error" });
  });
};
