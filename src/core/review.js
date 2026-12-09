(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  const KIND_ORDER = { verdict: 0, cons: 1, pros: 2 };
  const MAX_TRANSCRIPT_HITS = 15;

  let cachedVerdictRe = null;
  let cachedConsRe = null;
  let cachedProsRe = null;

  function getVerdictRe() {
    if (!cachedVerdictRe) {
      cachedVerdictRe = Kupas.compileWordList(Kupas.LEXICON?.reviewVerdict || [], { indonesianNya: true });
    }
    return cachedVerdictRe;
  }

  function getConsRe() {
    if (!cachedConsRe) {
      cachedConsRe = Kupas.compileWordList(Kupas.LEXICON?.reviewCons || [], { indonesianNya: true });
    }
    return cachedConsRe;
  }

  function getProsRe() {
    if (!cachedProsRe) {
      cachedProsRe = Kupas.compileWordList(Kupas.LEXICON?.reviewPros || [], { indonesianNya: true });
    }
    return cachedProsRe;
  }

  function classifyKind(text) {
    if (typeof text !== "string" || !text) return null;
    if (getVerdictRe().test(text)) return "verdict";
    if (getConsRe().test(text)) return "cons";
    if (getProsRe().test(text)) return "pros";
    return null;
  }

  function resolveTranscriptSegments(overview, rawTranscript) {
    if (Array.isArray(overview?.transcript)) return overview.transcript;
    const raw = Array.isArray(rawTranscript)
      ? rawTranscript
      : rawTranscript && rawTranscript.ok && Array.isArray(rawTranscript.segments)
        ? rawTranscript.segments
        : null;
    if (!raw) return null;
    return raw
      .filter((s) => s && typeof s.text === "string" && s.text.trim())
      .map((s) => ({
        text: s.text.trim(),
        t: typeof s.t === "number" && Number.isFinite(s.t) ? s.t : null
      }));
  }

  function buildTranscriptHits(segs, lengthSeconds) {
    if (!Array.isArray(segs) || segs.length === 0) return [];
    const clusters = [];
    for (let i = 0; i < segs.length; i += 1) {
      const kind = classifyKind(segs[i].text);
      if (!kind) continue;
      const prev = clusters[clusters.length - 1];
      if (prev && i <= prev.lastIdx + 2) {
        prev.lastIdx = i;
        if (KIND_ORDER[kind] < KIND_ORDER[prev.kind]) {
          prev.kind = kind;
        }
      } else {
        clusters.push({ firstIdx: i, lastIdx: i, kind });
      }
    }

    let hits = clusters.map((c) => ({
      text: segs
        .slice(c.firstIdx, c.lastIdx + 1)
        .map((s) => s.text)
        .join(" "),
      t: Kupas.isSeekable(segs[c.firstIdx].t, lengthSeconds) ? segs[c.firstIdx].t : null,
      source: "transcript",
      detail: {
        kind: c.kind,
        context: {
          before: c.firstIdx > 0 ? segs[c.firstIdx - 1].text : null,
          after: c.lastIdx < segs.length - 1 ? segs[c.lastIdx + 1].text : null
        }
      }
    }));

    if (hits.length > MAX_TRANSCRIPT_HITS) {
      hits.sort((a, b) => {
        const kd = KIND_ORDER[a.detail.kind] - KIND_ORDER[b.detail.kind];
        return kd !== 0 ? kd : (a.t ?? Infinity) - (b.t ?? Infinity);
      });
      hits = hits.slice(0, MAX_TRANSCRIPT_HITS);
      hits.sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity));
    }

    return hits;
  }

  Kupas.extractReview = function extractReview(input) {
    try {
      const opts = input && typeof input === "object" ? input : {};
      const watch = opts.watch || null;
      const commentsInput = opts.comments || null;
      const overview =
        opts.overview && Array.isArray(opts.overview.chapters)
          ? opts.overview
          : Kupas.buildOverview({
              watch,
              comments: commentsInput,
              transcript: opts.transcript || null
            });

      const len = watch?.lengthSeconds ?? null;
      const chapters = overview.chapters.map((ch) => ({
        text: ch.text,
        t: Kupas.isSeekable(ch.t, len) ? ch.t : null,
        source: ch.source,
        detail: ch.detail || null
      }));

      const highlights = [];
      for (const ch of chapters) {
        if (ch.t === 0 && chapters.length > 1) continue;
        const kind = classifyKind(ch.text);
        if (!kind) continue;
        highlights.push({
          text: ch.text,
          t: ch.t,
          source: ch.source,
          detail: { kind }
        });
      }
      highlights.sort((a, b) => {
        const kd = KIND_ORDER[a.detail.kind] - KIND_ORDER[b.detail.kind];
        return kd !== 0 ? kd : (a.t ?? Infinity) - (b.t ?? Infinity);
      });

      const notes = Array.isArray(overview.notes)
        ? overview.notes.map((n) => ({
            text: n.text,
            t: n.t,
            source: n.source,
            detail: { likes: n.detail?.likes ?? 0 }
          }))
        : [];

      const segs = resolveTranscriptSegments(overview, opts.transcript || null);
      const needsTranscript = segs === null;
      const transcriptHits = segs ? buildTranscriptHits(segs, len) : [];
      const hasReview = highlights.length >= 1 || transcriptHits.length >= 3;
      const warnings = highlights.length === 0 ? ["no_written_review"] : [];

      return {
        ok: true,
        hasReview,
        highlights,
        chapters,
        notes,
        transcriptHits,
        needsTranscript,
        warnings
      };
    } catch {
      return {
        ok: false,
        hasReview: false,
        highlights: [],
        chapters: [],
        notes: [],
        transcriptHits: [],
        needsTranscript: false,
        warnings: []
      };
    }
  };

  const DEFAULT_SECTIONS = {
    highlights: "Jump to",
    transcriptHits: "From the transcript",
    notes: "Creator notes"
  };

  function resolveLabel(labels, source) {
    if (!source) return "";
    if (labels && typeof labels === "object") {
      if (labels.sources && typeof labels.sources[source] === "string") return labels.sources[source];
      if (typeof labels[source] === "string") return labels[source];
    }
    return source;
  }

  function resolveSection(labels, key) {
    if (labels && typeof labels === "object" && labels.sections && typeof labels.sections[key] === "string") {
      return labels.sections[key];
    }
    return DEFAULT_SECTIONS[key] || key;
  }

  function resolveKind(labels, kind) {
    if (!kind) return "";
    if (labels && typeof labels === "object" && labels.kinds && typeof labels.kinds[kind] === "string") {
      return labels.kinds[kind];
    }
    return kind;
  }

  function formatLikes(n) {
    if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return "";
    if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
    return String(n);
  }

  function formatItemText(text, t) {
    const clean = String(text || "").replace(/\s*\r?\n\s*/g, " ").trim();
    const time = typeof t === "number" && Number.isFinite(t) ? Kupas.formatTime(t) : "";
    return `${time ? `${time} ` : ""}${clean}`;
  }

  Kupas.reviewToText = function reviewToText(review, labels) {
    try {
      if (!review || typeof review !== "object") return "";
      const sections = [];

      const highlights = Array.isArray(review.highlights) ? review.highlights : [];
      if (highlights.length > 0) {
        const heading = resolveSection(labels, "highlights");
        const src = resolveLabel(labels, highlights[0].source);
        const chip = src ? ` [${src}]` : "";
        sections.push(
          [
            `${heading}${chip}`,
            ...highlights.map((it) => {
              const kind = resolveKind(labels, it.detail?.kind);
              return `${formatItemText(it.text, it.t)}${kind ? ` (${kind})` : ""}`;
            })
          ].join("\n")
        );
      }

      const hits = Array.isArray(review.transcriptHits) ? review.transcriptHits : [];
      if (hits.length > 0) {
        const heading = resolveSection(labels, "transcriptHits");
        const src = resolveLabel(labels, "transcript");
        const chip = src ? ` [${src}]` : "";
        sections.push(
          [
            `${heading}${chip}`,
            ...hits.map((it) => {
              const kind = resolveKind(labels, it.detail?.kind);
              return `${formatItemText(it.text, it.t)}${kind ? ` (${kind})` : ""}`;
            })
          ].join("\n")
        );
      }

      const notes = Array.isArray(review.notes) ? review.notes : [];
      if (notes.length > 0) {
        const heading = resolveSection(labels, "notes");
        sections.push(
          [
            heading,
            ...notes.map((it) => {
              const src = resolveLabel(labels, it.source);
              const likes = formatLikes(it.detail?.likes);
              return `${formatItemText(it.text, it.t)} [${src}${likes ? ` \u00B7 ${likes}` : ""}]`;
            })
          ].join("\n")
        );
      }

      return sections.join("\n\n");
    } catch {
      return "";
    }
  };
})();
