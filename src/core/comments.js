(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  Kupas.parseComments = function parseComments(response) {
    try {
      if (!response || typeof response !== "object") {
        return { ok: false, reason: "parse_error", comments: [] };
      }

      const pinnedIds = new Set();
      const order = [];
      const seenOrder = new Set();

      const viewModels = Kupas._walk(
        response.onResponseReceivedEndpoints || response,
        "commentViewModel"
      );
      for (const vm of viewModels) {
        const id = vm?.commentId;
        if (typeof id !== "string" || !id) continue;
        if (vm.pinnedText) pinnedIds.add(id);
        if (!seenOrder.has(id)) {
          seenOrder.add(id);
          order.push(id);
        }
      }

      const mutations = response?.frameworkUpdates?.entityBatchUpdate?.mutations;
      const payloads = Array.isArray(mutations)
        ? mutations.map((m) => m?.payload?.commentEntityPayload).filter(Boolean)
        : Kupas._walk(response, "commentEntityPayload");

      const byId = new Map();
      const fallbackOrder = [];

      for (const p of payloads) {
        const id = p?.properties?.commentId;
        if (typeof id !== "string" || !id || byId.has(id)) continue;
        byId.set(id, {
          id,
          text: Kupas.textOf(p?.properties?.content),
          likes: Kupas.parseCount(p?.toolbar?.likeCountNotliked),
          replies: Kupas.parseCount(p?.toolbar?.replyCount),
          isCreator: Boolean(p?.author?.isCreator),
          isPinned: pinnedIds.has(id)
        });
        fallbackOrder.push(id);
      }

      const comments = [];
      const emitted = new Set();

      for (const id of order) {
        const item = byId.get(id);
        if (item && !emitted.has(id)) {
          emitted.add(id);
          comments.push(item);
        }
      }
      for (const id of fallbackOrder) {
        if (!emitted.has(id)) {
          emitted.add(id);
          comments.push(byId.get(id));
        }
      }

      if (comments.length === 0) {
        return { ok: false, reason: "no_comments", comments: [] };
      }

      return { ok: true, comments };
    } catch {
      return { ok: false, reason: "parse_error", comments: [] };
    }
  };
})();
