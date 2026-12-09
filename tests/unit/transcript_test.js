"use strict";

const { loadCore } = require("../helpers/harness");

const plain = (v) => JSON.parse(JSON.stringify(v));

module.exports = (test, assert) => {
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
