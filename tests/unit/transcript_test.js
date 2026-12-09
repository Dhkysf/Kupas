"use strict";

const { loadCore } = require("../helpers/harness");

const plain = (v) => JSON.parse(JSON.stringify(v));

module.exports = (test, assert) => {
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

  test("normalizeTranscript: collapses whitespace, drops invalid/empty, sorts, deduplicates consecutive", () => {
    const Kupas = loadCore();
    const rows = [
      { time: "0:12", text: "Second\n  line  here" },
      { time: "0:05", text: "First" },
      { time: "0:05", text: "First" },
      { time: "0:05", text: "Different at same t" },
      { time: "0:20", text: "   \n\t  " },
      { time: "bad", text: "Invalid time" },
      { text: "Missing time" },
      null,
      { time: "0:12", text: "Second line here" }
    ];

    assert.deepEqual(plain(Kupas.normalizeTranscript(rows)), [
      { t: 5, text: "First" },
      { t: 5, text: "Different at same t" },
      { t: 12, text: "Second line here" }
    ]);
  });

  test("normalizeTranscript: never throws on non-array or junk inputs", () => {
    const Kupas = loadCore();
    for (const bad of [null, undefined, 42, "str", {}]) {
      assert.deepEqual(plain(Kupas.normalizeTranscript(bad)), []);
    }
  });
};
