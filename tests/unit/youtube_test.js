"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();

  test("youtube: standard watch URL", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  });

  test("youtube: watch URL with extra params", () => {
    assert.equal(
      Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=PzSHErWPv1M&t=42s&list=PL123"),
      "PzSHErWPv1M"
    );
  });

  test("youtube: v param not first", () => {
    assert.equal(
      Kupas.videoIdFromUrl("https://www.youtube.com/watch?list=PL123&v=5zHFg0F1_Ao"),
      "5zHFg0F1_Ao"
    );
  });

  test("youtube: rejects m.youtube.com", () => {
    assert.equal(Kupas.videoIdFromUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ"), null);
  });

  test("youtube: rejects /shorts/", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ"), null);
  });

  test("youtube: rejects youtu.be", () => {
    assert.equal(Kupas.videoIdFromUrl("https://youtu.be/dQw4w9WgXcQ"), null);
  });

  test("youtube: rejects home and channel URLs", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/"), null);
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/@GadgetIn"), null);
  });

  test("youtube: rejects 10-char and 12-char IDs", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXc"), null);
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQQ"), null);
  });

  test("youtube: rejects invalid characters in ID", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch?v=dQw4w9WgXc!"), null);
  });

  test("youtube: rejects missing v, http, javascript:, empty, non-string", () => {
    assert.equal(Kupas.videoIdFromUrl("https://www.youtube.com/watch"), null);
    assert.equal(Kupas.videoIdFromUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ"), null);
    assert.equal(Kupas.videoIdFromUrl("javascript:alert(1)"), null);
    assert.equal(Kupas.videoIdFromUrl(""), null);
    assert.equal(Kupas.videoIdFromUrl(null), null);
    assert.equal(Kupas.videoIdFromUrl(undefined), null);
  });
};
