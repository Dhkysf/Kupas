(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  const LEADING_BULLET_RE = /^[-•*]\s*/;
  const NUMBERED_STEP_RE = /^(\d{1,2})\s*[.)]\s+\S/;
  const STARTS_QTY_RE =
    /^(?:(?:\d+(?:[.,/]\d+)?|\d*\s*[¼½¾⅓⅔⅛⅜⅝⅞])(?:\s*[-–]\s*(?:\d+(?:[.,/]\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞]))?)(?=\s+\S)/u;

  let cachedUnitsRe = null;
  let cachedVerbsRe = null;
  let cachedIngHeadersRe = null;
  let cachedStepHeadersRe = null;

  function getUnitsRe() {
    if (!cachedUnitsRe) cachedUnitsRe = Kupas.compileWordList(Kupas.LEXICON?.units || []);
    return cachedUnitsRe;
  }

  function getVerbsRe() {
    if (!cachedVerbsRe) cachedVerbsRe = Kupas.compileWordList(Kupas.LEXICON?.cookingVerbs || []);
    return cachedVerbsRe;
  }

  function getIngHeadersRe() {
    if (!cachedIngHeadersRe) {
      cachedIngHeadersRe = Kupas.compileWordList(Kupas.LEXICON?.ingredientHeaders || []);
    }
    return cachedIngHeadersRe;
  }

  function getStepHeadersRe() {
    if (!cachedStepHeadersRe) {
      cachedStepHeadersRe = Kupas.compileWordList(Kupas.LEXICON?.recipeStepHeaders || []);
    }
    return cachedStepHeadersRe;
  }

  function lineText(entry) {
    if (typeof entry === "string") return entry.trim();
    if (entry && typeof entry.text === "string") return entry.text.trim();
    return "";
  }

  function stripBullet(line) {
    if (line === "-") return "-";
    return line.replace(LEADING_BULLET_RE, "").trim();
  }

  function isStepHeader(line) {
    return (
      Boolean(line) &&
      !NUMBERED_STEP_RE.test(line) &&
      line.length <= 80 &&
      getStepHeadersRe().test(line)
    );
  }

  function isGroupHeader(line) {
    if (!line || line === "-" || line.length > 80) return false;
    if (NUMBERED_STEP_RE.test(line)) return false;
    if (Kupas.findTimestamps(line).length > 0) return false;
    const words = line.split(/\s+/).filter(Boolean);
    if (words.length > 10) return false;

    const clean = stripBullet(line);
    if (STARTS_QTY_RE.test(clean)) return false;
    if (!line.endsWith(":") && getUnitsRe().test(line)) return false;

    if (line.endsWith(":")) return true;
    const colonIdx = line.indexOf(":");
    if (colonIdx > 0) {
      const prefix = line.slice(0, colonIdx).trim();
      const prefixWords = prefix.split(/\s+/).filter(Boolean);
      if (prefixWords.length >= 1 && prefixWords.length <= 4 && !STARTS_QTY_RE.test(prefix)) {
        return true;
      }
    }

    const letters = line.match(/\p{L}/gu);
    return Boolean(
      letters &&
        letters.length >= 2 &&
        line.length <= 60 &&
        line === line.toUpperCase() &&
        line !== line.toLowerCase()
    );
  }

  function isIngredientCandidate(line) {
    if (!line || line === "-") return false;
    if (Kupas.findTimestamps(line).length > 0) return false;
    if (NUMBERED_STEP_RE.test(line)) return false;
    if (isStepHeader(line) || isGroupHeader(line)) return false;

    const display = stripBullet(line);
    if (!display || NUMBERED_STEP_RE.test(display)) return false;
    const words = display.split(/\s+/).filter(Boolean);
    if (words.length < 1 || words.length > 10) return false;

    return STARTS_QTY_RE.test(display) || getUnitsRe().test(display);
  }

  function nextNonBlankText(lines, startIdx) {
    for (let i = startIdx; i < lines.length; i += 1) {
      const text = lineText(lines[i]);
      if (text) return text;
    }
    return "";
  }

  function extractIngredientsFromLines(keptLines, source) {
    const groups = [];
    let pendingHeader = null;
    let currentGroup = null;
    let inSteps = false;

    function flush() {
      if (currentGroup && (currentGroup.accepted || currentGroup.items.length >= 3)) {
        groups.push({ title: currentGroup.title, items: currentGroup.items });
      }
      currentGroup = null;
    }

    for (let i = 0; i < keptLines.length; i += 1) {
      const text = lineText(keptLines[i]);
      if (!text) {
        const next = nextNonBlankText(keptLines, i + 1);
        if (currentGroup && !inSteps && isIngredientCandidate(next)) continue;
        flush();
        if (!(pendingHeader && pendingHeader.isIngredientHeader && isIngredientCandidate(next))) {
          pendingHeader = null;
        }
        continue;
      }

      if (text === "-") {
        flush();
        pendingHeader = null;
        continue;
      }

      if (isStepHeader(text)) {
        flush();
        pendingHeader = null;
        inSteps = true;
        continue;
      }

      if (isGroupHeader(text)) {
        const isIngHdr = getIngHeadersRe().test(text);
        if (inSteps && !isIngHdr) continue;
        inSteps = false;
        flush();
        pendingHeader = { text, isIngredientHeader: isIngHdr };
        continue;
      }

      if (!inSteps && isIngredientCandidate(text)) {
        if (!currentGroup) {
          currentGroup = {
            title: pendingHeader ? pendingHeader.text : null,
            items: [],
            accepted: Boolean(pendingHeader && pendingHeader.isIngredientHeader)
          };
          pendingHeader = null;
        }
        const hits = Kupas.findTimestamps(text);
        currentGroup.items.push({
          text: stripBullet(text),
          t: hits.length > 0 ? hits[0].t : null,
          source,
          detail: { group: currentGroup.title, raw: text }
        });
        continue;
      }

      flush();
      pendingHeader = null;
    }
    flush();
    return groups;
  }

  function makeStepItem(text, source) {
    const hits = Kupas.findTimestamps(text);
    return {
      text: stripBullet(text),
      t: hits.length > 0 ? hits[0].t : null,
      source,
      detail: { raw: text }
    };
  }

  function extractWrittenSteps(keptLines, source) {
    const afterHeader = [];
    let collecting = false;
    for (let i = 0; i < keptLines.length; i += 1) {
      const text = lineText(keptLines[i]);
      if (!collecting) {
        if (isStepHeader(text)) collecting = true;
        continue;
      }
      if (!text) {
        const next = nextNonBlankText(keptLines, i + 1);
        if (!next || next === "-" || isGroupHeader(next) || isStepHeader(next)) break;
        continue;
      }
      if (text === "-" || isGroupHeader(text) || isStepHeader(text)) break;
      afterHeader.push(makeStepItem(text, source));
    }
    if (afterHeader.length > 0) return afterHeader;

    let run = [];
    let expectedNum = 1;
    for (let i = 0; i < keptLines.length; i += 1) {
      const text = lineText(keptLines[i]);
      if (!text) continue;
      const m = NUMBERED_STEP_RE.exec(text);
      if (m && Number(m[1]) === expectedNum) {
        run.push(makeStepItem(text, source));
        expectedNum += 1;
      } else {
        if (run.length >= 3) {
          const avg = run.reduce((sum, it) => sum + it.text.length, 0) / run.length;
          if (avg > 30) return run;
        }
        run = m && Number(m[1]) === 1 ? [makeStepItem(text, source)] : [];
        expectedNum = run.length > 0 ? 2 : 1;
      }
    }
    if (run.length >= 3) {
      const avg = run.reduce((sum, it) => sum + it.text.length, 0) / run.length;
      if (avg > 30) return run;
    }
    return [];
  }

  Kupas.extractRecipe = function extractRecipe(input) {
    try {
      const opts = input && typeof input === "object" ? input : {};
      const overview =
        opts.overview && opts.overview.description && Array.isArray(opts.overview.description.kept)
          ? opts.overview
          : Kupas.buildOverview({
              watch: opts.watch || null,
              comments: opts.comments || null,
              transcript: opts.transcript || null
            });

      const kept = Array.isArray(overview.description?.kept) ? overview.description.kept : [];
      let groups = extractIngredientsFromLines(kept, "description");
      let ingSource = groups.length > 0 ? "description" : null;

      if (groups.length === 0 && Array.isArray(overview.notes)) {
        for (const note of overview.notes) {
          if (!note || typeof note.text !== "string") continue;
          const cleaned = Kupas.cleanDescription(note.text);
          const noteGroups = extractIngredientsFromLines(cleaned.kept, note.source);
          if (noteGroups.length > 0) {
            groups = noteGroups;
            ingSource = note.source;
            break;
          }
        }
      }

      const totalIngredients = groups.reduce((sum, g) => sum + g.items.length, 0);
      const writtenSteps = extractWrittenSteps(kept, "description");
      const hasRecipe = totalIngredients >= 3 || writtenSteps.length > 0;

      const warnings = [];
      let needsTranscript = false;
      let steps = { items: [], source: null };

      if (writtenSteps.length > 0) {
        steps = { items: writtenSteps, source: "description" };
      } else if (totalIngredients > 0 && Array.isArray(overview.chapters) && overview.chapters.length > 0) {
        steps = {
          items: overview.chapters.map((ch) => ({
            text: ch.text,
            t: ch.t,
            source: ch.source,
            detail: ch.detail || null
          })),
          source: overview.chapters[0].source
        };
        warnings.push("steps_not_written");
      } else if (Array.isArray(overview.transcript)) {
        const hits = overview.transcript
          .filter((s) => s && typeof s.text === "string" && (getUnitsRe().test(s.text) || getVerbsRe().test(s.text)))
          .sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity))
          .slice(0, 20)
          .map((s) => ({
            text: s.text,
            t: s.t,
            source: "transcript",
            detail: null
          }));
        if (hits.length > 0) {
          steps = { items: hits, source: "transcript" };
          warnings.push("steps_from_transcript");
        } else if (totalIngredients > 0) {
          warnings.push("steps_not_written");
        }
      } else {
        needsTranscript = true;
        if (totalIngredients > 0) {
          warnings.push("steps_not_written");
        }
      }

      return {
        ok: true,
        ingredients: { groups, source: ingSource },
        steps,
        warnings,
        hasRecipe,
        needsTranscript
      };
    } catch {
      return {
        ok: false,
        ingredients: { groups: [], source: null },
        steps: { items: [], source: null },
        warnings: [],
        hasRecipe: false,
        needsTranscript: false
      };
    }
  };

  const DEFAULT_SECTIONS = {
    ingredients: "Ingredients",
    steps: "Steps"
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

  function formatItemText(text, t) {
    const clean = String(text || "").replace(/\s*\r?\n\s*/g, " ").trim();
    const time = typeof t === "number" && Number.isFinite(t) ? Kupas.formatTime(t) : "";
    return `${time ? `${time} ` : ""}${clean}`;
  }

  Kupas.recipeToText = function recipeToText(recipe, labels) {
    try {
      if (!recipe || typeof recipe !== "object") return "";
      const sections = [];

      const groups = Array.isArray(recipe.ingredients?.groups) ? recipe.ingredients.groups : [];
      if (groups.length > 0) {
        const ingHeading = resolveSection(labels, "ingredients");
        const ingSrc = resolveLabel(labels, recipe.ingredients?.source);
        const lines = [`${ingHeading}${ingSrc ? ` [${ingSrc}]` : ""}`];
        for (let i = 0; i < groups.length; i += 1) {
          const g = groups[i];
          if (!g || !Array.isArray(g.items) || g.items.length === 0) continue;
          if (i > 0) lines.push("");
          if (g.title) lines.push(g.title);
          for (const it of g.items) {
            lines.push(formatItemText(it.text, it.t));
          }
        }
        sections.push(lines.join("\n"));
      }

      const stepItems = Array.isArray(recipe.steps?.items) ? recipe.steps.items : [];
      if (stepItems.length > 0) {
        const stepsHeading = resolveSection(labels, "steps");
        const stepsSrc = resolveLabel(labels, recipe.steps?.source);
        const lines = [`${stepsHeading}${stepsSrc ? ` [${stepsSrc}]` : ""}`];
        for (const it of stepItems) {
          lines.push(formatItemText(it.text, it.t));
        }
        sections.push(lines.join("\n"));
      }

      return sections.join("\n\n");
    } catch {
      return "";
    }
  };
})();
