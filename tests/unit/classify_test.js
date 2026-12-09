"use strict";

const { loadCore } = require("../helpers/harness");

module.exports = (test, assert) => {
  const Kupas = loadCore();

  test("classifyVideo: null/invalid input returns overview with zero scores", () => {
    for (const input of [null, undefined, {}, "bad", 42]) {
      assert.deepEqual(JSON.parse(JSON.stringify(Kupas.classifyVideo(input))), {
        tab: "overview",
        scores: { recipe: 0, list: 0, review: 0 }
      });
    }
  });

  test("classifyVideo: scores recipe, list, review, and all-zero overview", () => {
    assert.deepEqual(
      JSON.parse(
        JSON.stringify(
          Kupas.classifyVideo({
            recipe: { hasRecipe: false, steps: { source: "description", items: [{ text: "x" }] } },
            list: { hasList: false, titleCount: 10 },
            review: { hasReview: false, highlights: [{ detail: { kind: "verdict" } }] }
          })
        )
      ),
      { tab: "overview", scores: { recipe: 0, list: 0, review: 0 } }
    );

    assert.deepEqual(
      JSON.parse(
        JSON.stringify(
          Kupas.classifyVideo({
            recipe: { hasRecipe: true, steps: { source: "transcript", items: [{ text: "step" }] } },
            list: { hasList: false, titleCount: null },
            review: { hasReview: false, highlights: [] }
          })
        )
      ),
      { tab: "recipe", scores: { recipe: 2, list: 0, review: 0 } }
    );

    assert.deepEqual(
      JSON.parse(
        JSON.stringify(
          Kupas.classifyVideo({
            recipe: { hasRecipe: true, steps: { source: "description", items: [{ text: "step" }] } },
            list: { hasList: true, titleCount: null },
            review: { hasReview: false, highlights: [] }
          })
        )
      ),
      { tab: "recipe", scores: { recipe: 3, list: 2, review: 0 } }
    );

    assert.deepEqual(
      JSON.parse(
        JSON.stringify(
          Kupas.classifyVideo({
            recipe: { hasRecipe: true, steps: { source: "chapters", items: [{ text: "s" }] } },
            list: { hasList: true, titleCount: 10 },
            review: { hasReview: false, highlights: [] }
          })
        )
      ),
      { tab: "list", scores: { recipe: 2, list: 3, review: 0 } }
    );

    assert.deepEqual(
      JSON.parse(
        JSON.stringify(
          Kupas.classifyVideo({
            recipe: { hasRecipe: false },
            list: { hasList: true, titleCount: null },
            review: { hasReview: true, highlights: [{ detail: { kind: "verdict" } }] }
          })
        )
      ),
      { tab: "review", scores: { recipe: 0, list: 2, review: 3 } }
    );
  });

  test("classifyVideo: breaks ties in order recipe > list > review", () => {
    assert.equal(
      Kupas.classifyVideo({
        recipe: { hasRecipe: true, steps: { source: "chapters", items: [] } },
        list: { hasList: true, titleCount: null },
        review: { hasReview: false }
      }).tab,
      "recipe"
    );

    assert.equal(
      Kupas.classifyVideo({
        recipe: { hasRecipe: false },
        list: { hasList: true, titleCount: null },
        review: { hasReview: true, highlights: [] }
      }).tab,
      "list"
    );

    assert.equal(
      Kupas.classifyVideo({
        recipe: { hasRecipe: true, steps: { source: "description", items: [{ text: "1" }] } },
        list: { hasList: false },
        review: { hasReview: true, highlights: [{ detail: { kind: "verdict" } }] }
      }).tab,
      "recipe"
    );

    assert.equal(
      Kupas.classifyVideo({
        recipe: { hasRecipe: true, steps: { source: "description", items: [{ text: "1" }] } },
        list: { hasList: true, titleCount: 5 },
        review: { hasReview: true, highlights: [{ detail: { kind: "verdict" } }] }
      }).tab,
      "recipe"
    );
  });
};
