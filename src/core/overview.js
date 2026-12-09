(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  Kupas.isSeekable = function isSeekable(t, lengthSeconds) {
    if (typeof t !== "number" || !Number.isFinite(t) || t < 0) return false;
    if (typeof lengthSeconds === "number" && Number.isFinite(lengthSeconds) && lengthSeconds >= 0) {
      return t <= lengthSeconds;
    }
    return true;
  };

  Kupas.buildOverview = function buildOverview(input) {
    try {
      const watch = input && typeof input === "object" ? input.watch : null;
      const commentsInput = input && typeof input === "object" ? input.comments : null;
      const transcriptInput = input && typeof input === "object" ? input.transcript : null;

      const rawChapters = Array.isArray(watch?.chapters) ? watch.chapters : [];
      const chapters = rawChapters
        .filter((ch) => ch && typeof ch.title === "string" && ch.title.trim())
        .map((ch) => ({
          text: ch.title.trim(),
          t: typeof ch.t === "number" && Number.isFinite(ch.t) ? ch.t : null,
          source: ch.source === "auto_chapter" ? "auto_chapter" : "chapter",
          detail: null
        }));

      const rawDesc = typeof watch?.description === "string" ? watch.description : "";
      const description = Kupas.cleanDescription(rawDesc);
      const timestampList = Kupas.parseTimestampList(rawDesc, watch?.lengthSeconds).map((item) => ({
        text: item.text,
        t: item.t,
        source: "description",
        detail: null
      }));

      const commentList = Array.isArray(commentsInput)
        ? commentsInput
        : Array.isArray(commentsInput?.comments)
          ? commentsInput.comments
          : [];
      const notes = [];
      for (const c of commentList) {
        if (!c || (!c.isPinned && !c.isCreator)) continue;
        const text = typeof c.text === "string" ? c.text.trim() : "";
        if (!text) continue;
        notes.push({
          text,
          t: null,
          source: c.isPinned ? "comment_pinned" : "comment_creator",
          detail: {
            likes: typeof c.likes === "number" && Number.isFinite(c.likes) ? c.likes : 0
          }
        });
      }

      const rawSegments = Array.isArray(transcriptInput)
        ? transcriptInput
        : transcriptInput && transcriptInput.ok && Array.isArray(transcriptInput.segments)
          ? transcriptInput.segments
          : null;
      const transcript = rawSegments
        ? rawSegments
            .filter((s) => s && typeof s.text === "string" && s.text.trim())
            .map((s) => ({
              text: s.text.trim(),
              t: typeof s.t === "number" && Number.isFinite(s.t) ? s.t : null,
              source: "transcript",
              detail: null
            }))
        : null;

      const warnings = [];
      if (rawDesc.trim().length > 0 && description.kept.length === 0) {
        warnings.push("description_only_links");
      }

      const nav = chapters.length > 0 ? chapters : timestampList;
      const navDuplicates =
        chapters.length > 0 &&
        timestampList.length === chapters.length &&
        chapters.every((ch, i) => ch.t === timestampList[i].t);

      return { chapters, timestampList, nav, navDuplicates, description, notes, transcript, warnings };
    } catch {
      return {
        chapters: [],
        timestampList: [],
        nav: [],
        navDuplicates: false,
        description: { kept: [], removed: [] },
        notes: [],
        transcript: null,
        warnings: []
      };
    }
  };

  function resolveLabel(labels, source) {
    if (labels && typeof labels === "object") {
      if (labels.sources && typeof labels.sources[source] === "string") return labels.sources[source];
      if (typeof labels[source] === "string") return labels[source];
    }
    return source;
  }

  function formatItemLine(text, t, source, labels) {
    const clean = String(text || "").replace(/\s*\r?\n\s*/g, " ").trim();
    const time = typeof t === "number" && Number.isFinite(t) ? Kupas.formatTime(t) : "";
    const label = resolveLabel(labels, source);
    return `${time ? `${time} ` : ""}${clean} [${label}]`;
  }

  Kupas.overviewToText = function overviewToText(overview, labels) {
    try {
      if (!overview || typeof overview !== "object") return "";
      const sections = [];

      const navItems = Array.isArray(overview.nav)
        ? overview.nav
        : Array.isArray(overview.chapters) && overview.chapters.length > 0
          ? overview.chapters
          : Array.isArray(overview.timestampList)
            ? overview.timestampList
            : [];
      if (navItems.length > 0) {
        sections.push(
          navItems.map((it) => formatItemLine(it.text, it.t, it.source, labels)).join("\n")
        );
      }

      const kept = Array.isArray(overview.description?.kept)
        ? overview.description.kept.filter((l) => l && l.text)
        : [];
      if (kept.length > 0) {
        sections.push(
          kept.map((l) => formatItemLine(l.text, l.t, "description", labels)).join("\n")
        );
      }

      const notes = Array.isArray(overview.notes) ? overview.notes : [];
      if (notes.length > 0) {
        sections.push(
          notes.map((it) => formatItemLine(it.text, it.t, it.source, labels)).join("\n")
        );
      }

      const transcript = Array.isArray(overview.transcript) ? overview.transcript : [];
      if (transcript.length > 0) {
        sections.push(
          transcript.map((it) => formatItemLine(it.text, it.t, it.source, labels)).join("\n")
        );
      }

      return sections.join("\n\n");
    } catch {
      return "";
    }
  };
})();
