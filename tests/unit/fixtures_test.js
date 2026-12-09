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

      if (expected.overview) {
        const ov = Kupas.buildOverview({ watch: w, comments: c, transcript: null });
        const expOv = expected.overview;
        if (expOv.timestamp_list) {
          assert.equal(ov.timestampList.length, expOv.timestamp_list.count, `${id}: timestampList count`);
          assert.equal(ov.timestampList[0]?.text, expOv.timestamp_list.first, `${id}: timestampList first`);
          assert.equal(ov.timestampList[0]?.t, expOv.timestamp_list.first_t, `${id}: timestampList first_t`);
          assert.equal(
            ov.timestampList[ov.timestampList.length - 1]?.text,
            expOv.timestamp_list.last,
            `${id}: timestampList last`
          );
          assert.equal(
            ov.timestampList[ov.timestampList.length - 1]?.t,
            expOv.timestamp_list.last_t,
            `${id}: timestampList last_t`
          );
        }
        if (typeof expOv.kept_count === "number") {
          assert.equal(ov.description.kept.length, expOv.kept_count, `${id}: kept count`);
        }
        if (Array.isArray(expOv.kept_includes)) {
          const keptLines = ov.description.kept.map((k) => k.text);
          for (const needle of expOv.kept_includes) {
            assert.ok(keptLines.some((l) => l.includes(needle)), `${id}: kept missing "${needle}"`);
          }
        }
        if (Array.isArray(expOv.kept_excludes)) {
          const keptLines = ov.description.kept.map((k) => k.text);
          for (const needle of expOv.kept_excludes) {
            assert.ok(!keptLines.some((l) => l.includes(needle)), `${id}: kept should exclude "${needle}"`);
          }
        }
        if (Array.isArray(expOv.removed_includes)) {
          const removedLines = ov.description.removed.map((r) => r.text);
          for (const needle of expOv.removed_includes) {
            assert.ok(removedLines.some((l) => l.includes(needle)), `${id}: removed missing "${needle}"`);
          }
        }
        if (typeof expOv.notes_count === "number") {
          assert.equal(ov.notes.length, expOv.notes_count, `${id}: notes count`);
        }
        if (Array.isArray(expOv.notes_sources)) {
          assert.deepEqual(
            JSON.parse(JSON.stringify(ov.notes.map((n) => n.source))),
            expOv.notes_sources,
            `${id}: notes sources`
          );
        }
        if (Array.isArray(expOv.warnings)) {
          assert.deepEqual(
            JSON.parse(JSON.stringify(ov.warnings)),
            expOv.warnings,
            `${id}: overview warnings`
          );
        }
        if (expOv.nav) {
          assert.equal(ov.nav.length, expOv.nav.count, `${id}: nav count`);
          assert.equal(ov.nav[0]?.source || null, expOv.nav.source, `${id}: nav source`);
          assert.equal(ov.nav[0]?.t ?? null, expOv.nav.first_t, `${id}: nav first_t`);
          assert.equal(
            ov.nav.length > 0 ? ov.nav[ov.nav.length - 1].t : null,
            expOv.nav.last_t,
            `${id}: nav last_t`
          );
        }
        if (typeof expOv.navDuplicates === "boolean") {
          assert.equal(ov.navDuplicates, expOv.navDuplicates, `${id}: navDuplicates`);
        }
      }

      if (expected.recipe) {
        const rec = Kupas.extractRecipe({ watch: w, comments: c, transcript: null });
        const expRec = expected.recipe;
        assert.equal(rec.hasRecipe, expRec.hasRecipe, `${id}: recipe hasRecipe`);
        if (expRec.ingredients_source !== undefined) {
          assert.equal(rec.ingredients.source, expRec.ingredients_source, `${id}: recipe ingredients source`);
        }
        if (typeof expRec.ingredients_count === "number") {
          const totalIng = rec.ingredients.groups.reduce((sum, g) => sum + g.items.length, 0);
          assert.equal(totalIng, expRec.ingredients_count, `${id}: recipe ingredients count`);
        }
        if (Array.isArray(expRec.groups)) {
          assert.equal(rec.ingredients.groups.length, expRec.groups.length, `${id}: recipe groups count`);
          for (let i = 0; i < expRec.groups.length; i += 1) {
            const g = rec.ingredients.groups[i];
            const eg = expRec.groups[i];
            assert.equal(g.title, eg.title, `${id}: recipe group[${i}] title`);
            assert.equal(g.items.length, eg.count, `${id}: recipe group[${i}] count`);
            if (eg.first !== undefined) assert.equal(g.items[0]?.text, eg.first, `${id}: recipe group[${i}] first`);
            if (eg.first_raw !== undefined) {
              assert.equal(g.items[0]?.detail?.raw, eg.first_raw, `${id}: recipe group[${i}] first_raw`);
            }
            if (eg.last !== undefined) {
              assert.equal(g.items[g.items.length - 1]?.text, eg.last, `${id}: recipe group[${i}] last`);
            }
            if (Array.isArray(eg.includes)) {
              const texts = g.items.map((it) => it.text);
              for (const needle of eg.includes) {
                assert.ok(texts.includes(needle), `${id}: recipe group[${i}] missing "${needle}"`);
              }
            }
          }
        }
        if (typeof expRec.steps_count === "number") {
          assert.equal(rec.steps.items.length, expRec.steps_count, `${id}: recipe steps count`);
        }
        if (expRec.steps_source !== undefined) {
          assert.equal(rec.steps.source, expRec.steps_source, `${id}: recipe steps source`);
        }
        if (expRec.steps_first !== undefined) {
          assert.equal(rec.steps.items[0]?.text, expRec.steps_first, `${id}: recipe steps first`);
        }
        if (expRec.steps_first_t !== undefined) {
          assert.equal(rec.steps.items[0]?.t, expRec.steps_first_t, `${id}: recipe steps first_t`);
        }
        if (expRec.steps_last !== undefined) {
          assert.equal(
            rec.steps.items[rec.steps.items.length - 1]?.text,
            expRec.steps_last,
            `${id}: recipe steps last`
          );
        }
        if (expRec.steps_last_t !== undefined) {
          assert.equal(
            rec.steps.items[rec.steps.items.length - 1]?.t,
            expRec.steps_last_t,
            `${id}: recipe steps last_t`
          );
        }
        if (Array.isArray(expRec.warnings)) {
          assert.deepEqual(JSON.parse(JSON.stringify(rec.warnings)), expRec.warnings, `${id}: recipe warnings`);
        }
        if (typeof expRec.needsTranscript === "boolean") {
          assert.equal(rec.needsTranscript, expRec.needsTranscript, `${id}: recipe needsTranscript`);
        }
      }
    });
  }
};
