"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();
  const plain = (v) => JSON.parse(JSON.stringify(v));

  test("extractRecipe: strips leading bullets and preserves raw in detail.raw", () => {
    const res = Kupas.extractRecipe({
      watch: {
        description: ["RESEP:", "-135 ml Ultra Milk full cream", "• 40 Gr Mentega tawar", "* 75 Gr Gula pasir"].join("\n")
      }
    });
    assert.equal(res.hasRecipe, true);
    assert.equal(res.ingredients.groups.length, 1);
    assert.equal(res.ingredients.groups[0].title, "RESEP:");
    assert.equal(res.ingredients.groups[0].items[0].text, "135 ml Ultra Milk full cream");
    assert.equal(res.ingredients.groups[0].items[0].detail.raw, "-135 ml Ultra Milk full cream");
    assert.equal(res.ingredients.groups[0].items[1].text, "40 Gr Mentega tawar");
    assert.equal(res.ingredients.groups[0].items[2].text, "75 Gr Gula pasir");
  });

  test("extractRecipe: handles fractions, decimals, ranges, and unit-only lines", () => {
    const res = Kupas.extractRecipe({
      watch: {
        description: [
          "Ingredients:",
          "½ sdt garam",
          "2,5 sdm kecap",
          "1.5 cup milk",
          "2-3 siung bawang putih",
          "Garam secukupnya"
        ].join("\n")
      }
    });
    assert.equal(res.hasRecipe, true);
    assert.equal(res.ingredients.groups[0].items.length, 5);
  });

  test("extractRecipe: excludes numbered steps, timestamps, and single non-header numbers", () => {
    const res = Kupas.extractRecipe({
      watch: {
        description: [
          "42 Best Roblox Games to Play Alone",
          "Laptop 113 juta bisa bikin game",
          "00:00 Pembukaan",
          "01:40 1 - 1.5 Juta",
          "2 sdm gula",
          "1. Campur rata bahan",
          "2) Aduk hingga larut"
        ].join("\n")
      }
    });
    assert.equal(res.hasRecipe, false);
    assert.equal(res.ingredients.groups.length, 0);
  });

  test("extractRecipe: accepts >= 3 consecutive ingredient lines without header, and 1-2 with header", () => {
    const noHeader = Kupas.extractRecipe({
      watch: { description: "200 g tepung\n100 ml air\n1 sdt garam" }
    });
    assert.equal(noHeader.hasRecipe, true);
    assert.equal(noHeader.ingredients.groups[0].title, null);
    assert.equal(noHeader.ingredients.groups[0].items.length, 3);

    const withHeader = Kupas.extractRecipe({
      watch: { description: ["Bahan:", "200 g tepung", "100 ml air"].join("\n") }
    });
    assert.equal(withHeader.ingredients.groups.length, 1);
    assert.equal(withHeader.ingredients.groups[0].items.length, 2);
  });

  test("extractRecipe: keeps blank lines inside a group, splits on -, ignores empty headers", () => {
    const res = Kupas.extractRecipe({
      watch: {
        description: [
          "ES PISANG HIJAU",
          "",
          "BAHAN 1 : Campur jadi 1",
          "120 g tepung terigu",
          "",
          "120 g tepung beras",
          "-",
          "BAHAN 3 : Saus santan",
          "700 ml air",
          "1/8 vanili",
          "",
          "Biar gampang:",
          "00:00 Intro"
        ].join("\n")
      }
    });
    assert.equal(res.ingredients.groups.length, 2);
    assert.equal(res.ingredients.groups[0].title, "BAHAN 1 : Campur jadi 1");
    assert.equal(res.ingredients.groups[0].items.length, 2);
    assert.equal(res.ingredients.groups[1].title, "BAHAN 3 : Saus santan");
    assert.equal(res.ingredients.groups[1].items.length, 2);
  });

  test("extractRecipe: extracts written steps with header or >= 3 long numbered lines", () => {
    const withHeader = Kupas.extractRecipe({
      watch: {
        description: [
          "Bahan:",
          "100 g tepung",
          "100 ml air",
          "1 sdt garam",
          "",
          "Cara Membuat :",
          "1. Campur rata semua bahan hingga tidak bergerindil.",
          "2. Masak dengan api kecil sampai matang."
        ].join("\n")
      }
    });
    assert.equal(withHeader.steps.source, "description");
    assert.equal(withHeader.steps.items.length, 2);
    assert.deepEqual(plain(withHeader.warnings), []);

    const noHeader = Kupas.extractRecipe({
      watch: {
        description: [
          "1. Campur rata tepung, gula, dan garam dalam wadah besar.",
          "2. Tuang air sedikit demi sedikit sambil terus diaduk rata.",
          "3. Kukus adonan selama dua puluh menit sampai matang."
        ].join("\n")
      }
    });
    assert.equal(noHeader.hasRecipe, true);
    assert.equal(noHeader.steps.source, "description");
    assert.equal(noHeader.steps.items.length, 3);
  });

  test("extractRecipe: falls back to chapters, then transcript (max 20 sorted), then needsTranscript", () => {
    const chapRes = Kupas.extractRecipe({
      watch: {
        description: ["Bahan:", "100 g tepung", "100 ml air", "1 sdt garam"].join("\n"),
        chapters: [{ title: "Prep", t: 0, source: "chapter" }]
      }
    });
    assert.equal(chapRes.steps.source, "chapter");
    assert.equal(chapRes.steps.items.length, 1);
    assert.deepEqual(plain(chapRes.warnings), ["steps_not_written"]);
    assert.equal(chapRes.needsTranscript, false);

    const segments = [];
    for (let i = 25; i >= 1; i -= 1) {
      segments.push({ text: `Add ${i} ml water and mix well`, t: i * 10 });
    }
    segments.push({ text: "Welcome to my channel", t: 0 });
    const trRes = Kupas.extractRecipe({
      watch: { description: ["Bahan:", "100 g tepung", "100 ml air", "1 sdt garam"].join("\n") },
      transcript: { ok: true, segments }
    });
    assert.equal(trRes.steps.source, "transcript");
    assert.equal(trRes.steps.items.length, 20);
    assert.equal(trRes.steps.items[0].t, 10);
    assert.equal(trRes.steps.items[19].t, 200);
    assert.deepEqual(plain(trRes.warnings), ["steps_from_transcript"]);

    const noneRes = Kupas.extractRecipe({
      watch: { description: ["Bahan:", "100 g tepung", "100 ml air", "1 sdt garam"].join("\n") }
    });
    assert.equal(noneRes.steps.items.length, 0);
    assert.deepEqual(plain(noneRes.warnings), ["steps_not_written"]);
    assert.equal(noneRes.needsTranscript, true);
  });

  test("extractRecipe: falls back to pinned/creator comment for ingredients when description has none", () => {
    const res = Kupas.extractRecipe({
      watch: { description: "Tonton sampai habis ya!" },
      comments: {
        ok: true,
        comments: [
          { isPinned: true, isCreator: true, text: ["Resep:", "200 g tepung", "100 ml air", "1 sdt garam"].join("\n"), likes: 10 }
        ]
      }
    });
    assert.equal(res.hasRecipe, true);
    assert.equal(res.ingredients.source, "comment_pinned");
    assert.equal(res.ingredients.groups[0].items.length, 3);
  });

  test("recipeToText: formats groups and timed steps cleanly and never throws", () => {
    const recipe = Kupas.extractRecipe({
      watch: {
        description: ["Resep:", "100 g tepung", "100 ml air", "1 sdt garam"].join("\n"),
        chapters: [{ title: "Prep", t: 65, source: "chapter" }]
      }
    });
    const txt = Kupas.recipeToText(recipe, {
      sections: { ingredients: "Ingredients", steps: "Steps" },
      sources: { description: "description", chapter: "chapter" }
    });
    assert.ok(txt.includes("Ingredients [description]"));
    assert.ok(txt.includes(["Resep:", "100 g tepung"].join("\n")));
    assert.ok(txt.includes("Steps [chapter]\n1:05 Prep"));
    assert.equal(Kupas.recipeToText(null), "");
  });
};
