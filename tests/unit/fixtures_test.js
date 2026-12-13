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
      const expectedCommentsOk = expected.comments.ok !== undefined ? expected.comments.ok : true;
      assert.equal(c.ok, expectedCommentsOk, `${id}: parseComments failed`);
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

      if (expected.list) {
        const list = Kupas.extractList({ watch: w, comments: c });
        const expList = expected.list;
        assert.equal(list.hasList, expList.hasList, `${id}: list hasList`);
        if (expList.titleCount !== undefined) {
          assert.equal(list.titleCount, expList.titleCount, `${id}: list titleCount`);
        }
        if (expList.primary) {
          assert.ok(list.primary, `${id}: list primary missing`);
          assert.equal(list.primary.source, expList.primary.source, `${id}: list primary source`);
          assert.equal(list.primary.items.length, expList.primary.count, `${id}: list primary count`);
          if (expList.primary.likes !== undefined) {
            assert.equal(list.primary.detail?.likes, expList.primary.likes, `${id}: list primary likes`);
          }
          if (expList.primary.first !== undefined) {
            assert.equal(list.primary.items[0]?.text, expList.primary.first, `${id}: list primary first`);
          }
          if (expList.primary.first_t !== undefined) {
            assert.equal(list.primary.items[0]?.t, expList.primary.first_t, `${id}: list primary first_t`);
          }
          if (expList.primary.last !== undefined) {
            assert.equal(
              list.primary.items[list.primary.items.length - 1]?.text,
              expList.primary.last,
              `${id}: list primary last`
            );
          }
          if (expList.primary.last_t !== undefined) {
            assert.equal(
              list.primary.items[list.primary.items.length - 1]?.t,
              expList.primary.last_t,
              `${id}: list primary last_t`
            );
          }
          if (Array.isArray(expList.primary.ranks)) {
            assert.deepEqual(
              JSON.parse(JSON.stringify(list.primary.items.map((it) => it.detail?.rank ?? null))),
              expList.primary.ranks,
              `${id}: list primary ranks`
            );
          }
          if (expList.primary.all_rank_null) {
            assert.ok(
              list.primary.items.every((it) => it.detail?.rank === null),
              `${id}: list primary all_rank_null`
            );
          }
          if (expList.primary.all_text_null) {
            assert.ok(
              list.primary.items.every((it) => it.text === null),
              `${id}: list primary all_text_null`
            );
          }
          if (Array.isArray(expList.primary.includes)) {
            const texts = list.primary.items.map((it) => it.text);
            for (const needle of expList.primary.includes) {
              assert.ok(texts.includes(needle), `${id}: list primary missing "${needle}"`);
            }
          }
        }
        if (Array.isArray(expList.nonRanked)) {
          assert.deepEqual(
            JSON.parse(JSON.stringify(list.nonRanked.map((it) => it.text))),
            expList.nonRanked,
            `${id}: list nonRanked`
          );
        }
        if (typeof expList.notes_count === "number") {
          assert.equal(list.notes.length, expList.notes_count, `${id}: list notes count`);
        }
        if (Array.isArray(expList.notes_ranks)) {
          assert.deepEqual(
            JSON.parse(JSON.stringify(list.notes.map((it) => it.detail?.rank ?? null))),
            expList.notes_ranks,
            `${id}: list notes ranks`
          );
        }
        if (Array.isArray(expList.candidates)) {
          assert.equal(list.candidates.length, expList.candidates.length, `${id}: list candidates count`);
          for (let i = 0; i < expList.candidates.length; i += 1) {
            const cnd = list.candidates[i];
            const ec = expList.candidates[i];
            assert.equal(cnd.source, ec.source, `${id}: list candidate[${i}] source`);
            assert.equal(cnd.detail?.likes, ec.likes, `${id}: list candidate[${i}] likes`);
            assert.equal(cnd.items.length, ec.count, `${id}: list candidate[${i}] count`);
            if (ec.first !== undefined) assert.equal(cnd.items[0]?.text, ec.first, `${id}: list candidate[${i}] first`);
            if (ec.last !== undefined) {
              assert.equal(cnd.items[cnd.items.length - 1]?.text, ec.last, `${id}: list candidate[${i}] last`);
            }
          }
        }
        if (Array.isArray(expList.warnings)) {
          assert.deepEqual(
            JSON.parse(JSON.stringify(list.warnings)),
            expList.warnings,
            `${id}: list warnings`
          );
        }
      }

      if (expected.review) {
        const rev = Kupas.extractReview({ watch: w, comments: c, transcript: null });
        const expRev = expected.review;
        assert.equal(rev.hasReview, expRev.hasReview, `${id}: review hasReview`);
        if (Array.isArray(expRev.highlights)) {
          assert.deepEqual(
            JSON.parse(
              JSON.stringify(
                rev.highlights.map((h) => ({ text: h.text, t: h.t, kind: h.detail?.kind }))
              )
            ),
            expRev.highlights,
            `${id}: review highlights`
          );
        }
        if (typeof expRev.chapters_count === "number") {
          assert.equal(rev.chapters.length, expRev.chapters_count, `${id}: review chapters count`);
        }
        if (typeof expRev.notes_count === "number") {
          assert.equal(rev.notes.length, expRev.notes_count, `${id}: review notes count`);
        }
        if (expRev.notes_first_source !== undefined) {
          assert.equal(rev.notes[0]?.source, expRev.notes_first_source, `${id}: review notes first source`);
        }
        if (expRev.notes_first_likes !== undefined) {
          assert.equal(rev.notes[0]?.detail?.likes, expRev.notes_first_likes, `${id}: review notes first likes`);
        }
        if (typeof expRev.needsTranscript === "boolean") {
          assert.equal(rev.needsTranscript, expRev.needsTranscript, `${id}: review needsTranscript`);
        }
        if (Array.isArray(expRev.warnings)) {
          assert.deepEqual(
            JSON.parse(JSON.stringify(rev.warnings)),
            expRev.warnings,
            `${id}: review warnings`
          );
        }
      }
      if (expected.classify) {
        const ov = Kupas.buildOverview({ watch: w, comments: c, transcript: null });
        const rec = Kupas.extractRecipe({ watch: w, comments: c, transcript: null, overview: ov });
        const lst = Kupas.extractList({ watch: w, comments: c, overview: ov });
        const rev = Kupas.extractReview({ watch: w, comments: c, transcript: null, overview: ov });
        const cls = Kupas.classifyVideo({ recipe: rec, list: lst, review: rev });
        assert.equal(cls.tab, expected.classify.tab, `${id}: classify tab`);
      }
    });
  }
};
