(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  const MSS_RE = /^(\d+):([0-5]\d)$/;
  const HMMSS_RE = /^(\d+):([0-5]\d):([0-5]\d)$/;
  const FIND_TS_RE =
    /(?<![\p{L}\p{N}_:])(?:(\d{1,2}):([0-5]\d):([0-5]\d)|(\d{1,3}):([0-5]\d))(?![\p{L}\p{N}_:])/gu;
  const URL_SPAN_RE = /https?:\/\/\S+|www\.\S+/gi;
  const URL_LINE_RE = /https?:\/\/|www\./i;
  const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\[\s*email\s*\]/i;
  const SEPARATOR_RE = /^[\s=\-_~*·•—–]{3,}$/;
  const HASHTAGS_ONLY_RE = /^(?:\s*#[\p{L}\p{N}_-]+)+\s*$/u;
  const HANDLES_ONLY_RE = /^(?:\s*@[\p{L}\p{N}._-]+)+\s*$/u;
  const SPACED_LETTERS_RE = /(?:^|\s)(?:\p{L}\s+){2,}\p{L}(?:\s|$)/u;

  let cachedPromoRe = null;
  let cachedSocialRe = null;

  function getPromoRe() {
    if (!cachedPromoRe) {
      cachedPromoRe = Kupas.compileWordList(Kupas.LEXICON?.promoWords || []);
    }
    return cachedPromoRe;
  }

  function getSocialRe() {
    if (!cachedSocialRe) {
      cachedSocialRe = Kupas.compileWordList(Kupas.LEXICON?.socialWords || []);
    }
    return cachedSocialRe;
  }

  Kupas.formatTime = function formatTime(seconds) {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "";
    const total = Math.floor(seconds);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const ss = String(s).padStart(2, "0");
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${ss}`;
    }
    return `${m}:${ss}`;
  };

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

  Kupas.findTimestamps = function findTimestamps(line) {
    try {
      if (typeof line !== "string" || !line) return [];
      const urlSpans = [];
      for (const um of line.matchAll(URL_SPAN_RE)) {
        urlSpans.push([um.index, um.index + um[0].length]);
      }

      const out = [];
      for (const m of line.matchAll(FIND_TS_RE)) {
        const start = m.index;
        const end = start + m[0].length;
        if (urlSpans.some(([uStart, uEnd]) => start < uEnd && end > uStart)) continue;
        const t = Kupas.parseTimestamp(m[0]);
        if (t !== null) out.push({ t, raw: m[0], index: start });
      }
      return out;
    } catch {
      return [];
    }
  };

  function stripTimestampFromLine(line, hit) {
    let start = hit.index;
    let end = hit.index + hit.raw.length;
    if (start > 0 && end < line.length) {
      const prev = line[start - 1];
      const next = line[end];
      if ((prev === "(" && next === ")") || (prev === "[" && next === "]")) {
        start -= 1;
        end += 1;
      }
    }
    const before = line.slice(0, start).replace(/[\s\-–—:|]+$/u, "");
    const after = line.slice(end).replace(/^[\s\-–—:|]+/u, "");
    if (!before) return after.trim();
    if (!after) return before.trim();
    return `${before.trim()} ${after.trim()}`.trim();
  }

  Kupas.parseTimestampList = function parseTimestampList(text, lengthSeconds) {
    try {
      if (typeof text !== "string" || !text) return [];
      const hasLength =
        typeof lengthSeconds === "number" && Number.isFinite(lengthSeconds) && lengthSeconds >= 0;

      const lines = text.split(/\r?\n/);
      let best = [];
      let current = [];

      function flush() {
        if (current.length >= 3 && current.length > best.length) {
          best = current;
        }
        current = [];
      }

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
          flush();
          continue;
        }
        const hits = Kupas.findTimestamps(line);
        if (hits.length === 0) {
          flush();
          continue;
        }
        const hit = hits[0];
        if (hasLength && hit.t > lengthSeconds) {
          flush();
          continue;
        }
        const title = stripTimestampFromLine(line, hit);
        if (!title) {
          flush();
          continue;
        }
        if (current.length > 0 && hit.t <= current[current.length - 1].t) {
          flush();
        }
        current.push({ t: hit.t, text: title, source: "description" });
      }
      flush();
      return best;
    } catch {
      return [];
    }
  };

  function hasUrlMarker(lower) {
    if (URL_LINE_RE.test(lower)) return true;
    const markers = Kupas.LEXICON?.urlMarkers || [];
    return markers.some((m) => lower.includes(m));
  }

  function classifyNoiseLine(trimmed) {
    if (SEPARATOR_RE.test(trimmed)) return "separator";
    const lower = trimmed.toLowerCase();
    if (hasUrlMarker(lower)) return "url";
    if (EMAIL_RE.test(trimmed)) return "email";
    if (HASHTAGS_ONLY_RE.test(trimmed)) return "hashtag";
    if (trimmed !== "-" && !/[\p{L}\p{N}]/u.test(trimmed)) return "emoji";
    if (HANDLES_ONLY_RE.test(trimmed)) return "social";
    if (getPromoRe().test(trimmed)) return "promo";
    if (getSocialRe().test(trimmed)) return "social";
    return null;
  }

  function isHeaderLine(trimmed) {
    if (trimmed.endsWith(":")) return true;
    if (SPACED_LETTERS_RE.test(trimmed)) return true;
    const letters = trimmed.match(/\p{L}/gu);
    if (
      letters &&
      letters.length >= 2 &&
      trimmed.length <= 80 &&
      trimmed === trimmed.toUpperCase() &&
      trimmed !== trimmed.toLowerCase()
    ) {
      return true;
    }
    return false;
  }

  Kupas.cleanDescription = function cleanDescription(text) {
    try {
      if (typeof text !== "string" || !text) return { kept: [], removed: [] };

      const rawLines = text.split(/\r?\n/);
      const entries = rawLines.map((raw) => {
        const trimmed = raw.trim();
        if (!trimmed) return { text: "", blank: true, why: null, header: false };
        const why = classifyNoiseLine(trimmed);
        return {
          text: trimmed,
          blank: false,
          why,
          header: !why && isHeaderLine(trimmed)
        };
      });

      // Bottom-up pass so nested orphan headers (e.g. a section title above another orphan header) collapse cleanly.
      for (let i = entries.length - 1; i >= 0; i -= 1) {
        if (!entries[i].header || entries[i].why) continue;
        let j = i + 1;
        while (j < entries.length && entries[j].blank) j += 1;

        let removedInBlock = 0;
        let keptContentInBlock = false;
        while (j < entries.length) {
          const cur = entries[j];
          if (cur.blank || cur.why === "separator") break;
          if (!cur.why) {
            keptContentInBlock = true;
            break;
          }
          removedInBlock += 1;
          j += 1;
        }
        if (removedInBlock > 0 && !keptContentInBlock) {
          entries[i].why = "orphan_header";
        }
      }

      const removed = [];
      const keptRaw = [];
      for (const entry of entries) {
        if (entry.why) {
          removed.push({ text: entry.text, why: entry.why });
          continue;
        }
        if (entry.blank) {
          if (keptRaw.length > 0 && keptRaw[keptRaw.length - 1].text !== "") {
            keptRaw.push({ text: "", t: null });
          }
          continue;
        }
        const hits = Kupas.findTimestamps(entry.text);
        keptRaw.push({ text: entry.text, t: hits.length > 0 ? hits[0].t : null });
      }

      while (keptRaw.length > 0 && keptRaw[keptRaw.length - 1].text === "") {
        keptRaw.pop();
      }

      return { kept: keptRaw, removed };
    } catch {
      return { kept: [], removed: [] };
    }
  };
})();
