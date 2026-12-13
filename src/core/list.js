(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  const TITLE_START_RE = /^(?:top\s+)?(\d{1,3})(?![.,]\d)\b/i;
  const TITLE_TOP_RE = /\btop\s+(\d{1,3})(?![.,]\d)\b/i;
  const RANK_ONLY_RE = /^(?:(?:number|nomor|no\.?|top)\s*#?\s*|#\s*)(\d{1,3})\s*$/i;
  const RANK_DOT_RE = /^(\d{1,3})\s*[.)]\s+(.+)$/;
  const RANK_HASH_RE = /^#\s*(\d{1,3})(?=[\s:.\-–—)])\s*[:.\-–—)]*\s*(.+)$/;
  const RANK_WORD_RE = /^(?:number|nomor|no\.?)\s*#?\s*(\d{1,3})(?=[\s:.\-–—)])\s*[:.\-–—)]*\s*(.+)$/i;
  const LEADING_DECOR_RE = /^[^\p{L}\p{N}#]+/u;
  const LEADING_TS_SEP_RE = /^(?:\d{1,2}:[0-5]\d:[0-5]\d|\d{1,3}:[0-5]\d)\s*[-–—:|]*\s*/;

  let cachedNonRankedRe = null;
  let cachedListTitleRe = null;

  function getNonRankedRe() {
    if (!cachedNonRankedRe) {
      cachedNonRankedRe = Kupas.compileWordList(Kupas.LEXICON?.nonRankedChapters || []);
    }
    return cachedNonRankedRe;
  }

  function getListTitleRe() {
    if (!cachedListTitleRe) {
      cachedListTitleRe = Kupas.compileWordList(Kupas.LEXICON?.listTitleWords || []);
    }
    return cachedListTitleRe;
  }

  function extractTitleCount(title) {
    if (typeof title !== "string" || !title.trim()) return null;
    const t = title.trim();
    const m = TITLE_START_RE.exec(t) || TITLE_TOP_RE.exec(t);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isSafeInteger(n) && n >= 3 ? n : null;
  }

  function parseRankOnly(line) {
    if (typeof line !== "string") return null;
    const m = RANK_ONLY_RE.exec(line.trim());
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isSafeInteger(n) && n >= 1 ? n : null;
  }

  function parseRankPrefix(line) {
    if (typeof line !== "string") return null;
    const s = line.trim();
    const m = RANK_DOT_RE.exec(s) || RANK_HASH_RE.exec(s) || RANK_WORD_RE.exec(s);
    if (!m) return null;
    const rank = Number(m[1]);
    if (!Number.isSafeInteger(rank) || rank < 1) return null;
    return { rank, rest: m[2].trim() };
  }

  function parseNoteLineRank(line) {
    if (typeof line !== "string") return null;
    const stripped = line.trim().replace(LEADING_DECOR_RE, "").trim();
    if (!stripped) return null;
    const pref = parseRankPrefix(stripped);
    if (pref) return pref.rank;
    return parseRankOnly(stripped);
  }

  function firstSeekableHit(text, lengthSeconds) {
    const hits = Kupas.findTimestamps(text);
    for (const hit of hits) {
      if (Kupas.isSeekable(hit.t, lengthSeconds)) return hit;
    }
    return null;
  }

  function getLikes(c) {
    if (!c || typeof c !== "object") return 0;
    if (typeof c.likes === "number" && Number.isFinite(c.likes)) return c.likes;
    return Kupas.parseCount(c.likes) || 0;
  }

  function commentSource(c) {
    if (c.isPinned) return "comment_pinned";
    if (c.isCreator) return "comment_creator";
    return "comment_viewer";
  }

  function parseCommentList(c, lengthSeconds, minItems) {
    if (!c || typeof c.text !== "string" || !c.text.trim()) return null;
    const source = commentSource(c);
    const likes = getLikes(c);
    const lines = c.text.split(/\r?\n/);
    const items = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const pref = parseRankPrefix(line);
      const tsHit = firstSeekableHit(line, lengthSeconds);
      if (!pref && !tsHit) continue;
      items.push({
        text: line,
        t: tsHit ? tsHit.t : null,
        source,
        detail: {
          rank: pref ? pref.rank : null,
          likes
        }
      });
    }
    return items.length >= minItems ? items : null;
  }

  function extractNoteItems(c, lengthSeconds) {
    if (!c || typeof c.text !== "string" || !c.text.trim()) return [];
    const source = commentSource(c);
    const likes = getLikes(c);
    const out = [];
    for (const raw of c.text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const rank = parseNoteLineRank(line);
      if (rank === null) continue;
      const tsHit = firstSeekableHit(line, lengthSeconds);
      out.push({
        text: line,
        t: tsHit ? tsHit.t : null,
        source,
        detail: { rank, likes }
      });
    }
    return out;
  }

  function normalizeForCompare(text) {
    if (typeof text !== "string") return "";
    let s = text.trim().replace(LEADING_DECOR_RE, "").trim();
    const pref = parseRankPrefix(s);
    if (pref) s = pref.rest;
    s = s.replace(LEADING_TS_SEP_RE, "").trim();
    return s.toLowerCase().replace(/\s+/g, " ");
  }

  function findDisagreements(primary, notes, candidates) {
    const groups = [];
    if (primary && Array.isArray(primary.items)) groups.push(primary.items);
    if (Array.isArray(notes) && notes.length > 0) groups.push(notes);
    for (const cand of candidates) {
      if (cand && Array.isArray(cand.items)) groups.push(cand.items);
    }

    const byRank = new Map();
    for (let gIdx = 0; gIdx < groups.length; gIdx += 1) {
      for (const item of groups[gIdx]) {
        const rank = item && item.detail ? item.detail.rank : null;
        if (rank === null || typeof item.text !== "string") continue;
        const norm = normalizeForCompare(item.text);
        if (!norm) continue;
        if (!byRank.has(rank)) byRank.set(rank, []);
        byRank.get(rank).push({ group: gIdx, norm });
      }
    }

    const conflicting = [];
    for (const [rank, entries] of byRank.entries()) {
      let conflict = false;
      for (let i = 0; i < entries.length && !conflict; i += 1) {
        for (let j = i + 1; j < entries.length; j += 1) {
          if (entries[i].group === entries[j].group) continue;
          const a = entries[i].norm;
          const b = entries[j].norm;
          if (!a.includes(b) && !b.includes(a)) {
            conflict = true;
            break;
          }
        }
      }
      if (conflict) conflicting.push(rank);
    }
    conflicting.sort((a, b) => a - b);
    return conflicting;
  }

  Kupas.extractList = function extractList(input) {
    try {
      const opts = input && typeof input === "object" ? input : {};
      const watch = opts.watch || null;
      const commentsInput = opts.comments || null;
      const overview =
        opts.overview && Array.isArray(opts.overview.chapters)
          ? opts.overview
          : Kupas.buildOverview({ watch, comments: commentsInput });

      const len = watch?.lengthSeconds ?? null;
      const title = typeof watch?.title === "string" ? watch.title.trim() : "";
      const titleCount = extractTitleCount(title);

      const nonRanked = [];
      const rankedChapters = [];
      const nonRankedRe = getNonRankedRe();

      const parsedChapters = overview.chapters.map((ch) => {
        const seekableT = Kupas.isSeekable(ch.t, len) ? ch.t : null;
        if (nonRankedRe.test(ch.text)) {
          return {
            nonRanked: true,
            item: {
              text: ch.text,
              t: seekableT,
              source: ch.source,
              detail: { rank: null }
            }
          };
        }
        const rankOnly = parseRankOnly(ch.text);
        if (rankOnly !== null) {
          return {
            nonRanked: false,
            item: {
              text: null,
              t: seekableT,
              source: ch.source,
              detail: { rank: rankOnly, raw: ch.text }
            }
          };
        }
        const pref = parseRankPrefix(ch.text);
        return {
          nonRanked: false,
          item: {
            text: ch.text,
            t: seekableT,
            source: ch.source,
            detail: { rank: pref ? pref.rank : null }
          }
        };
      });

      const candidateChapters = parsedChapters.filter((entry) => !entry.nonRanked);
      const writtenRankCount = candidateChapters.filter((entry) => entry.item.detail.rank !== null).length;
      const mostlyRanked =
        candidateChapters.length >= 3 && writtenRankCount * 4 >= candidateChapters.length * 3;

      for (const entry of parsedChapters) {
        if (entry.nonRanked || (mostlyRanked && entry.item.detail.rank === null)) {
          nonRanked.push(entry.item);
        } else {
          rankedChapters.push(entry.item);
        }
      }

      let descItems = [];
      if (!overview.navDuplicates) {
        const keptText = Array.isArray(overview.description?.kept)
          ? overview.description.kept.map((k) => k.text).join("\n")
          : "";
        const parsedDesc = Kupas.parseTimestampList(keptText, len);
        if (parsedDesc.length >= 3) {
          for (const it of parsedDesc) {
            const seekableT = Kupas.isSeekable(it.t, len) ? it.t : null;
            if (nonRankedRe.test(it.text)) {
              if (rankedChapters.length === 0) {
                nonRanked.push({
                  text: it.text,
                  t: seekableT,
                  source: "description",
                  detail: { rank: null }
                });
              }
              continue;
            }
            const pref = parseRankPrefix(it.text);
            descItems.push({
              text: it.text,
              t: seekableT,
              source: "description",
              detail: { rank: pref ? pref.rank : null }
            });
          }
        }
      }

      const commentList = Array.isArray(commentsInput)
        ? commentsInput
        : Array.isArray(commentsInput?.comments)
          ? commentsInput.comments
          : [];

      let creatorListCandidate = null;
      let creatorListComment = null;
      const creatorComments = [];
      let bestViewerList = null;
      let bestViewerLikes = -1;

      for (const c of commentList) {
        if (!c || typeof c.text !== "string") continue;
        if (c.isPinned || c.isCreator) {
          creatorComments.push(c);
          if (!creatorListCandidate) {
            const items = parseCommentList(c, len, 3);
            if (items) {
              creatorListCandidate = {
                source: commentSource(c),
                detail: { likes: getLikes(c) },
                items
              };
              creatorListComment = c;
            }
          }
        } else {
          const items = parseCommentList(c, len, 5);
          if (items) {
            const likes = getLikes(c);
            if (likes > bestViewerLikes) {
              bestViewerLikes = likes;
              bestViewerList = {
                source: "comment_viewer",
                detail: { likes },
                items
              };
            }
          }
        }
      }

      let primary = null;
      const hasNamedChapters = rankedChapters.length >= 3 && rankedChapters.some((it) => it.text !== null);
      const hasRankOnlyChapters = rankedChapters.length >= 3 && rankedChapters.every((it) => it.text === null);

      if (hasNamedChapters) {
        primary = { source: rankedChapters[0].source, detail: null, items: rankedChapters };
      } else if (descItems.length >= 3) {
        primary = { source: "description", detail: null, items: descItems };
      } else if (creatorListCandidate) {
        primary = creatorListCandidate;
      } else if (hasRankOnlyChapters) {
        primary = { source: rankedChapters[0].source, detail: null, items: rankedChapters };
      }

      const candidates = [];
      if (bestViewerList) {
        if (!primary) {
          primary = bestViewerList;
        } else {
          candidates.push(bestViewerList);
        }
      }

      const notes = [];
      for (const c of creatorComments) {
        if (primary === creatorListCandidate && c === creatorListComment) continue;
        notes.push(...extractNoteItems(c, len));
      }

      const warnings = [];
      let hasRankMissing = false;
      if (primary && Array.isArray(primary.items)) {
        const ranks = primary.items
          .map((it) => (it && it.detail ? it.detail.rank : null))
          .filter((r) => typeof r === "number" && Number.isSafeInteger(r) && r >= 1);
        if (ranks.length >= 2) {
          const min = Math.min(...ranks);
          const max = Math.max(...ranks);
          if (max - min <= 200) {
            const rankSet = new Set(ranks);
            const missing = [];
            for (let r = min; r <= max; r += 1) {
              if (!rankSet.has(r)) missing.push(r);
            }
            if (missing.length > 0) {
              hasRankMissing = true;
              warnings.push({ code: "rank_missing", detail: { missing } });
            }
          }
        }

        if (titleCount !== null && primary.items.length !== titleCount && !hasRankMissing) {
          warnings.push({
            code: "count_mismatch",
            detail: { expected: titleCount, found: primary.items.length }
          });
        }
      }

      const disagreeRanks = findDisagreements(primary, notes, candidates);
      if (disagreeRanks.length > 0) {
        warnings.push({ code: "sources_disagree", detail: { ranks: disagreeRanks } });
      }

      const hasList = Boolean(
        (titleCount !== null || getListTitleRe().test(title)) && primary && primary.items.length >= 3
      );

      return {
        ok: true,
        hasList,
        titleCount,
        primary,
        nonRanked,
        notes,
        candidates,
        warnings
      };
    } catch {
      return {
        ok: false,
        hasList: false,
        titleCount: null,
        primary: null,
        nonRanked: [],
        notes: [],
        candidates: [],
        warnings: []
      };
    }
  };

  const DEFAULT_SECTIONS = {
    items: "List",
    nonRanked: "Not ranked",
    notes: "Creator notes",
    candidate: "Viewer list · $1 likes — may be wrong"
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

  function formatLikes(n) {
    if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return "";
    if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
    return String(n);
  }

  function formatRankList(nums, andWord) {
    if (!Array.isArray(nums) || nums.length === 0) return "";
    if (nums.length === 1) return String(nums[0]);
    if (nums.length === 2) return `${nums[0]} ${andWord} ${nums[1]}`;
    return `${nums.slice(0, -1).join(", ")} ${andWord} ${nums[nums.length - 1]}`;
  }

  function formatWarning(w, labels) {
    if (!w || !w.code) return "";
    const andWord = (labels && labels.andWord) || "and";
    const warnLabels = (labels && labels.warnings) || {};
    if (w.code === "rank_missing") {
      const ranks = formatRankList(w.detail?.missing, andWord);
      const tpl = warnLabels.rank_missing || "Rank $1 is missing from the video.";
      return tpl.replace("$1", ranks);
    }
    if (w.code === "count_mismatch") {
      const tpl = warnLabels.count_mismatch || "The title says $1, Kupas found $2.";
      return tpl.replace("$1", String(w.detail?.expected ?? "")).replace("$2", String(w.detail?.found ?? ""));
    }
    if (w.code === "sources_disagree") {
      const ranks = formatRankList(w.detail?.ranks, andWord);
      const tpl = warnLabels.sources_disagree || "Sources disagree on rank $1 — check below.";
      return tpl.replace("$1", ranks);
    }
    return "";
  }

  function formatListItem(item, nameNotWritten) {
    const text =
      item.text === null
        ? `#${item.detail?.rank ?? ""} — ${nameNotWritten}`
        : String(item.text).replace(/\s*\r?\n\s*/g, " ").trim();
    const hasInlineTs = item.text !== null && Kupas.findTimestamps(text).length > 0;
    const time =
      !hasInlineTs && typeof item.t === "number" && Number.isFinite(item.t) ? Kupas.formatTime(item.t) : "";
    return `${time ? `${time} ` : ""}${text}`;
  }

  Kupas.listToText = function listToText(list, labels) {
    try {
      if (!list || typeof list !== "object") return "";
      const sections = [];
      const nameNotWritten = (labels && labels.nameNotWritten) || "name not written";

      const warnings = Array.isArray(list.warnings) ? list.warnings : [];
      if (warnings.length > 0) {
        const warnLines = warnings.map((w) => formatWarning(w, labels)).filter(Boolean);
        if (warnLines.length > 0) sections.push(warnLines.join("\n"));
      }

      if (list.primary && Array.isArray(list.primary.items) && list.primary.items.length > 0) {
        const heading = resolveSection(labels, "items");
        const src = resolveLabel(labels, list.primary.source);
        const likes = formatLikes(list.primary.detail?.likes);
        const chip = src ? ` [${src}${likes ? ` \u00B7 ${likes}` : ""}]` : "";
        sections.push([`${heading}${chip}`, ...list.primary.items.map((it) => formatListItem(it, nameNotWritten))].join("\n"));
      }

      const nonRanked = Array.isArray(list.nonRanked) ? list.nonRanked : [];
      if (nonRanked.length > 0) {
        const heading = resolveSection(labels, "nonRanked");
        const src = resolveLabel(labels, nonRanked[0].source);
        const chip = src ? ` [${src}]` : "";
        sections.push([`${heading}${chip}`, ...nonRanked.map((it) => formatListItem(it, nameNotWritten))].join("\n"));
      }

      const notes = Array.isArray(list.notes) ? list.notes : [];
      if (notes.length > 0) {
        const heading = resolveSection(labels, "notes");
        sections.push(
          [
            heading,
            ...notes.map((it) => {
              const src = resolveLabel(labels, it.source);
              const likes = formatLikes(it.detail?.likes);
              return `${formatListItem(it, nameNotWritten)} [${src}${likes ? ` \u00B7 ${likes}` : ""}]`;
            })
          ].join("\n")
        );
      }

      const candidates = Array.isArray(list.candidates) ? list.candidates : [];
      for (const cand of candidates) {
        if (!cand || !Array.isArray(cand.items) || cand.items.length === 0) continue;
        const likes = formatLikes(cand.detail?.likes) || "0";
        const heading = resolveSection(labels, "candidate").replace("$1", likes);
        sections.push([heading, ...cand.items.map((it) => formatListItem(it, nameNotWritten))].join("\n"));
      }

      return sections.join("\n\n");
    } catch {
      return "";
    }
  };
})();
