"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  test("extractReview: matches -nya suffix and ignores plus after A300+ or chip+", () => {
    const Kupas = loadCore();
    const res = Kupas.extractReview({
      watch: {
        title: "Phone Review",
        lengthSeconds: 1000,
        chapters: [
          { title: "Intro", t: 0, source: "chapter" },
          { title: "Benchmark chip+ Storage", t: 100, source: "chapter" },
          { title: "Kesimpulan buat Itel A300+", t: 200, source: "chapter" },
          { title: "Minusnya di kamera", t: 300, source: "chapter" },
          { title: "Kekurangannya dan kelebihannya", t: 400, source: "chapter" },
          { title: "Plusnya layar oke", t: 500, source: "chapter" },
          { title: "Minuscule detail", t: 600, source: "chapter" },
          { title: "Surplus stock", t: 700, source: "chapter" }
        ]
      },
      comments: { ok: true, comments: [] }
    });
    assert.equal(res.ok, true);
    assert.equal(res.hasReview, true);
    assert.deepEqual(
      JSON.parse(JSON.stringify(res.highlights.map((h) => ({ text: h.text, t: h.t, kind: h.detail.kind })))),
      [
        { text: "Kesimpulan buat Itel A300+", t: 200, kind: "verdict" },
        { text: "Minusnya di kamera", t: 300, kind: "cons" },
        { text: "Kekurangannya dan kelebihannya", t: 400, kind: "cons" },
        { text: "Plusnya layar oke", t: 500, kind: "pros" }
      ]
    );
  });

  test("extractReview: orders highlights verdict -> cons -> pros, by time within group, and skips t=0 multi-chapter", () => {
    const Kupas = loadCore();
    const res = Kupas.extractReview({
      watch: {
        title: "Rekomendasi Laptop",
        lengthSeconds: 900,
        chapters: [
          { title: "Rekomendasi Laptop 2026", t: 0, source: "chapter" },
          { title: "Kelebihan layar", t: 100, source: "chapter" },
          { title: "Minus baterai", t: 300, source: "chapter" },
          { title: "Kekurangan port", t: 200, source: "chapter" },
          { title: "Verdict", t: 500, source: "chapter" }
        ]
      }
    });
    assert.deepEqual(
      JSON.parse(JSON.stringify(res.highlights.map((h) => ({ text: h.text, t: h.t, kind: h.detail.kind })))),
      [
        { text: "Verdict", t: 500, kind: "verdict" },
        { text: "Kekurangan port", t: 200, kind: "cons" },
        { text: "Minus baterai", t: 300, kind: "cons" },
        { text: "Kelebihan layar", t: 100, kind: "pros" }
      ]
    );
    assert.equal(res.chapters.length, 5);
  });

  test("extractReview: keeps one transcript hit per matching segment with non-hit context only", () => {
    const Kupas = loadCore();
    const res = Kupas.extractReview({
      watch: { title: "Monitor", lengthSeconds: 300, chapters: [] },
      transcript: [
        { text: "layarnya bagus", t: 5 },
        { text: "tapi minusnya di speaker", t: 9 },
        { text: "Itel A300+ dan chip+ kencang", t: 13 },
        { text: "kesimpulannya worth it", t: 17 }
      ]
    });
    assert.equal(res.needsTranscript, false);
    assert.equal(res.hasReview, true);
    assert.deepEqual(JSON.parse(JSON.stringify(res.warnings)), ["no_written_review"]);
    assert.equal(res.transcriptHits.length, 3);
    assert.deepEqual(JSON.parse(JSON.stringify(res.transcriptHits)), [
      {
        text: "layarnya bagus",
        t: 5,
        source: "transcript",
        detail: { kind: "pros", context: { before: null, after: null } }
      },
      {
        text: "tapi minusnya di speaker",
        t: 9,
        source: "transcript",
        detail: { kind: "cons", context: { before: null, after: "Itel A300+ dan chip+ kencang" } }
      },
      {
        text: "kesimpulannya worth it",
        t: 17,
        source: "transcript",
        detail: { kind: "verdict", context: { before: "Itel A300+ dan chip+ kencang", after: null } }
      }
    ]);
  });

  test("extractReview: ignores kurang (e.g. kurang lebih) while keeping kekurangan/kekurangannya", () => {
    const Kupas = loadCore();
    const noHit = Kupas.extractReview({
      watch: { title: "Review", lengthSeconds: 300, chapters: [] },
      transcript: [
        { text: "Halo semua", t: 0 },
        { text: "kurang lebih 10 menit pemakaian", t: 10 },
        { text: "Selesai", t: 20 }
      ]
    });
    assert.equal(noHit.transcriptHits.length, 0);
    assert.equal(noHit.hasReview, false);

    const withHit = Kupas.extractReview({
      watch: { title: "Review", lengthSeconds: 300, chapters: [] },
      transcript: [
        { text: "Pembuka", t: 0 },
        { text: "kekurangannya di baterai", t: 10 },
        { text: "Penutup", t: 20 }
      ]
    });
    assert.equal(withHit.transcriptHits.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(withHit.transcriptHits[0])), {
      text: "kekurangannya di baterai",
      t: 10,
      source: "transcript",
      detail: { kind: "cons", context: { before: "Pembuka", after: "Penutup" } }
    });
  });

  test("extractReview: caps transcript hits at 15 keeping verdict first, then cons, then pros, sorted by time", () => {
    const Kupas = loadCore();
    const segs = [];
    for (let i = 0; i < 15; i += 1) {
      segs.push({ text: `Filler A ${i}`, t: i * 30 });
      segs.push({ text: `Kelebihan fitur ${i}`, t: i * 30 + 10 });
      segs.push({ text: `Filler B ${i}`, t: i * 30 + 20 });
    }
    segs.push({ text: "Filler C", t: 500 });
    segs.push({ text: "Kekurangan pertama", t: 510 });
    segs.push({ text: "Filler D1", t: 520 });
    segs.push({ text: "Filler D2", t: 525 });
    segs.push({ text: "Kesimpulan akhir", t: 530 });

    const res = Kupas.extractReview({
      watch: { title: "Test", lengthSeconds: 600, chapters: [] },
      transcript: segs
    });
    assert.equal(res.transcriptHits.length, 15);
    assert.equal(res.transcriptHits[13].detail.kind, "cons");
    assert.equal(res.transcriptHits[13].t, 510);
    assert.equal(res.transcriptHits[14].detail.kind, "verdict");
    assert.equal(res.transcriptHits[14].t, 530);
    for (let i = 1; i < res.transcriptHits.length; i += 1) {
      assert.ok(res.transcriptHits[i].t >= res.transcriptHits[i - 1].t);
    }
  });

  test("extractReview: ignores viewer comments and keeps pinned/creator notes with likes", () => {
    const Kupas = loadCore();
    const res = Kupas.extractReview({
      watch: { title: "Review", lengthSeconds: 500, chapters: [] },
      comments: {
        ok: true,
        comments: [
          { text: "Pros: bagus\nCons: mahal", likes: 500, isPinned: false, isCreator: false },
          { text: "Maaf link di deskripsi", likes: 450, isPinned: true, isCreator: false }
        ]
      }
    });
    assert.equal(res.notes.length, 1);
    assert.equal(res.notes[0].source, "comment_pinned");
    assert.equal(res.notes[0].detail.likes, 450);
    assert.equal(res.hasReview, false);
    assert.equal(res.needsTranscript, true);
    assert.deepEqual(JSON.parse(JSON.stringify(res.warnings)), ["no_written_review"]);
  });

  test("extractReview: never throws on null/invalid input", () => {
    const Kupas = loadCore();
    const res = Kupas.extractReview(null);
    assert.equal(res.ok, true);
    assert.equal(res.hasReview, false);
    assert.deepEqual(JSON.parse(JSON.stringify(res.highlights)), []);
  });

  test("reviewToText: formats highlights, transcript hits, and notes with source once per heading", () => {
    const Kupas = loadCore();
    const review = Kupas.extractReview({
      watch: {
        title: "Review",
        lengthSeconds: 1000,
        chapters: [
          { title: "Minus", t: 775, source: "chapter" },
          { title: "Kesimpulan", t: 821, source: "chapter" }
        ]
      },
      comments: {
        ok: true,
        comments: [{ text: "Update harga", likes: 120, isPinned: true, isCreator: false }]
      },
      transcript: [{ text: "Worth it banget", t: 830 }]
    });
    const text = Kupas.reviewToText(review, {
      sections: { highlights: "Jump to", transcriptHits: "From the transcript", notes: "Creator notes" },
      kinds: { verdict: "verdict", cons: "cons", pros: "pros" },
      chapter: "chapter",
      transcript: "transcript",
      comment_pinned: "pinned"
    });
    assert.equal(
      text,
      [
        "Jump to [chapter]",
        "13:41 Kesimpulan (verdict)",
        "12:55 Minus (cons)",
        "",
        "From the transcript [transcript]",
        "13:50 Worth it banget (verdict)",
        "",
        "Creator notes",
        "Update harga [pinned \u00B7 120]"
      ].join("\n")
    );
  });
};
