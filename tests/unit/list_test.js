"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();
  const plain = (v) => JSON.parse(JSON.stringify(v));

  test("extractList: titleCount edge cases", () => {
    const ch = [
      { title: "One", t: 0, source: "chapter" },
      { title: "Two", t: 10, source: "chapter" },
      { title: "Three", t: 20, source: "chapter" }
    ];
    assert.equal(Kupas.extractList({ watch: { title: "20 Scariest Horror Games", chapters: ch } }).titleCount, 20);
    assert.equal(Kupas.extractList({ watch: { title: "42 Best Roblox Games", chapters: ch } }).titleCount, 42);
    assert.equal(Kupas.extractList({ watch: { title: "Top 10 Best Action Movies", chapters: ch } }).titleCount, 10);
    assert.equal(Kupas.extractList({ watch: { title: "1 LAUK CUKUP !", chapters: ch } }).titleCount, null);
    assert.equal(Kupas.extractList({ watch: { title: "Laptop Rp 113 Juta Bisa Bikin Game", chapters: ch } }).titleCount, null);
    assert.equal(Kupas.extractList({ watch: { title: "Top 2 Games", chapters: ch } }).titleCount, null);
  });

  test("extractList: rank-only chapters and nonRanked chapters", () => {
    const res = Kupas.extractList({
      watch: {
        title: "Top 5 Games",
        lengthSeconds: 200,
        chapters: [
          { title: "Intro", t: 0, source: "chapter" },
          { title: "Nomor 5", t: 10, source: "chapter" },
          { title: "Number 4", t: 30, source: "chapter" },
          { title: "No. 3", t: 50, source: "chapter" },
          { title: "#2", t: 70, source: "chapter" },
          { title: "Top 1", t: 90, source: "chapter" },
          { title: "Bonus", t: 110, source: "chapter" }
        ]
      }
    });
    assert.equal(res.hasList, true);
    assert.equal(res.nonRanked.length, 2);
    assert.deepEqual(
      plain(res.nonRanked.map((x) => ({ text: x.text, rank: x.detail.rank }))),
      [
        { text: "Intro", rank: null },
        { text: "Bonus", rank: null }
      ]
    );
    assert.equal(res.primary.items.length, 5);
    assert.deepEqual(
      plain(res.primary.items.map((x) => ({ text: x.text, rank: x.detail.rank, raw: x.detail.raw }))),
      [
        { text: null, rank: 5, raw: "Nomor 5" },
        { text: null, rank: 4, raw: "Number 4" },
        { text: null, rank: 3, raw: "No. 3" },
        { text: null, rank: 2, raw: "#2" },
        { text: null, rank: 1, raw: "Top 1" }
      ]
    );
  });

  test("extractList: gap detection suppresses count_mismatch, mismatch fires without gap", () => {
    const withGap = Kupas.extractList({
      watch: {
        title: "Top 5 Movies",
        chapters: [
          { title: "Number 5", t: 10, source: "chapter" },
          { title: "Number 4", t: 20, source: "chapter" },
          { title: "Number 2", t: 40, source: "chapter" },
          { title: "Number 1", t: 50, source: "chapter" }
        ]
      }
    });
    assert.deepEqual(plain(withGap.warnings), [{ code: "rank_missing", detail: { missing: [3] } }]);

    const noGapMismatch = Kupas.extractList({
      watch: {
        title: "Top 5 Movies",
        chapters: [
          { title: "Alpha", t: 10, source: "chapter" },
          { title: "Beta", t: 20, source: "chapter" },
          { title: "Gamma", t: 30, source: "chapter" }
        ]
      }
    });
    assert.deepEqual(plain(noGapMismatch.warnings), [
      { code: "count_mismatch", detail: { expected: 5, found: 3 } }
    ]);
  });

  test("extractList: containment-based sources_disagree without rewriting text", () => {
    const res = Kupas.extractList({
      watch: {
        title: "Top 3 Movies",
        chapters: [
          { title: "Number 3", t: 10, source: "chapter" },
          { title: "Number 2", t: 20, source: "chapter" },
          { title: "Number 1", t: 30, source: "chapter" }
        ]
      },
      comments: {
        ok: true,
        comments: [
          {
            isPinned: true,
            isCreator: true,
            likes: 5,
            text: "🎬 number 3: The Furious — trimmed\n🎬 number 2: Mortal Kombat II — trimmed"
          },
          {
            isPinned: false,
            isCreator: false,
            likes: 50,
            text: [
              "Header line",
              "1. Alpha",
              "2. The Wrecking Crew",
              "3. The Furious",
              "4. Delta",
              "5. Echo",
              "Footer question?"
            ].join("\n")
          }
        ]
      }
    });
    assert.equal(res.notes.length, 2);
    assert.equal(res.notes[0].text, "🎬 number 3: The Furious — trimmed");
    assert.equal(res.candidates.length, 1);
    assert.equal(res.candidates[0].items.length, 5);
    assert.deepEqual(plain(res.warnings), [{ code: "sources_disagree", detail: { ranks: [2] } }]);
  });

  test("extractList: viewer list prefixes, header/footer, likes, and seekability", () => {
    const res = Kupas.extractList({
      watch: {
        title: "Top 5 Games",
        lengthSeconds: 100
      },
      comments: {
        ok: true,
        comments: [
          {
            isPinned: false,
            isCreator: false,
            likes: 10,
            text: "1) A\n2) B\n3) C\n4) D\n5) E"
          },
          {
            isPinned: false,
            isCreator: false,
            likes: "2.8K",
            text: [
              "Timestamps for anyone",
              "# 1 0:14 - First",
              "2. 0:30 - Second",
              "3) 0:45 - Third",
              "#4 1:10 - Fourth",
              "5. 2:00 - Beyond length",
              "What is your favorite?"
            ].join("\n")
          }
        ]
      }
    });
    assert.equal(res.hasList, true);
    assert.equal(res.primary.source, "comment_viewer");
    assert.equal(res.primary.detail.likes, 2800);
    assert.equal(res.primary.items.length, 5);
    assert.equal(res.primary.items[0].detail.rank, 1);
    assert.equal(res.primary.items[0].t, 14);
    assert.equal(res.primary.items[4].detail.rank, 5);
    assert.equal(res.primary.items[4].t, null);
  });

  test("extractList: description timestamp list and creator comment fallbacks", () => {
    const descRes = Kupas.extractList({
      watch: {
        title: "Top 3 Tips",
        lengthSeconds: 120,
        description: "0:05 First tip\n0:20 Second tip\n0:45 Third tip"
      }
    });
    assert.equal(descRes.hasList, true);
    assert.equal(descRes.primary.source, "description");
    assert.equal(descRes.primary.items.length, 3);

    const creatorRes = Kupas.extractList({
      watch: {
        title: "Best 3 Picks",
        lengthSeconds: 120,
        description: "Just a video"
      },
      comments: {
        ok: true,
        comments: [
          {
            isPinned: true,
            isCreator: true,
            likes: 12,
            text: "1. First\n2. Second\n3. Third"
          }
        ]
      }
    });
    assert.equal(creatorRes.hasList, true);
    assert.equal(creatorRes.primary.source, "comment_pinned");
    assert.equal(creatorRes.primary.detail.likes, 12);
    assert.equal(creatorRes.primary.items.length, 3);
  });

  test("listToText: formats warnings, primary, nonRanked, notes, candidates, and handles null", () => {
    const list = Kupas.extractList({
      watch: {
        title: "Top 3 Movies",
        lengthSeconds: 200,
        chapters: [
          { title: "Intro", t: 0, source: "chapter" },
          { title: "Number 4", t: 10, source: "chapter" },
          { title: "Number 3", t: 20, source: "chapter" },
          { title: "Number 1", t: 30, source: "chapter" }
        ]
      },
      comments: {
        ok: true,
        comments: [
          { isPinned: true, isCreator: true, likes: 3, text: "number 2: Missing" },
          { isPinned: false, isCreator: false, likes: 77, text: "1. One\n2. Two\n3. Three\n4. Four\n5. Five" }
        ]
      }
    });
    const txt = Kupas.listToText(list, {
      nameNotWritten: "name not written",
      sections: {
        items: "List",
        nonRanked: "Not ranked",
        notes: "Creator notes",
        candidate: "Viewer list · $1 likes — may be wrong"
      },
      sources: { chapter: "chapter", comment_pinned: "pinned", comment_viewer: "viewer" },
      warnings: {
        rank_missing: "Rank $1 is missing from the video.",
        count_mismatch: "The title says $1, Kupas found $2.",
        sources_disagree: "Sources disagree on rank $1 — check below."
      }
    });
    assert.ok(txt.includes("Rank 2 is missing from the video."));
    assert.ok(txt.includes("List [chapter]\n0:10 #4 — name not written\n0:20 #3 — name not written\n0:30 #1 — name not written"));
    assert.ok(txt.includes("Not ranked [chapter]\n0:00 Intro"));
    assert.ok(txt.includes("Creator notes\nnumber 2: Missing [pinned · 3]"));
    assert.ok(txt.includes("Viewer list · 77 likes — may be wrong\n1. One"));
    assert.equal(Kupas.listToText(null), "");
  });

  test("extractList: moves unranked chapters to nonRanked when >= 75% carry a written rank", () => {
    const res = Kupas.extractList({
      watch: {
        title: "Top 8 Games",
        lengthSeconds: 120,
        chapters: [
          { title: "Opening", t: 0, source: "chapter" },
          { title: "8. Alpha", t: 10, source: "chapter" },
          { title: "7. Bravo", t: 20, source: "chapter" },
          { title: "6. Charlie", t: 30, source: "chapter" },
          { title: "5. Delta", t: 40, source: "chapter" },
          { title: "4. Echo", t: 50, source: "chapter" },
          { title: "3. Foxtrot", t: 60, source: "chapter" },
          { title: "2. Golf", t: 70, source: "chapter" },
          { title: "1. Hotel", t: 80, source: "chapter" },
          { title: "Wrap-up", t: 90, source: "chapter" }
        ]
      }
    });
    assert.equal(res.hasList, true);
    assert.equal(res.primary.items.length, 8);
    assert.equal(res.primary.items[0].text, "8. Alpha");
    assert.deepEqual(
      plain(res.primary.items.map((x) => x.detail.rank)),
      [8, 7, 6, 5, 4, 3, 2, 1]
    );
    assert.deepEqual(
      plain(res.nonRanked.map((x) => x.text)),
      ["Opening", "Wrap-up"]
    );
    assert.deepEqual(plain(res.warnings), []);
  });

  test("extractList: keeps unranked chapters in primary when < 75% carry a written rank", () => {
    const res = Kupas.extractList({
      watch: {
        title: "Top 10 Games",
        lengthSeconds: 120,
        chapters: [
          { title: "2. Alpha", t: 0, source: "chapter" },
          { title: "Bravo", t: 10, source: "chapter" },
          { title: "Charlie", t: 20, source: "chapter" },
          { title: "Delta", t: 30, source: "chapter" },
          { title: "Echo", t: 40, source: "chapter" },
          { title: "Foxtrot", t: 50, source: "chapter" },
          { title: "Golf", t: 60, source: "chapter" },
          { title: "Hotel", t: 70, source: "chapter" },
          { title: "India", t: 80, source: "chapter" },
          { title: "1. Juliet", t: 90, source: "chapter" }
        ]
      }
    });
    assert.equal(res.hasList, true);
    assert.equal(res.primary.items.length, 10);
    assert.deepEqual(plain(res.nonRanked), []);
    assert.deepEqual(plain(res.warnings), []);
  });
};
