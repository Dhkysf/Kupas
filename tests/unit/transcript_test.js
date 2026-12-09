"use strict";

const { loadCore } = require("../helpers/harness");

const plain = (v) => JSON.parse(JSON.stringify(v));

module.exports = (test, assert) => {
  test("parseTimedText: parses json3 events, joins segs, normalizes newlines, drops invalid", () => {
    const Kupas = loadCore();
    const json = {
      events: [
        { tStartMs: 1500, segs: [{ utf8: "Hello\n" }, { utf8: "world  " }] },
        { tStartMs: 0, segs: [{ utf8: "Start" }] },
        { tStartMs: 3000, segs: [{ utf8: "  \n  " }] },
        { tStartMs: 4000 },
        { segs: [{ utf8: "no time" }] },
        { tStartMs: null, segs: [{ utf8: "null time" }] },
        { tStartMs: "", segs: [{ utf8: "empty time" }] },
        { tStartMs: -100, segs: [{ utf8: "neg time" }] },
        { tStartMs: "abc", segs: [{ utf8: "bad time" }] },
        null
      ]
    };

    assert.deepEqual(plain(Kupas.parseTimedText(json)), [
      { t: 1.5, text: "Hello world" },
      { t: 0, text: "Start" }
    ]);
  });

  test("parseTimedText: handles empty events and unknown shapes without throwing", () => {
    const Kupas = loadCore();
    assert.deepEqual(plain(Kupas.parseTimedText({ events: [] })), []);
    assert.deepEqual(plain(Kupas.parseTimedText(null)), []);
    assert.deepEqual(plain(Kupas.parseTimedText(undefined)), []);
    assert.deepEqual(plain(Kupas.parseTimedText(42)), []);
    assert.deepEqual(plain(Kupas.parseTimedText("x")), []);
    assert.deepEqual(plain(Kupas.parseTimedText({})), []);
    assert.deepEqual(plain(Kupas.parseTimedText({ events: "bad" })), []);
  });

  test("parseTranscriptPanel: parses nested transcriptSegmentRenderer items", () => {
    const Kupas = loadCore();
    const json = {
      actions: [
        {
          updateEngagementPanelAction: {
            content: {
              transcriptRenderer: {
                content: {
                  transcriptSearchPanelRenderer: {
                    body: {
                      transcriptSegmentListRenderer: {
                        initialSegments: [
                          {
                            transcriptSegmentRenderer: {
                              startMs: "2500",
                              snippet: { runs: [{ text: "First\n" }, { text: "line " }] }
                            }
                          },
                          {
                            transcriptSegmentRenderer: {
                              startMs: 5000,
                              snippet: { simpleText: "  Second line  " }
                            }
                          },
                          {
                            transcriptSegmentRenderer: {
                              startMs: "7000",
                              snippet: { simpleText: " \n " }
                            }
                          },
                          {
                            transcriptSegmentRenderer: {
                              startMs: "-5",
                              snippet: { simpleText: "negative" }
                            }
                          },
                          {
                            transcriptSegmentRenderer: {
                              snippet: { simpleText: "missing time" }
                            }
                          }
                        ]
                      }
                    }
                  }
                }
              }
            }
          }
        }
      ]
    };

    assert.deepEqual(plain(Kupas.parseTranscriptPanel(json)), [
      { t: 2.5, text: "First line" },
      { t: 5, text: "Second line" }
    ]);
  });

  test("parseTranscriptPanel: handles unknown shapes without throwing", () => {
    const Kupas = loadCore();
    assert.deepEqual(plain(Kupas.parseTranscriptPanel(null)), []);
    assert.deepEqual(plain(Kupas.parseTranscriptPanel(undefined)), []);
    assert.deepEqual(plain(Kupas.parseTranscriptPanel(42)), []);
    assert.deepEqual(plain(Kupas.parseTranscriptPanel("x")), []);
    assert.deepEqual(plain(Kupas.parseTranscriptPanel({})), []);
  });

  test("pickCaptionTrack: prefers manual over asr, preserves order, handles empty/invalid", () => {
    const Kupas = loadCore();
    const asrEn = { languageCode: "en", kind: "asr", baseUrl: "/a" };
    const manualId = { languageCode: "id", kind: "manual", baseUrl: "/b" };
    const manualEn = { languageCode: "en", baseUrl: "/c" };
    const asrId = { languageCode: "id", kind: "asr", baseUrl: "/d" };

    assert.deepEqual(Kupas.pickCaptionTrack([asrEn, manualId, manualEn]), manualId);
    assert.deepEqual(Kupas.pickCaptionTrack([asrEn, asrId]), asrEn);
    assert.equal(Kupas.pickCaptionTrack([]), null);
    assert.equal(Kupas.pickCaptionTrack(null), null);
    assert.equal(Kupas.pickCaptionTrack("bad"), null);
  });
};
