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
};
