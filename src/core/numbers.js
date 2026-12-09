(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  const SUFFIX_RE = /^(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta|m|b|miliar|milyar)$/i;
  const MULTIPLIERS = {
    rb: 1e3,
    ribu: 1e3,
    k: 1e3,
    jt: 1e6,
    juta: 1e6,
    m: 1e6,
    b: 1e9,
    miliar: 1e9,
    milyar: 1e9
  };

  Kupas.parseCount = function parseCount(str) {
    if (str == null) return 0;
    if (typeof str === "number") {
      return Number.isFinite(str) && str >= 0 ? Math.round(str) : null;
    }
    if (typeof str !== "string") return null;

    const s = str.replace(/[\u00a0\u202f]/g, " ").trim();
    if (!s) return 0;

    if (/^\d+$/.test(s)) return parseInt(s, 10);
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return parseInt(s.replace(/[.,]/g, ""), 10);

    const m = s.match(SUFFIX_RE);
    if (!m) return null;
    const n = Number(m[1].replace(",", "."));
    if (!Number.isFinite(n)) return null;
    return Math.round(n * MULTIPLIERS[m[2].toLowerCase()]);
  };
})();
