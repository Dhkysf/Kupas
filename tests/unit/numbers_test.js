"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();

  test("numbers: empty and nullish values return 0", () => {
    assert.equal(Kupas.parseCount(""), 0);
    assert.equal(Kupas.parseCount("   "), 0);
    assert.equal(Kupas.parseCount(null), 0);
    assert.equal(Kupas.parseCount(undefined), 0);
  });

  test("numbers: plain and grouped integers", () => {
    assert.equal(Kupas.parseCount("12"), 12);
    assert.equal(Kupas.parseCount("1,234"), 1234);
  });

  test("numbers: Indonesian and English thousands", () => {
    assert.equal(Kupas.parseCount("2,8 rb"), 2800);
    assert.equal(Kupas.parseCount("1,5 rb"), 1500);
    assert.equal(Kupas.parseCount("1.5K"), 1500);
    assert.equal(Kupas.parseCount("10 rb"), 10000);
  });

  test("numbers: Indonesian and English millions", () => {
    assert.equal(Kupas.parseCount("1,2 jt"), 1200000);
    assert.equal(Kupas.parseCount("1.2M"), 1200000);
  });

  test("numbers: unrecognised values return null, never NaN", () => {
    for (const bad of ["abc", "-5", "NaN"]) {
      const res = Kupas.parseCount(bad);
      assert.equal(res, null);
      assert.ok(!Number.isNaN(res));
    }
  });
};
