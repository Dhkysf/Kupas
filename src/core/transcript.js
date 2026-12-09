(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  function parseMs(raw) {
    if (raw == null || raw === "") return null;
    const ms = Number(raw);
    return Number.isFinite(ms) && ms >= 0 ? ms : null;
  }

  function cleanText(str) {
    return str.replace(/\r?\n/g, " ").trim();
  }

  Kupas.parseTimedText = function parseTimedText(json) {
    try {
      if (!json || !Array.isArray(json.events)) return [];
      const out = [];
      for (const ev of json.events) {
        if (!ev || !Array.isArray(ev.segs)) continue;
        const ms = parseMs(ev.tStartMs);
        if (ms === null) continue;
        const joined = ev.segs
          .map((s) => (s && typeof s.utf8 === "string" ? s.utf8 : ""))
          .join("");
        const text = cleanText(joined);
        if (text) out.push({ t: ms / 1000, text });
      }
      return out;
    } catch {
      return [];
    }
  };

  Kupas.parseTranscriptPanel = function parseTranscriptPanel(json) {
    try {
      const renderers = Kupas._walk(json, "transcriptSegmentRenderer");
      const out = [];
      for (const r of renderers) {
        if (!r || typeof r !== "object") continue;
        const ms = parseMs(r.startMs);
        if (ms === null) continue;
        const text = cleanText(Kupas.textOf(r.snippet));
        if (text) out.push({ t: ms / 1000, text });
      }
      return out;
    } catch {
      return [];
    }
  };

  Kupas.pickCaptionTrack = function pickCaptionTrack(tracks) {
    if (!Array.isArray(tracks)) return null;
    const valid = tracks.filter((tr) => tr && typeof tr === "object");
    if (valid.length === 0) return null;
    return valid.find((tr) => tr.kind !== "asr") || valid[0];
  };
})();
