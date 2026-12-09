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

  const DEFAULT_SECTIONS = {
    chapters: "Chapters",
    timestamps: "Timestamps from description",
    description: "Description",
    notes: "Creator notes",
    transcript: "Transcript"
  };

  function resolveLabel(labels, source) {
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
        const headingKey = navItems[0].source === "description" ? "timestamps" : "chapters";
        const heading = resolveSection(labels, headingKey);
        const sources = new Set(navItems.map((it) => it.source));
        if (sources.size === 1) {
          const label = resolveLabel(labels, navItems[0].source);
          sections.push(
            [`${heading} [${label}]`, ...navItems.map((it) => formatItemText(it.text, it.t))].join("\n")
          );
        } else {
          sections.push(
            [
              heading,
              ...navItems.map(
                (it) => `${formatItemText(it.text, it.t)} [${resolveLabel(labels, it.source)}]`
              )
            ].join("\n")
          );
        }
      }

      const kept = Array.isArray(overview.description?.kept) ? overview.description.kept : [];
      if (kept.length > 0) {
        const descLines = [];
        for (const l of kept) {
          if (!l) continue;
          const clean = String(l.text || "").replace(/\s*\r?\n\s*/g, " ").trim();
          const out = clean === "" || clean === "-" ? "" : clean;
          if (out === "" && (descLines.length === 0 || descLines[descLines.length - 1] === "")) {
            continue;
          }
          descLines.push(out);
        }
        while (descLines.length > 0 && descLines[descLines.length - 1] === "") {
          descLines.pop();
        }
        if (descLines.length > 0) {
          const heading = `${resolveSection(labels, "description")} [${resolveLabel(labels, "description")}]`;
          sections.push([heading, ...descLines].join("\n"));
        }
      }

      const notes = Array.isArray(overview.notes) ? overview.notes : [];
      if (notes.length > 0) {
        const heading = resolveSection(labels, "notes");
        sections.push(
          [
            heading,
            ...notes.map((it) => {
              const label = resolveLabel(labels, it.source);
              const likes = formatLikes(it.detail && it.detail.likes);
              return `${formatItemText(it.text, it.t)} [${label}${likes ? ` \u00B7 ${likes}` : ""}]`;
            })
          ].join("\n")
        );
      }

      const transcript = Array.isArray(overview.transcript) ? overview.transcript : [];
      if (transcript.length > 0) {
        const heading = `${resolveSection(labels, "transcript")} [${resolveLabel(labels, "transcript")}]`;
        sections.push([heading, ...transcript.map((it) => formatItemText(it.text, it.t))].join("\n"));
      }

      return sections.join("\n\n");
    } catch {
      return "";
    }
  };
})();
