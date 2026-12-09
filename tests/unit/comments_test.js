"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();

  test("comments: parses pinned, creator, viewer comments in order without PII", () => {
    const response = {
      onResponseReceivedEndpoints: [
        {
          reloadContinuationItemsCommand: {
            continuationItems: [
              { commentThreadRenderer: { commentViewModel: { commentViewModel: { commentId: "c1", pinnedText: { simpleText: "Pinned" } } } } },
              { commentThreadRenderer: { commentViewModel: { commentViewModel: { commentId: "c2" } } } }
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
                  properties: { commentId: "c2", content: { content: "Viewer note" } },
                  author: { displayName: "SecretName", channelId: "UC1234567890123456789012", isCreator: false },
                  toolbar: { likeCountNotliked: "2,8 rb", replyCount: "12" }
                }
              }
            },
            {
              payload: {
                commentEntityPayload: {
                  properties: { commentId: "c1", content: { content: "Creator pinned note" } },
                  author: { displayName: "CreatorName", isCreator: true },
                  toolbar: { likeCountNotliked: "1,5 rb", replyCount: "" }
                }
              }
            }
          ]
        }
      }
    };

    const res = JSON.parse(JSON.stringify(Kupas.parseComments(response)));
    assert.equal(res.ok, true);
    assert.deepEqual(res.comments, [
      { id: "c1", text: "Creator pinned note", likes: 1500, replies: 0, isCreator: true, isPinned: true },
      { id: "c2", text: "Viewer note", likes: 2800, replies: 12, isCreator: false, isPinned: false }
    ]);
    assert.equal(Object.hasOwn(res.comments[0], "displayName"), false);
    assert.equal(Object.hasOwn(res.comments[0], "channelId"), false);
  });

  test("comments: returns no_comments when empty or turned off", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseComments({}))), { ok: false, reason: "no_comments", comments: [] });
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseComments({ frameworkUpdates: { entityBatchUpdate: { mutations: [] } } }))), {
      ok: false,
      reason: "no_comments",
      comments: []
    });
  });

  test("comments: returns parse_error on bad input", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseComments(null))), { ok: false, reason: "parse_error", comments: [] });
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseComments("bad"))), { ok: false, reason: "parse_error", comments: [] });
  });
};
