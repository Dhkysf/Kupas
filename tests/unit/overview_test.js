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
    assert.deepEqual(ov.nav, ov.chapters);
    assert.equal(ov.navDuplicates, false);
  });

  test("buildOverview: sets navDuplicates when chapters and timestampList match, falls back to timestampList", () => {
    const Kupas = loadCore();
    const dup = plain(
      Kupas.buildOverview({
        watch: {
          lengthSeconds: 120,
          chapters: [
            { t: 0, title: "Intro", source: "chapter" },
            { t: 30, title: "Main", source: "chapter" },
            { t: 60, title: "End", source: "chapter" }
          ],
          description: "0:00 Intro\n0:30 Main\n1:00 End"
        }
      })
    );
    assert.deepEqual(dup.nav, dup.chapters);
    assert.equal(dup.navDuplicates, true);

    const noChap = plain(
      Kupas.buildOverview({
        watch: {
          lengthSeconds: 120,
          chapters: [],
          description: "0:00 Intro\n0:30 Main\n1:00 End"
        }
      })
    );
    assert.deepEqual(noChap.nav, noChap.timestampList);
    assert.equal(noChap.navDuplicates, false);
  });

  test("isSeekable: checks finite non-negative t within lengthSeconds when known", () => {
    const Kupas = loadCore();
    assert.equal(Kupas.isSeekable(0, null), true);
    assert.equal(Kupas.isSeekable(60, undefined), true);
    assert.equal(Kupas.isSeekable(60, NaN), true);
    assert.equal(Kupas.isSeekable(60, -1), true);
    assert.equal(Kupas.isSeekable(0, 600), true);
    assert.equal(Kupas.isSeekable(60, 600), true);
    assert.equal(Kupas.isSeekable(600, 600), true);
    assert.equal(Kupas.isSeekable(1140, 600), false);
    assert.equal(Kupas.isSeekable(-1, 600), false);
    assert.equal(Kupas.isSeekable(NaN, 600), false);
    assert.equal(Kupas.isSeekable(Infinity, 600), false);
    assert.equal(Kupas.isSeekable(null, 600), false);
    assert.equal(Kupas.isSeekable("10", 600), false);
  });

  test("buildOverview: keeps all description timestamps when lengthSeconds is null", () => {
    const Kupas = loadCore();
    const ov = plain(
      Kupas.buildOverview({
        watch: {
          lengthSeconds: null,
          chapters: [],
          description: "0:00 Intro\n2:00 Middle\n5:00 End"
        }
      })
    );
    assert.deepEqual(ov.timestampList, [
      { text: "Intro", t: 0, source: "description", detail: null },
      { text: "Middle", t: 120, source: "description", detail: null },
      { text: "End", t: 300, source: "description", detail: null }
    ]);
    assert.deepEqual(ov.nav, ov.timestampList);
    assert.equal(Kupas.isSeekable(120, null), true);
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
    assert.deepEqual(empty.nav, []);
    assert.equal(empty.navDuplicates, false);
    assert.deepEqual(empty.notes, []);
    assert.deepEqual(empty.warnings, []);
  });

  test("overviewToText: labels single-source sections once, keeps per-item labels for notes, and turns lone - into blank line", () => {
    const Kupas = loadCore();
    const ov = Kupas.buildOverview({
      watch: {
        chapters: [{ t: 65, title: "Step 1", source: "chapter" }],
        description: "00:00 Intro\n-\nLine one"
      },
      comments: {
        comments: [
          { text: "Pinned\nnote", isPinned: true, isCreator: false, likes: 9 },
          { text: "Creator\nnote", isPinned: false, isCreator: true, likes: 0 }
        ]
      },
      transcript: [{ t: 5, text: "Hi" }]
    });
    const labels = {
      sections: {
        chapters: "Chapters",
        timestamps: "Timestamps from description",
        description: "Description",
        notes: "Creator notes",
        transcript: "Transcript"
      },
      chapter: "chapter",
      description: "description",
      comment_pinned: "pinned",
      comment_creator: "creator",
      transcript: "transcript"
    };
    const txt = Kupas.overviewToText(ov, labels);
    assert.equal(
      txt,
      [
        "Chapters [chapter]",
        "1:05 Step 1",
        "",
        "Description [description]",
        "00:00 Intro",
        "",
        "Line one",
        "",
        "Creator notes",
        "Pinned note [pinned \u00B7 9]",
        "Creator note [creator]",
        "",
        "Transcript [transcript]",
        "0:05 Hi"
      ].join("\n")
    );
  });
};
