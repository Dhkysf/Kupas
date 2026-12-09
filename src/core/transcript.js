(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  Kupas.normalizeTranscript = function normalizeTranscript(rows) {
    try {
      if (!Array.isArray(rows)) return [];
      const parsed = [];
      for (const row of rows) {
        if (!row || typeof row !== "object") continue;
        const t = Kupas.parseTimestamp(row.time);
        if (t === null) continue;
        const text = typeof row.text === "string" ? row.text.replace(/\s+/g, " ").trim() : "";
        if (!text) continue;
        parsed.push({ t, text });
      }
      parsed.sort((a, b) => a.t - b.t);
      const out = [];
      for (const item of parsed) {
        const prev = out[out.length - 1];
        if (prev && prev.t === item.t && prev.text === item.text) continue;
        out.push(item);
      }
      return out;
    } catch {
      return [];
    }
  };
})();
