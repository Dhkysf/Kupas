(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const MSS_RE = /^(\d+):([0-5]\d)$/;
  const HMMSS_RE = /^(\d+):([0-5]\d):([0-5]\d)$/;

  Kupas.parseTimestamp = function parseTimestamp(str) {
    if (typeof str !== "string") return null;
    const s = str.trim();
    let m = MSS_RE.exec(s);
    if (m) {
      const sec = Number(m[1]) * 60 + Number(m[2]);
      return Number.isSafeInteger(sec) ? sec : null;
    }
    m = HMMSS_RE.exec(s);
    if (m) {
      const sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      return Number.isSafeInteger(sec) ? sec : null;
    }
    return null;
  };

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
