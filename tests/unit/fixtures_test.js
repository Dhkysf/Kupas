"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { loadCore, ROOT } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();
  const videosDir = path.join(ROOT, "tests", "fixtures", "videos");

  const dirs = fs.existsSync(videosDir)
    ? fs.readdirSync(videosDir, { withFileTypes: true }).filter((d) => d.isDirectory())
    : [];

  for (const dir of dirs) {
    const id = dir.name;
    test(`fixture: ${id} matches expected.json`, () => {
      const base = path.join(videosDir, id);
      const watchJson = JSON.parse(fs.readFileSync(path.join(base, "watch.json"), "utf8"));
      const commentsJson = JSON.parse(fs.readFileSync(path.join(base, "comments.json"), "utf8"));
      const expected = JSON.parse(fs.readFileSync(path.join(base, "expected.json"), "utf8"));

      const w = Kupas.parseWatch(watchJson);
      assert.equal(w.ok, true, `${id}: parseWatch failed`);
      assert.ok(w.title && w.title.includes(expected.title_includes), `${id}: title mismatch`);
      assert.equal(w.channel, expected.channel, `${id}: channel mismatch`);
      assert.equal(Boolean(w.description && w.description.length > 0), expected.has_description, `${id}: description mismatch`);

      assert.equal(w.chapters.length, expected.chapters.count, `${id}: chapter count mismatch`);
      assert.equal(w.chapters[0]?.title || null, expected.chapters.first, `${id}: first chapter mismatch`);
      assert.equal(
        w.chapters.length > 0 ? w.chapters[w.chapters.length - 1].title : null,
        expected.chapters.last,
        `${id}: last chapter mismatch`
      );
      assert.equal(w.chapters[0]?.source || null, expected.chapters.source, `${id}: chapter source mismatch`);

      const c = Kupas.parseComments(commentsJson);
      assert.equal(c.ok, true, `${id}: parseComments failed`);
      assert.ok(c.comments.length >= expected.comments.min_count, `${id}: comments count too low`);
      assert.equal(c.comments.some((x) => x.isPinned), expected.comments.has_pinned, `${id}: pinned mismatch`);
      assert.equal(
        c.comments.filter((x) => x.isCreator).length,
        expected.comments.creator_count,
        `${id}: creator count mismatch`
      );
    });
  }
};
