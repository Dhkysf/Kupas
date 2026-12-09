"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  test("formatTime: formats seconds into m:ss or h:mm:ss", () => {
    const Kupas = loadCore();
    assert.equal(Kupas.formatTime(0), "0:00");
    assert.equal(Kupas.formatTime(5), "0:05");
    assert.equal(Kupas.formatTime(65), "1:05");
    assert.equal(Kupas.formatTime(3599), "59:59");
    assert.equal(Kupas.formatTime(3600), "1:00:00");
    assert.equal(Kupas.formatTime(3661), "1:01:01");
    assert.equal(Kupas.formatTime(7325.9), "2:02:05");
  });

  test("formatTime: returns empty string for null or invalid inputs", () => {
    const Kupas = loadCore();
    assert.equal(Kupas.formatTime(null), "");
    assert.equal(Kupas.formatTime(undefined), "");
    assert.equal(Kupas.formatTime(NaN), "");
    assert.equal(Kupas.formatTime(-1), "");
    assert.equal(Kupas.formatTime(Infinity), "");
    assert.equal(Kupas.formatTime("60"), "");
  });

  test("parseTimestamp: parses m:ss and h:mm:ss with surrounding whitespace", () => {
    const Kupas = loadCore();
    assert.equal(Kupas.parseTimestamp("0:00"), 0);
    assert.equal(Kupas.parseTimestamp("0:05"), 5);
    assert.equal(Kupas.parseTimestamp("12:34"), 754);
    assert.equal(Kupas.parseTimestamp("100:00"), 6000);
    assert.equal(Kupas.parseTimestamp("1:02:03"), 3723);
    assert.equal(Kupas.parseTimestamp("  0:05 \n"), 5);
    assert.equal(Kupas.parseTimestamp("\t1:02:03\r\n"), 3723);
  });

  test("parseTimestamp: returns null for invalid inputs", () => {
    const Kupas = loadCore();
    for (const bad of ["", "   ", "abc", "0:60", "1:60:00", "1:5", "-1:00", "1:02:03:04", null, undefined, 42, {}]) {
      assert.equal(Kupas.parseTimestamp(bad), null);
    }
  });

  test("lexicon: exports frozen ID+EN lists and whole-word compiler", () => {
    const Kupas = loadCore();
    assert.ok(Array.isArray(Kupas.LEXICON.promoWords) && Kupas.LEXICON.promoWords.includes("saweria"));
    assert.ok(Array.isArray(Kupas.LEXICON.units) && Kupas.LEXICON.units.includes("sdm"));
    const re = Kupas.compileWordList(["beli di", "music:"]);
    assert.equal(re.test("2 buah belimbing"), false);
    assert.equal(re.test("Beli di toko"), true);
    assert.equal(re.test("Music : Marshmallow"), true);

    assert.ok(Array.isArray(Kupas.LEXICON.reviewVerdict) && Kupas.LEXICON.reviewVerdict.includes("kesimpulan"));
    assert.ok(Array.isArray(Kupas.LEXICON.reviewCons) && Kupas.LEXICON.reviewCons.includes("minus"));
    assert.ok(Array.isArray(Kupas.LEXICON.reviewPros) && Kupas.LEXICON.reviewPros.includes("kelebihan"));
    assert.ok(Array.isArray(Kupas.LEXICON.reviewKeywords) && Kupas.LEXICON.reviewKeywords.includes("kesimpulan"));
    const nyaRe = Kupas.compileWordList(["minus", "plus"], { indonesianNya: true });
    assert.equal(nyaRe.test("minusnya"), true);
    assert.equal(nyaRe.test("minus-nya"), true);
    assert.equal(nyaRe.test("A300+"), false);
    assert.equal(nyaRe.test("chip+"), false);
  });

  test("findTimestamps: finds m:ss, mm:ss, h:mm:ss and ignores URLs, prices, and longer numbers", () => {
    const Kupas = loadCore();
    assert.deepEqual(
      JSON.parse(JSON.stringify(Kupas.findTimestamps("Intro 0:00 and 01:02:03 end"))),
      [
        { t: 0, raw: "0:00", index: 6 },
        { t: 3723, raw: "01:02:03", index: 15 }
      ]
    );
    assert.deepEqual(
      JSON.parse(JSON.stringify(Kupas.findTimestamps("Rp 5.000, ratio 1:2, 1234:56, https://example.com/0:45"))),
      []
    );
  });

  test("parseTimestampList: parses all 5 shapes, requires >= 3 increasing, respects lengthSeconds", () => {
    const Kupas = loadCore();
    const block = [
      "0:45 Title one",
      "00:55 - Title two",
      "Title three - 1:10",
      "1. 1:20 - Neon nights",
      "#3 Title five (2:10)",
      "9:59 Beyond length"
    ].join("\n");
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseTimestampList(block, 200))), [
      { t: 45, text: "Title one", source: "description" },
      { t: 55, text: "Title two", source: "description" },
      { t: 70, text: "Title three", source: "description" },
      { t: 80, text: "1. Neon nights", source: "description" },
      { t: 130, text: "#3 Title five", source: "description" }
    ]);
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseTimestampList("0:10 A\n0:20 B", 100))), []);
    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.parseTimestampList("0:20 A\n0:10 B\n0:30 C", 100))), []);
  });

  test("cleanDescription: removes noise by why code, preserves whole-word belimbing and lone dash", () => {
    const Kupas = loadCore();
    const desc = [
      "",
      "2 buah belimbing",
      "-",
      "Rp 5.000",
      "0:15 Intro",
      "====",
      "https://example.com/a",
      "@someone",
      "#tag1 #tag2",
      "👇👇👇",
      "Saweria: link",
      "Follow me",
      "Contact [email] or " + "test" + "@example.com",
      "PERALATAN MASAK",
      "👇👇👇",
      "https://tokopedia.link/abc",
      "V I D E O S    T O    W A T C H    N E X T :",
      "",
      "https://www.youtube.com/watch?v=123",
      ""
    ].join("\n");
    const res = Kupas.cleanDescription(desc);
    assert.deepEqual(
      JSON.parse(JSON.stringify(res.kept)),
      [
        { text: "2 buah belimbing", t: null },
        { text: "-", t: null },
        { text: "Rp 5.000", t: null },
        { text: "0:15 Intro", t: 15 }
      ]
    );
    assert.deepEqual(
      JSON.parse(JSON.stringify(res.removed.map((r) => r.why))),
      ["separator", "url", "social", "hashtag", "emoji", "promo", "social", "email", "orphan_header", "emoji", "url", "orphan_header", "url"]
    );
  });
};
