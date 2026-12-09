"use strict";

const { loadCore } = require("../helpers/harness");

const plain = (v) => JSON.parse(JSON.stringify(v));

module.exports = (test, assert) => {
  test("buildOverview: builds chapters, timestampList, description, notes, transcript, and warnings", () => {
    const Kupas = loadCore();
    const watch = {
      lengthSeconds: 120,
      chapters: [
        { t: 0, title: "Intro", source: "chapter" },
        { t: 30, title: "Main", source: "auto_chapter" }
      ],
      description: [
        "0:00 Intro",
        "0:30 Main",
        "1:00 End",
        "https://example.com"
      ].join("\n")
    };
    const comments = {
      ok: true,
      comments: [
        { text: "Pinned note", isPinned: true, isCreator: false, likes: 12 },
        { text: "Creator note", isPinned: false, isCreator: true, likes: 5 },
        { text: "Viewer note", isPinned: false, isCreator: false, likes: 99 }
      ]
    };
    const transcript = [{ t: 5, text: "Hello world" }];

    const ov = plain(Kupas.buildOverview({ watch, comments, transcript }));
    assert.deepEqual(ov.chapters, [
      { text: "Intro", t: 0, source: "chapter", detail: null },
      { text: "Main", t: 30, source: "auto_chapter", detail: null }
    ]);
    assert.deepEqual(ov.timestampList, [
      { text: "Intro", t: 0, source: "description", detail: null },
      { text: "Main", t: 30, source: "description", detail: null },
      { text: "End", t: 60, source: "description", detail: null }
    ]);
    assert.equal(ov.description.kept.length, 3);
    assert.equal(ov.description.removed.length, 1);
    assert.deepEqual(ov.notes, [
      { text: "Pinned note", t: null, source: "comment_pinned", detail: { likes: 12 } },
      { text: "Creator note", t: null, source: "comment_creator", detail: { likes: 5 } }
    ]);
    assert.deepEqual(ov.transcript, [{ text: "Hello world", t: 5, source: "transcript", detail: null }]);
    assert.deepEqual(ov.warnings, []);
  });

  test("buildOverview: adds description_only_links warning and handles null/bad inputs", () => {
    const Kupas = loadCore();
    const ov = plain(
      Kupas.buildOverview({
        watch: { description: "https://example.com\n#tag", chapters: [] },
        comments: null,
        transcript: null
      })
    );
    assert.deepEqual(ov.description.kept, []);
    assert.deepEqual(ov.warnings, ["description_only_links"]);
    assert.equal(ov.transcript, null);

    const empty = plain(Kupas.buildOverview(null));
    assert.deepEqual(empty.chapters, []);
    assert.deepEqual(empty.notes, []);
    assert.deepEqual(empty.warnings, []);
  });

  test("overviewToText: formats timed/untimed items with bracketed labels and blank-line sections", () => {
    const Kupas = loadCore();
    const ov = Kupas.buildOverview({
      watch: {
        chapters: [{ t: 65, title: "Step 1", source: "chapter" }],
        description: "Line one"
      },
      comments: {
        comments: [{ text: "Creator\nnote", isPinned: false, isCreator: true, likes: 3 }]
      },
      transcript: [{ t: 5, text: "Hi" }]
    });
    const labels = {
      chapter: "chapter",
      description: "description",
      comment_creator: "creator comment",
      transcript: "transcript"
    };
    const txt = Kupas.overviewToText(ov, labels);
    assert.equal(
      txt,
      [
        "1:05 Step 1 [chapter]",
        "",
        "Line one [description]",
        "",
        "Creator note [creator comment]",
        "",
        "0:05 Hi [transcript]"
      ].join("\n")
    );
  });
};
