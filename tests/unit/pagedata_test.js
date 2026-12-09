"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();

  test("pagedata: extractJsonVar decodes var with braces, semicolons, and escaped quotes inside strings", () => {
    const html = [
      "<script>",
      'var ytInitialData = {"title":"a }; { \\"quoted\\" }","nested":{"arr":[1,2,3]}};',
      "var other = 1;",
      "</script>"
    ].join("\n");

    const parsed = JSON.parse(JSON.stringify(Kupas.extractJsonVar(html, "ytInitialData")));
    assert.deepEqual(parsed, {
      title: 'a }; { "quoted" }',
      nested: { arr: [1, 2, 3] }
    });
  });

  test("pagedata: extractJsonVar supports window['name'] = form", () => {
    const html = '<script>window["ytInitialPlayerResponse"] = {"videoDetails":{"videoId":"abc12345678"}};</script>';
    const parsed = JSON.parse(JSON.stringify(Kupas.extractJsonVar(html, "ytInitialPlayerResponse")));
    assert.deepEqual(parsed, { videoDetails: { videoId: "abc12345678" } });
  });

  test("pagedata: extractJsonVar returns null for missing var or truncated JSON", () => {
    assert.equal(Kupas.extractJsonVar("<script>var a = 1;</script>", "ytInitialData"), null);
    assert.equal(Kupas.extractJsonVar('<script>var ytInitialData = {"a": [1, 2</script>', "ytInitialData"), null);
    assert.equal(Kupas.extractJsonVar(null, "ytInitialData"), null);
  });

  test("pagedata: extractYtcfg merges multiple ytcfg.set blocks and sets missing fields to null", () => {
    const html = [
      '<script>ytcfg.set({"INNERTUBE_API_KEY":"key123","HL":"id"});</script>',
      '<script>ytcfg.set({"INNERTUBE_CLIENT_VERSION":"2.20261208","INNERTUBE_CONTEXT":{"client":{"visitorData":"vis456"}}});</script>'
    ].join("\n");

    assert.deepEqual(JSON.parse(JSON.stringify(Kupas.extractYtcfg(html))), {
      apiKey: "key123",
      clientVersion: "2.20261208",
      visitorData: "vis456",
      hl: "id",
      gl: null
    });
  });
};
