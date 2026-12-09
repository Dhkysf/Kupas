(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  Kupas.classifyVideo = function classifyVideo(input) {
    try {
      const opts = input && typeof input === "object" ? input : {};
      const rec = opts.recipe;
      const lst = opts.list;
      const rev = opts.review;

      const hasWrittenSteps =
        rec?.steps?.source === "description" &&
        Array.isArray(rec.steps.items) &&
        rec.steps.items.length > 0;
      const recipe = rec?.hasRecipe ? 2 + (hasWrittenSteps ? 1 : 0) : 0;

      const hasTitleCount =
        typeof lst?.titleCount === "number" && Number.isFinite(lst.titleCount);
      const list = lst?.hasList ? 2 + (hasTitleCount ? 1 : 0) : 0;

      const hasVerdict =
        Array.isArray(rev?.highlights) &&
        rev.highlights.some((h) => h?.detail?.kind === "verdict");
      const review = rev?.hasReview ? 2 + (hasVerdict ? 1 : 0) : 0;

      let tab = "overview";
      if (recipe > 0 || list > 0 || review > 0) {
        if (recipe >= list && recipe >= review) tab = "recipe";
        else if (list >= review) tab = "list";
        else tab = "review";
      }

      return { tab, scores: { recipe, list, review } };
    } catch {
      return { tab: "overview", scores: { recipe: 0, list: 0, review: 0 } };
    }
  };
})();
