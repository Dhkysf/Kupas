(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const HOST_ID = "kupas-root";
  const TRANSCRIPT_PAGE_SIZE = 200;

  const SOURCE_KEYS = {
    chapter: "source_chapter",
    auto_chapter: "source_auto_chapter",
    description: "source_description",
    comment_pinned: "source_pinned_comment",
    comment_creator: "source_creator_comment",
    comment_viewer: "source_viewer_comment",
    transcript: "source_transcript"
  };

  let host = null;
  let videoBarEl = null;
  let videoTitleEl = null;
  let videoChannelEl = null;
  let tabsEl = null;
  let bodyEl = null;
  let statusEl = null;
  let srStatusEl = null;
  let statusTimer = null;
  let copyBtn = null;
  let refreshBtn = null;
  let settingsBtn = null;
  let closeBtn = null;
  let previousFocus = null;
  let themeObserver = null;
  let currentOnRefresh = null;
  let currentState = null;
  let lastRenderState = null;
  let activeTabId = "overview";
  let autoSelectedTabId = null;
  let settingsOpen = false;
  let currentSettings = { defaultTab: "auto", debug: false };

  function t(key, subs) {
    try {
      return chrome.i18n.getMessage(key, subs) || key;
    } catch {
      return key;
    }
  }

  const REMOVED_REASON_KEYS = [
    "why_url",
    "why_promo",
    "why_social",
    "why_hashtag",
    "why_separator",
    "why_emoji",
    "why_orphan_header",
    "why_email"
  ];

  function errorMessage(reason) {
    switch (reason) {
      case "network":
        return t("error_network");
      case "timeout":
        return t("error_timeout");
      case "blocked":
        return t("error_blocked");
      case "parse_error":
        return t("error_parse_error");
      case "mismatch":
        return t("error_mismatch");
      case "no_transcript_button":
        return t("error_no_transcript");
      case "panel_timeout":
        return t("error_panel_timeout");
      case "no_rows":
        return t("error_no_rows");
      case "video_changed":
        return t("error_video_changed");
      default:
        return t("error_generic");
    }
  }

  function formatLikes(n) {
    if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return "";
    if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
    return String(n);
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function makeSection(headingText, source, detail) {
    const sec = makeEl("section", "kupas-section");
    const h3 = makeEl("h3", "kupas-section-title");
    h3.appendChild(makeEl("span", "", headingText));
    if (source) {
      const base = t(SOURCE_KEYS[source] || "source_description");
      const likes = detail && detail.likes ? formatLikes(detail.likes) : "";
      h3.appendChild(makeEl("span", "kupas-chip", likes ? `${base} \u00B7 ${likes}` : base));
    }
    sec.appendChild(h3);
    return sec;
  }

  function syncTheme() {
    if (!host) return;
    host.dataset.theme = document.documentElement.hasAttribute("dark") ? "dark" : "light";
  }

  function setStatus(text) {
    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    if (!statusEl) return;
    statusEl.textContent = text || "";
    if (text) {
      statusTimer = setTimeout(() => {
        statusTimer = null;
        if (statusEl) statusEl.textContent = "";
      }, 4000);
    }
  }

  function seekTo(seconds) {
    const v = document.querySelector("#movie_player video") || document.querySelector("video");
    if (!v) {
      setStatus(t("panel_no_player"));
      return;
    }
    v.currentTime = seconds;
    setStatus(t("panel_jumped_to", [Kupas.formatTime(seconds)]));
  }

  function makeTimeBtn(seconds, labelText) {
    const timeText = Kupas.formatTime(seconds);
    const btn = makeEl("button", "kupas-time-btn", labelText || timeText);
    btn.type = "button";
    btn.setAttribute("aria-label", t("panel_jump_to", [timeText]));
    btn.addEventListener("click", () => seekTo(seconds));
    return btn;
  }

  function appendTextWithTimestamps(el, text, lengthSeconds) {
    const hits = Kupas.findTimestamps(text);
    let pos = 0;
    for (const hit of hits) {
      if (!Kupas.isSeekable(hit.t, lengthSeconds)) continue;
      if (hit.index > pos) {
        el.appendChild(document.createTextNode(text.slice(pos, hit.index)));
      }
      const btn = makeTimeBtn(hit.t, hit.raw);
      btn.classList.add("kupas-time-inline");
      el.appendChild(btn);
      pos = hit.index + hit.raw.length;
    }
    if (pos < text.length) {
      el.appendChild(document.createTextNode(text.slice(pos)));
    }
  }

  function sourceChipText(item) {
    const key = SOURCE_KEYS[item.source] || "source_description";
    const base = t(key);
    const likes = formatLikes(item.detail && item.detail.likes);
    return likes ? `${base} \u00B7 ${likes}` : base;
  }

  function makeCollapseToggle(targetEl, collapsedClass) {
    targetEl.classList.add(collapsedClass);
    const btn = makeEl("button", "kupas-link-btn", t("panel_show_more"));
    btn.type = "button";
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const collapsed = targetEl.classList.toggle(collapsedClass);
      btn.setAttribute("aria-expanded", String(!collapsed));
      btn.textContent = collapsed ? t("panel_show_more") : t("panel_show_less");
    });
    return btn;
  }

  function makeItemRow(item, lengthSeconds, options) {
    const li = makeEl("li", "kupas-row");
    if (options && options.prefixText) {
      li.appendChild(makeEl("span", "kupas-step-num", options.prefixText));
    }
    if (Kupas.isSeekable(item.t, lengthSeconds)) {
      li.appendChild(makeTimeBtn(item.t));
    }

    const body = makeEl("div", "kupas-row-body");
    const textEl = makeEl("span", "kupas-row-text", item.text || "");
    textEl.dir = "auto";
    body.appendChild(textEl);

    const collapseLines = options && options.collapseLines;
    if (collapseLines && item.text) {
      const lines = item.text.split(/\r?\n/);
      if (lines.length > collapseLines || item.text.length > collapseLines * 55) {
        body.appendChild(makeCollapseToggle(textEl, "is-collapsed-note"));
      }
    }
    li.appendChild(body);
    if (!options || !options.hideSourceChip) {
      li.appendChild(makeEl("span", "kupas-chip", sourceChipText(item)));
    }
    return li;
  }

  async function copyText(text, container) {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
        // Fall back to execCommand when Clipboard API is blocked (e.g. Firefox content script).
      }
    }
    const target = container || (host && host.shadowRoot) || document.body;
    if (!target || typeof document.createElement !== "function") {
      throw new Error("Copy failed");
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.setAttribute("aria-hidden", "true");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    ta.style.opacity = "0";
    target.appendChild(ta);
    try {
      ta.focus({ preventScroll: true });
      ta.select();
      if (typeof document.execCommand !== "function" || !document.execCommand("copy")) {
        throw new Error("Copy failed");
      }
    } finally {
      ta.remove();
      if (copyBtn && copyBtn.isConnected && typeof copyBtn.focus === "function") {
        copyBtn.focus({ preventScroll: true });
      }
    }
  }

  async function handleCopy() {
    if (!currentState || !currentState.watch || !currentState.analysis) return;
    try {
      const { overview, recipe, list, review } = currentState.analysis;
      const labels = {
        sections: {
          chapters: t("overview_section_chapters"),
          timestamps: t("overview_section_timestamps"),
          description: t("overview_section_description"),
          notes: t("overview_section_notes"),
          transcript: t("debug_section_transcript"),
          ingredients: t("recipe_section_ingredients"),
          steps: t("recipe_section_steps"),
          items: t("list_section_items"),
          nonRanked: t("list_section_non_ranked"),
          candidate: t("list_candidate_summary"),
          highlights: t("review_section_jump_to"),
          transcriptHits: t("review_section_transcript")
        },
        kinds: {
          verdict: t("review_kind_verdict"),
          cons: t("review_kind_cons"),
          pros: t("review_kind_pros")
        },
        nameNotWritten: t("list_name_not_written"),
        andWord: t("list_and"),
        warnings: {
          rank_missing: t("list_warn_rank_missing"),
          count_mismatch: t("list_warn_count_mismatch"),
          sources_disagree: t("list_warn_sources_disagree")
        }
      };
      for (const [src, key] of Object.entries(SOURCE_KEYS)) {
        labels[src] = t(key);
      }
      const videoUrl = currentState.videoId
        ? `https://www.youtube.com/watch?v=${currentState.videoId}`
        : "";
      const header = [currentState.watch.title, currentState.watch.channel, videoUrl]
        .filter(Boolean)
        .join("\n");
      const body =
        activeTabId === "recipe"
          ? Kupas.recipeToText(recipe, labels)
          : activeTabId === "list"
            ? Kupas.listToText(list, labels)
            : activeTabId === "review"
              ? Kupas.reviewToText(review, labels)
              : Kupas.overviewToText(overview, labels);
      const text = [header, body].filter(Boolean).join("\n\n");
      await copyText(text);
      setStatus(t("panel_copied"));
    } catch {
      setStatus(t("panel_copy_failed"));
    }
  }

  function ensureHost() {
    if (host && host.isConnected) return;
    host = document.createElement("div");
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = Kupas.panelCss || "";

    const drawer = document.createElement("aside");
    drawer.className = "kupas-drawer";
    drawer.setAttribute("role", "complementary");
    drawer.setAttribute("aria-label", t("panel_title"));
    drawer.tabIndex = -1;

    const header = makeEl("div", "kupas-header");
    const title = makeEl("h2", "kupas-title", t("panel_title"));

    const actions = makeEl("div", "kupas-actions");
    copyBtn = makeEl("button", "kupas-copy-btn", t("panel_copy"));
    copyBtn.type = "button";
    copyBtn.setAttribute("aria-label", t("panel_copy_label"));
    copyBtn.disabled = true;
    copyBtn.addEventListener("click", handleCopy);

    refreshBtn = makeEl("button", "kupas-icon-btn", "\u21BB");
    refreshBtn.type = "button";
    refreshBtn.setAttribute("aria-label", t("panel_refresh"));
    refreshBtn.addEventListener("click", () => {
      if (typeof currentOnRefresh === "function") currentOnRefresh();
    });

    settingsBtn = makeEl("button", "kupas-icon-btn", "\u2699");
    settingsBtn.type = "button";
    settingsBtn.setAttribute("aria-label", t("settings_open"));
    settingsBtn.addEventListener("click", () => {
      if (settingsOpen) closeSettings();
      else openSettings();
    });

    closeBtn = makeEl("button", "kupas-icon-btn", "\u00D7");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", t("panel_close"));
    closeBtn.addEventListener("click", close);

    actions.append(copyBtn, refreshBtn, settingsBtn, closeBtn);
    header.append(title, actions);

    videoBarEl = makeEl("div", "kupas-video-bar");
    videoBarEl.hidden = true;
    videoTitleEl = makeEl("p", "kupas-video-bar-title");
    videoTitleEl.dir = "auto";
    videoChannelEl = makeEl("p", "kupas-video-bar-channel");
    videoChannelEl.dir = "auto";
    videoBarEl.append(videoTitleEl, videoChannelEl);

    tabsEl = makeEl("div", "kupas-tabs");
    tabsEl.setAttribute("role", "tablist");
    tabsEl.setAttribute("aria-label", t("panel_tabs_label"));
    tabsEl.hidden = true;

    statusEl = makeEl("p", "kupas-status");
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");

    srStatusEl = makeEl("p", "kupas-sr-only");
    srStatusEl.setAttribute("role", "status");
    srStatusEl.setAttribute("aria-live", "polite");

    bodyEl = makeEl("div", "kupas-body");

    drawer.append(header, videoBarEl, tabsEl, statusEl, srStatusEl, bodyEl);
    shadow.append(style, drawer);
    document.body.appendChild(host);

    syncTheme();
    if (!themeObserver) {
      themeObserver = new MutationObserver(syncTheme);
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["dark"]
      });
    }
    // Browser ignores duplicate addEventListener calls with the same function reference and options.
    document.addEventListener("keydown", onKeyDown);
  }

  function onKeyDown(e) {
    if (e.key === "Escape" && isOpen()) {
      if (settingsOpen) closeSettings();
      else close();
    }
  }

  function isOpen() {
    return Boolean(host && host.dataset.open === "true");
  }

  function computeAnalysis(watch, comments, transcript) {
    const overview = Kupas.buildOverview({
      watch,
      comments,
      transcript: transcript || null
    });
    const recipe = Kupas.extractRecipe({
      watch,
      comments,
      transcript: transcript || null,
      overview
    });
    const list = Kupas.extractList({
      watch,
      comments,
      overview
    });
    const review = Kupas.extractReview({
      watch,
      comments,
      transcript: transcript || null,
      overview
    });
    const classify = Kupas.classifyVideo({ recipe, list, review });
    return { overview, recipe, list, review, classify };
  }

  function handleTranscriptLoaded(state, res) {
    state.transcript = res;
    state.analysis = computeAnalysis(state.watch, state.comments, res);
    renderTabs(state);
  }

  function renderOverviewTab(container, state) {
    const watch = state.watch;
    const len = watch.lengthSeconds;
    const overview = state.analysis.overview;

    if (watch.playability && watch.playability !== "OK") {
      container.appendChild(makeEl("p", "kupas-notice", t("overview_restricted")));
    }

    if (overview.warnings.includes("description_only_links")) {
      container.appendChild(makeEl("p", "kupas-notice", t("overview_warn_links_only")));
    }

    if (overview.nav.length > 0) {
      const heading =
        overview.nav[0].source === "description"
          ? t("overview_section_timestamps")
          : t("overview_section_chapters");
      const navSec = makeSection(`${heading} (${overview.nav.length})`);
      const ul = makeEl("ul", "kupas-list");
      for (const item of overview.nav) {
        ul.appendChild(makeItemRow(item, len));
      }
      navSec.appendChild(ul);
      container.appendChild(navSec);
    }

    if (overview.notes.length > 0) {
      const notesSec = makeSection(t("overview_section_notes"));
      const ul = makeEl("ul", "kupas-list");
      for (const note of overview.notes) {
        ul.appendChild(makeItemRow(note, len, { collapseLines: 6 }));
      }
      notesSec.appendChild(ul);
      container.appendChild(notesSec);
    }

    const kept = overview.description.kept;
    const removed = overview.description.removed;
    if (kept.length > 0 || removed.length > 0) {
      const descSec = makeSection(t("overview_section_description"));
      if (kept.length > 0) {
        const linesBox = makeEl("div", "kupas-desc-lines");
        let estLines = 0;
        for (const line of kept) {
          if (line.text === "") {
            linesBox.appendChild(makeEl("div", "kupas-desc-gap"));
            estLines += 1;
            continue;
          }
          if (line.text === "-") {
            const sep = makeEl("div", "kupas-desc-gap kupas-desc-sep");
            sep.setAttribute("aria-hidden", "true");
            linesBox.appendChild(sep);
            estLines += 1;
            continue;
          }
          const row = makeEl("div", "kupas-desc-line");
          const textEl = makeEl("span", "kupas-desc-text");
          textEl.dir = "auto";
          appendTextWithTimestamps(textEl, line.text, len);
          row.appendChild(textEl);
          linesBox.appendChild(row);
          estLines += Math.max(1, Math.ceil(line.text.length / 44));
        }
        descSec.appendChild(linesBox);
        if (estLines > 12) {
          descSec.appendChild(makeCollapseToggle(linesBox, "is-collapsed"));
        }
      }

      if (removed.length > 0) {
        const countStr = String(removed.length);
        const remBtn = makeEl("button", "kupas-link-btn", t("overview_show_removed", [countStr]));
        remBtn.type = "button";
        remBtn.setAttribute("aria-expanded", "false");
        const remList = makeEl("ul", "kupas-list kupas-removed-list");
        remList.hidden = true;
        for (const r of removed) {
          const li = makeEl("li", "kupas-row");
          const body = makeEl("div", "kupas-row-body");
          const textEl = makeEl("span", "kupas-row-text", r.text);
          textEl.dir = "auto";
          textEl.title = r.text;
          body.appendChild(textEl);
          li.appendChild(body);
          const whyKey = `why_${r.why}`;
          const whyLabel = REMOVED_REASON_KEYS.includes(whyKey) ? t(whyKey) : r.why;
          li.appendChild(makeEl("span", "kupas-chip", whyLabel));
          remList.appendChild(li);
        }
        remBtn.addEventListener("click", () => {
          const expanded = !remList.hidden;
          remList.hidden = expanded;
          remBtn.setAttribute("aria-expanded", String(!expanded));
          remBtn.textContent = expanded
            ? t("overview_show_removed", [countStr])
            : t("overview_hide_removed", [countStr]);
        });
        descSec.append(remBtn, remList);
      }

      container.appendChild(descSec);
    }

    if (typeof state.onLoadTranscript === "function") {
      const trSec = makeSection(t("debug_section_transcript"));
      trSec.appendChild(makeEl("p", "kupas-meta", t("debug_transcript_note")));
      const loadBtn = makeEl("button", "kupas-btn", t("debug_transcript_load"));
      loadBtn.type = "button";
      const trStatus = makeEl("p", "kupas-meta", "");
      trStatus.setAttribute("role", "status");
      trStatus.setAttribute("aria-live", "polite");
      const outBox = makeEl("div");

      function renderSegments(segments) {
        outBox.replaceChildren();
        trStatus.textContent = t("debug_transcript_count", [String(segments.length)]);
        const ul = makeEl("ul", "kupas-list");
        const initial = segments.slice(0, TRANSCRIPT_PAGE_SIZE);
        for (const seg of initial) {
          ul.appendChild(
            makeItemRow({ text: seg.text, t: seg.t, source: "transcript", detail: null }, len)
          );
        }
        appendTruncatedNote(outBox, state.transcript);
        outBox.appendChild(ul);

        if (segments.length > TRANSCRIPT_PAGE_SIZE) {
          const showAllBtn = makeEl(
            "button",
            "kupas-btn",
            t("overview_transcript_show_all", [String(segments.length)])
          );
          showAllBtn.type = "button";
          showAllBtn.addEventListener("click", () => {
            let firstNewRow = null;
            for (const seg of segments.slice(TRANSCRIPT_PAGE_SIZE)) {
              const row = makeItemRow({ text: seg.text, t: seg.t, source: "transcript", detail: null }, len);
              if (!firstNewRow) firstNewRow = row;
              ul.appendChild(row);
            }
            if (firstNewRow) {
              const target = firstNewRow.querySelector(".kupas-time-btn") || firstNewRow.querySelector(".kupas-row-text");
              if (target) {
                if (target.tagName !== "BUTTON") target.tabIndex = -1;
                target.focus({ preventScroll: false });
              }
            }
            showAllBtn.remove();
          });
          outBox.appendChild(showAllBtn);
        }
      }

      if (state.transcript && state.transcript.ok && Array.isArray(state.transcript.segments)) {
        renderSegments(state.transcript.segments);
      }

      loadBtn.addEventListener("click", async () => {
        loadBtn.disabled = true;
        trStatus.textContent = t("debug_transcript_loading");
        outBox.replaceChildren();
        try {
          const res = await state.onLoadTranscript();
          if (!trSec.isConnected) return;
          if (!res) {
            trStatus.textContent = "";
            return;
          }
          if (!res.ok) {
            trStatus.textContent = errorMessage(res.reason);
            return;
          }
          handleTranscriptLoaded(state, res);
        } catch {
          if (trSec.isConnected) trStatus.textContent = t("error_generic");
        } finally {
          if (trSec.isConnected) loadBtn.disabled = false;
        }
      });

      trSec.append(loadBtn, trStatus, outBox);
      container.appendChild(trSec);
    }
  }

  function renderDataTab(container, state) {
    const watch = state.watch;
    const comments = state.comments;

    container.appendChild(makeEl("p", "kupas-banner", t("debug_banner")));

    const videoSec = makeSection(t("debug_section_video"));
    const dataTitleEl = makeEl("p", "kupas-video-title", watch.title || t("debug_unknown"));
    dataTitleEl.dir = "auto";
    videoSec.appendChild(dataTitleEl);
    videoSec.appendChild(
      makeEl("p", "kupas-meta", `${t("debug_label_channel")}: ${watch.channel || t("debug_unknown")}`)
    );
    const lenText = Kupas.formatTime(watch.lengthSeconds) || t("debug_unknown");
    videoSec.appendChild(makeEl("p", "kupas-meta", `${t("debug_label_length")}: ${lenText}`));
    if (watch.playability && watch.playability !== "OK") {
      videoSec.appendChild(
        makeEl("p", "kupas-meta", `${t("debug_label_playability")}: ${watch.playability}`)
      );
    }
    container.appendChild(videoSec);

    const descSec = makeSection(t("debug_section_description"));
    if (watch.description) {
      const descEl = makeEl("p", "kupas-desc", watch.description);
      descEl.dir = "auto";
      const isLong = watch.description.split("\n").length > 12 || watch.description.length > 500;
      if (isLong) {
        descSec.append(descEl, makeCollapseToggle(descEl, "is-collapsed"));
      } else {
        descSec.appendChild(descEl);
      }
    } else {
      descSec.appendChild(makeEl("p", "kupas-meta", t("debug_none")));
    }
    container.appendChild(descSec);

    const chapters = Array.isArray(watch.chapters) ? watch.chapters : [];
    const chapSec = makeSection(`${t("debug_section_chapters")} (${chapters.length})`);
    if (chapters.length === 0) {
      chapSec.appendChild(makeEl("p", "kupas-meta", t("debug_none")));
    } else {
      const ul = makeEl("ul", "kupas-list");
      for (const ch of chapters) {
        const li = makeEl("li", "kupas-chapter-row");
        li.appendChild(makeEl("span", "kupas-time", Kupas.formatTime(ch.t)));
        const chTitleEl = makeEl("span", "kupas-chapter-title", ch.title);
        chTitleEl.dir = "auto";
        li.appendChild(chTitleEl);
        const chipKey = ch.source === "auto_chapter" ? "source_auto_chapter" : "source_chapter";
        li.appendChild(makeEl("span", "kupas-chip", t(chipKey)));
        ul.appendChild(li);
      }
      chapSec.appendChild(ul);
    }
    container.appendChild(chapSec);

    const captions = Array.isArray(watch.captionTracks) ? watch.captionTracks : [];
    const capSec = makeSection(`${t("debug_section_captions")} (${captions.length})`);
    if (captions.length === 0) {
      capSec.appendChild(makeEl("p", "kupas-meta", t("debug_none")));
    } else {
      const ul = makeEl("ul", "kupas-list");
      for (const tr of captions) {
        const kindLabel = tr.kind === "asr" ? t("debug_caption_auto") : t("debug_caption_manual");
        ul.appendChild(makeEl("li", "kupas-meta", `${tr.languageCode || t("debug_unknown")} (${kindLabel})`));
      }
      capSec.appendChild(ul);
    }
    container.appendChild(capSec);

    const list = comments && comments.ok && Array.isArray(comments.comments) ? comments.comments : [];
    const comSec = makeSection(`${t("debug_section_comments")} (${list.length})`);
    if (!comments || !comments.ok) {
      const msg =
        comments && comments.reason === "no_comments"
          ? t("debug_none")
          : errorMessage(comments && comments.reason);
      comSec.appendChild(makeEl("p", "kupas-meta", msg));
    } else {
      const ul = makeEl("ul", "kupas-list");
      for (const c of list) {
        const li = makeEl("li", "kupas-comment");
        const chips = makeEl("div", "kupas-chips");
        if (c.isPinned) chips.appendChild(makeEl("span", "kupas-chip", t("source_pinned_comment")));
        if (c.isCreator) chips.appendChild(makeEl("span", "kupas-chip", t("source_creator_comment")));
        const likesLabel = formatLikes(c.likes);
        if (likesLabel) chips.appendChild(makeEl("span", "kupas-chip", likesLabel));
        if (chips.childElementCount > 0) li.appendChild(chips);
        const commentEl = makeEl("p", "kupas-comment-text", c.text || "");
        commentEl.dir = "auto";
        li.appendChild(commentEl);
        ul.appendChild(li);
      }
      comSec.appendChild(ul);
    }
    container.appendChild(comSec);
  }

  function appendTruncatedNote(parent, transcript) {
    if (transcript && transcript.ok && transcript.truncated && Array.isArray(transcript.segments)) {
      parent.appendChild(
        makeEl("p", "kupas-meta", t("transcript_truncated", [String(transcript.segments.length)]))
      );
    }
  }

  function appendTranscriptLoader(parent, state, btnLabel) {
    parent.appendChild(makeEl("p", "kupas-meta", t("debug_transcript_note")));
    const loadBtn = makeEl("button", "kupas-btn", btnLabel || t("debug_transcript_load"));
    loadBtn.type = "button";
    const trStatus = makeEl("p", "kupas-meta", "");
    trStatus.setAttribute("role", "status");
    trStatus.setAttribute("aria-live", "polite");

    loadBtn.addEventListener("click", async () => {
      loadBtn.disabled = true;
      trStatus.textContent = t("debug_transcript_loading");
      try {
        const res = await state.onLoadTranscript();
        if (!parent.isConnected) return;
        if (!res) {
          trStatus.textContent = "";
          return;
        }
        if (!res.ok) {
          trStatus.textContent = errorMessage(res.reason);
          return;
        }
        handleTranscriptLoaded(state, res);
      } catch {
        if (parent.isConnected) trStatus.textContent = t("error_generic");
      } finally {
        if (parent.isConnected) loadBtn.disabled = false;
      }
    });

    parent.append(loadBtn, trStatus);
  }

  function renderRecipeTab(container, state) {
    const watch = state.watch;
    const len = watch.lengthSeconds;
    const recipe = state.analysis.recipe;

    if (!recipe.hasRecipe) {
      container.appendChild(makeEl("p", "kupas-message", t("recipe_not_found")));
      if (state.transcript && recipe.steps.items.length > 0) {
        const stepsSec = makeSection(t("recipe_section_steps"), recipe.steps.source);
        stepsSec.appendChild(makeEl("p", "kupas-notice", t("recipe_warn_steps_transcript")));
        appendTruncatedNote(stepsSec, state.transcript);
        const ol = makeEl("ol", "kupas-list");
        recipe.steps.items.forEach((item, idx) => {
          ol.appendChild(makeItemRow(item, len, { hideSourceChip: true, prefixText: `${idx + 1}.` }));
        });
        stepsSec.appendChild(ol);
        container.appendChild(stepsSec);
      } else if (state.transcript) {
        container.appendChild(makeEl("p", "kupas-meta", t("recipe_warn_steps_none")));
        appendTruncatedNote(container, state.transcript);
      } else if (typeof state.onLoadTranscript === "function") {
        appendTranscriptLoader(container, state);
      }
      return;
    }

    if (recipe.ingredients.groups.length > 0) {
      const ingSec = makeSection(t("recipe_section_ingredients"), recipe.ingredients.source);
      for (const group of recipe.ingredients.groups) {
        if (group.title) {
          const groupTitleEl = makeEl("h4", "kupas-group-title", group.title);
          groupTitleEl.dir = "auto";
          ingSec.appendChild(groupTitleEl);
        }
        const ul = makeEl("ul", "kupas-list");
        for (const item of group.items) {
          ul.appendChild(makeItemRow(item, len, { hideSourceChip: true }));
        }
        ingSec.appendChild(ul);
      }
      container.appendChild(ingSec);
    }

    const stepsSec = makeSection(t("recipe_section_steps"), recipe.steps.source);
    if (recipe.warnings.includes("steps_not_written")) {
      const msgKey =
        recipe.steps.items.length > 0
          ? "recipe_warn_steps_chapters"
          : recipe.needsTranscript
            ? "recipe_warn_steps_need_transcript"
            : "recipe_warn_steps_none";
      stepsSec.appendChild(makeEl("p", "kupas-notice", t(msgKey)));
      if (!recipe.needsTranscript) {
        appendTruncatedNote(stepsSec, state.transcript);
      }
    } else if (recipe.warnings.includes("steps_from_transcript")) {
      stepsSec.appendChild(makeEl("p", "kupas-notice", t("recipe_warn_steps_transcript")));
      appendTruncatedNote(stepsSec, state.transcript);
    }

    if (recipe.steps.items.length > 0) {
      const ol = makeEl("ol", "kupas-list");
      recipe.steps.items.forEach((item, idx) => {
        const hasOwnNum = /^\d{1,2}\s*[.)]\s+/.test(item.text || "");
        ol.appendChild(
          makeItemRow(item, len, {
            hideSourceChip: true,
            prefixText: hasOwnNum ? null : `${idx + 1}.`
          })
        );
      });
      stepsSec.appendChild(ol);
    }

    if (recipe.needsTranscript && typeof state.onLoadTranscript === "function") {
      appendTranscriptLoader(stepsSec, state);
    }
    container.appendChild(stepsSec);
  }

  function formatRankList(nums) {
    if (!Array.isArray(nums) || nums.length === 0) return "";
    if (nums.length === 1) return String(nums[0]);
    const andWord = t("list_and");
    if (nums.length === 2) return `${nums[0]} ${andWord} ${nums[1]}`;
    return `${nums.slice(0, -1).join(", ")} ${andWord} ${nums[nums.length - 1]}`;
  }

  function formatListWarning(w) {
    if (w.code === "rank_missing") {
      return t("list_warn_rank_missing", [formatRankList(w.detail?.missing)]);
    }
    if (w.code === "count_mismatch") {
      return t("list_warn_count_mismatch", [
        String(w.detail?.expected ?? ""),
        String(w.detail?.found ?? "")
      ]);
    }
    if (w.code === "sources_disagree") {
      return t("list_warn_sources_disagree", [formatRankList(w.detail?.ranks)]);
    }
    return "";
  }

  function makeListRow(item, lengthSeconds) {
    const li = makeEl("li", "kupas-row");
    const body = makeEl("div", "kupas-row-body");
    if (item.text === null) {
      if (Kupas.isSeekable(item.t, lengthSeconds)) {
        li.appendChild(makeTimeBtn(item.t));
      }
      const textEl = makeEl("span", "kupas-row-text");
      textEl.appendChild(makeEl("span", "kupas-rank-badge", `#${item.detail?.rank ?? ""}`));
      textEl.appendChild(makeEl("span", "kupas-muted", `\u2014 ${t("list_name_not_written")}`));
      body.appendChild(textEl);
      li.appendChild(body);
      return li;
    }

    const hasInlineTs = Kupas.findTimestamps(item.text).some((h) => Kupas.isSeekable(h.t, lengthSeconds));
    if (!hasInlineTs && Kupas.isSeekable(item.t, lengthSeconds)) {
      li.appendChild(makeTimeBtn(item.t));
    }
    const textEl = makeEl("span", "kupas-row-text");
    textEl.dir = "auto";
    if (hasInlineTs) {
      appendTextWithTimestamps(textEl, item.text, lengthSeconds);
    } else {
      textEl.textContent = item.text;
    }
    body.appendChild(textEl);
    li.appendChild(body);
    return li;
  }

  function renderListTab(container, state) {
    const watch = state.watch;
    const len = watch.lengthSeconds;
    const list = state.analysis.list;

    if (!list.hasList) {
      container.appendChild(makeEl("p", "kupas-message", t("list_not_found")));
      return;
    }

    for (const w of list.warnings) {
      const msg = formatListWarning(w);
      if (msg) container.appendChild(makeEl("p", "kupas-notice", msg));
    }

    if (list.primary && list.primary.items.length > 0) {
      const sec = makeSection(
        `${t("list_section_items")} (${list.primary.items.length})`,
        list.primary.source,
        list.primary.detail
      );
      const ul = makeEl("ul", "kupas-list");
      for (const item of list.primary.items) {
        ul.appendChild(makeListRow(item, len));
      }
      sec.appendChild(ul);
      container.appendChild(sec);
    }

    if (list.nonRanked.length > 0) {
      const sec = makeSection(t("list_section_non_ranked"), list.nonRanked[0].source);
      const ul = makeEl("ul", "kupas-list");
      for (const item of list.nonRanked) {
        ul.appendChild(makeListRow(item, len));
      }
      sec.appendChild(ul);
      container.appendChild(sec);
    }

    if (list.notes.length > 0) {
      const sec = makeSection(t("overview_section_notes"));
      const ul = makeEl("ul", "kupas-list");
      for (const note of list.notes) {
        ul.appendChild(makeItemRow(note, len));
      }
      sec.appendChild(ul);
      container.appendChild(sec);
    }

    for (const cand of list.candidates) {
      if (!cand.items || cand.items.length === 0) continue;
      const details = makeEl("details", "kupas-candidate");
      const likes = formatLikes(cand.detail?.likes) || "0";
      details.appendChild(makeEl("summary", "kupas-candidate-summary", t("list_candidate_summary", [likes])));
      const ul = makeEl("ul", "kupas-list");
      for (const item of cand.items) {
        ul.appendChild(makeListRow(item, len));
      }
      details.appendChild(ul);
      container.appendChild(details);
    }
  }

  function makeKindChip(kind) {
    const key =
      kind === "verdict" ? "review_kind_verdict" : kind === "cons" ? "review_kind_cons" : "review_kind_pros";
    return makeEl("span", `kupas-chip kupas-kind-chip kupas-kind-${kind}`, t(key));
  }

  function renderReviewTab(container, state) {
    const watch = state.watch;
    const len = watch.lengthSeconds;
    const review = state.analysis.review;

    if (!review.hasReview && review.needsTranscript) {
      container.appendChild(makeEl("p", "kupas-message", t("review_not_found_yet")));
    }

    if (review.highlights.length > 0) {
      const jumpSec = makeSection(t("review_section_jump_to"), review.highlights[0].source);
      const ul = makeEl("ul", "kupas-list");
      for (const item of review.highlights) {
        const li = makeItemRow(item, len, { hideSourceChip: true });
        li.appendChild(makeKindChip(item.detail?.kind || "pros"));
        ul.appendChild(li);
      }
      jumpSec.appendChild(ul);
      container.appendChild(jumpSec);
    } else if (review.warnings.includes("no_written_review")) {
      container.appendChild(makeEl("p", "kupas-notice", t("review_warn_no_written")));
    }

    if (typeof state.onLoadTranscript === "function" || state.transcript) {
      const trSec = makeSection(
        t("review_section_transcript"),
        review.transcriptHits.length > 0 ? "transcript" : null
      );
      if (review.needsTranscript) {
        appendTranscriptLoader(trSec, state, t("review_search_transcript"));
      } else if (review.transcriptHits.length > 0) {
        appendTruncatedNote(trSec, state.transcript);
        const ul = makeEl("ul", "kupas-list");
        for (const hit of review.transcriptHits) {
          const li = makeEl("li", "kupas-row");
          if (Kupas.isSeekable(hit.t, len)) {
            li.appendChild(makeTimeBtn(hit.t));
          }
          const body = makeEl("div", "kupas-row-body");
          const ctx = hit.detail?.context;
          if (ctx && ctx.before) {
            const beforeEl = makeEl("span", "kupas-context-line", ctx.before);
            beforeEl.dir = "auto";
            body.appendChild(beforeEl);
          }
          const hitTextEl = makeEl("span", "kupas-row-text", hit.text || "");
          hitTextEl.dir = "auto";
          body.appendChild(hitTextEl);
          if (ctx && ctx.after) {
            const afterEl = makeEl("span", "kupas-context-line", ctx.after);
            afterEl.dir = "auto";
            body.appendChild(afterEl);
          }
          li.appendChild(body);
          li.appendChild(makeKindChip(hit.detail?.kind || "pros"));
          ul.appendChild(li);
        }
        trSec.appendChild(ul);
      } else {
        appendTruncatedNote(trSec, state.transcript);
        trSec.appendChild(makeEl("p", "kupas-meta", t("review_transcript_none")));
      }
      container.appendChild(trSec);
    }

    if (review.notes.length > 0) {
      const notesSec = makeSection(t("overview_section_notes"));
      const ul = makeEl("ul", "kupas-list");
      for (const note of review.notes) {
        ul.appendChild(makeItemRow(note, len, { collapseLines: 6 }));
      }
      notesSec.appendChild(ul);
      container.appendChild(notesSec);
    }

    if (review.chapters.length > 0) {
      const details = makeEl("details", "kupas-candidate");
      details.appendChild(
        makeEl("summary", "kupas-candidate-summary", t("review_all_chapters", [String(review.chapters.length)]))
      );
      const ul = makeEl("ul", "kupas-list");
      for (const ch of review.chapters) {
        ul.appendChild(makeItemRow(ch, len, { hideSourceChip: true }));
      }
      details.appendChild(ul);
      container.appendChild(details);
    }
  }

  const TABS = [
    { id: "overview", labelKey: "panel_tab_overview", render: renderOverviewTab },
    { id: "recipe", labelKey: "panel_tab_recipe", render: renderRecipeTab },
    { id: "list", labelKey: "panel_tab_list", render: renderListTab },
    { id: "review", labelKey: "panel_tab_review", render: renderReviewTab },
    { id: "data", labelKey: "panel_tab_data", render: renderDataTab }
  ];

  function isTabMuted(tabId, analysis) {
    if (!analysis) return false;
    if (tabId === "recipe") return !analysis.recipe.hasRecipe;
    if (tabId === "list") return !analysis.list.hasList;
    if (tabId === "review") return !analysis.review.hasReview;
    return false;
  }

  function getVisibleTabs() {
    return currentSettings.debug ? TABS : TABS.filter((tab) => tab.id !== "data");
  }

  function renderTabs(state) {
    tabsEl.replaceChildren();
    bodyEl.replaceChildren();

    const visibleTabs = getVisibleTabs();
    if (!visibleTabs.some((tab) => tab.id === activeTabId)) {
      activeTabId = "overview";
    }

    const tabBtns = [];
    const tabPanels = [];

    function selectTab(nextId, moveFocus) {
      activeTabId = nextId;
      for (let i = 0; i < visibleTabs.length; i += 1) {
        const selected = visibleTabs[i].id === nextId;
        tabBtns[i].setAttribute("aria-selected", String(selected));
        tabBtns[i].tabIndex = selected ? 0 : -1;
        tabPanels[i].hidden = !selected;
        if (selected && moveFocus) tabBtns[i].focus();
      }
    }

    for (let i = 0; i < visibleTabs.length; i += 1) {
      const def = visibleTabs[i];
      const selected = def.id === activeTabId;
      const muted = isTabMuted(def.id, state.analysis);

      const btn = makeEl("button", "kupas-tab", t(def.labelKey));
      if (muted) {
        btn.classList.add("is-muted");
        const hint = t("panel_tab_nothing_found");
        btn.title = hint;
        btn.setAttribute("aria-description", hint);
      }
      if (def.id === autoSelectedTabId) {
        btn.appendChild(makeEl("span", "kupas-sr-only", `, ${t("panel_tab_auto_hint")}`));
      }
      btn.type = "button";
      btn.id = `kupas-tab-${def.id}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(selected));
      btn.setAttribute("aria-controls", `kupas-panel-${def.id}`);
      btn.tabIndex = selected ? 0 : -1;
      btn.addEventListener("click", () => selectTab(def.id, false));
      btn.addEventListener("keydown", (e) => {
        let nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (i + 1) % visibleTabs.length;
        else if (e.key === "ArrowLeft") nextIdx = (i - 1 + visibleTabs.length) % visibleTabs.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = visibleTabs.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          selectTab(visibleTabs[nextIdx].id, true);
        }
      });
      tabBtns.push(btn);
      tabsEl.appendChild(btn);

      const panel = makeEl("div", "kupas-tabpanel");
      panel.id = `kupas-panel-${def.id}`;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", btn.id);
      panel.tabIndex = 0;
      panel.hidden = !selected;
      def.render(panel, state);
      tabPanels.push(panel);
      bodyEl.appendChild(panel);
    }
  }

  let settingsSelectEl = null;
  let settingsDebugEl = null;

  function renderSettingsView() {
    bodyEl.replaceChildren();
    tabsEl.hidden = true;
    videoBarEl.hidden = true;
    copyBtn.disabled = true;
    refreshBtn.disabled = true;
    setStatus("");

    const bar = makeEl("div", "kupas-settings-bar");
    const backBtn = makeEl("button", "kupas-btn", `\u2190 ${t("settings_back")}`);
    backBtn.type = "button";
    backBtn.addEventListener("click", closeSettings);
    const heading = makeEl("h3", "kupas-settings-heading", t("settings_title"));
    heading.tabIndex = -1;
    bar.append(backBtn, heading);
    bodyEl.appendChild(bar);

    const tabField = makeEl("div", "kupas-field");
    const selectId = "kupas-setting-default-tab";
    const tabLabel = makeEl("label", "kupas-field-label", t("settings_open_on"));
    tabLabel.setAttribute("for", selectId);
    const select = makeEl("select", "kupas-select");
    select.id = selectId;
    const options = [
      { value: "auto", label: t("settings_tab_auto") },
      { value: "overview", label: t("panel_tab_overview") },
      { value: "recipe", label: t("panel_tab_recipe") },
      { value: "list", label: t("panel_tab_list") },
      { value: "review", label: t("panel_tab_review") }
    ];
    for (const opt of options) {
      const o = makeEl("option", "", opt.label);
      o.value = opt.value;
      select.appendChild(o);
    }
    select.value = currentSettings.defaultTab;
    select.addEventListener("change", async () => {
      if (typeof Kupas.setSettings === "function") {
        currentSettings = await Kupas.setSettings({ defaultTab: select.value });
      }
      setStatus(t("settings_saved"));
    });
    settingsSelectEl = select;
    tabField.append(tabLabel, select);
    bodyEl.appendChild(tabField);

    const debugField = makeEl("div", "kupas-field");
    const checkRow = makeEl("label", "kupas-check-row");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = Boolean(currentSettings.debug);
    check.addEventListener("change", async () => {
      if (typeof Kupas.setSettings === "function") {
        currentSettings = await Kupas.setSettings({ debug: check.checked });
      }
      setStatus(t("settings_saved"));
    });
    settingsDebugEl = check;
    checkRow.append(check, makeEl("span", "", t("settings_debug")));
    debugField.appendChild(checkRow);
    bodyEl.appendChild(debugField);

    const about = makeEl("div", "kupas-settings-about");
    let version = "0.0.1";
    try {
      version = (chrome.runtime && chrome.runtime.getManifest && chrome.runtime.getManifest().version) || version;
    } catch {
      // Ignore if manifest is unavailable.
    }
    about.appendChild(makeEl("p", "kupas-meta", t("settings_about_version", [version])));
    about.appendChild(makeEl("p", "kupas-meta", t("settings_about_no_ai")));
    about.appendChild(makeEl("p", "kupas-meta", t("settings_about_shortcut")));
    bodyEl.appendChild(about);

    heading.focus();
  }

  function openSettings() {
    ensureHost();
    settingsOpen = true;
    renderSettingsView();
  }

  function closeSettings() {
    if (!settingsOpen) return;
    settingsOpen = false;
    settingsSelectEl = null;
    settingsDebugEl = null;
    if (lastRenderState) {
      const next =
        lastRenderState.status === "data"
          ? { ...lastRenderState, preserveTab: true }
          : lastRenderState;
      render(next);
    } else {
      bodyEl.replaceChildren();
    }
    if (settingsBtn) settingsBtn.focus();
  }

  function setSettings(next) {
    if (!next || typeof next !== "object") return;
    currentSettings = {
      defaultTab: next.defaultTab || "auto",
      debug: next.debug === true
    };
    if (settingsOpen) {
      if (settingsSelectEl) settingsSelectEl.value = currentSettings.defaultTab;
      if (settingsDebugEl) settingsDebugEl.checked = currentSettings.debug;
      return;
    }
    if (isOpen() && currentState) {
      if (!currentSettings.debug && activeTabId === "data") {
        activeTabId = "overview";
      }
      renderTabs(currentState);
    }
  }

  function render(state) {
    try {
      ensureHost();
      syncTheme();
      lastRenderState = state;
      currentOnRefresh = state && typeof state.onRefresh === "function" ? state.onRefresh : null;

      const status = state && state.status ? state.status : state && state.error ? "error" : "empty";
      currentState = status === "data" && state && state.watch ? state : null;

      if (status === "data" && state && state.watch) {
        state.analysis = state.analysis || computeAnalysis(state.watch, state.comments, state.transcript || null);
        if (!state.preserveTab) {
          if (currentSettings.defaultTab === "auto") {
            activeTabId = state.analysis.classify.tab;
            autoSelectedTabId = state.analysis.classify.tab;
          } else {
            activeTabId = currentSettings.defaultTab;
            autoSelectedTabId = null;
          }
        }
      }

      if (settingsOpen) {
        return;
      }

      bodyEl.replaceChildren();
      tabsEl.replaceChildren();
      tabsEl.hidden = true;
      videoBarEl.hidden = true;
      copyBtn.disabled = !currentState;
      refreshBtn.disabled = status === "loading" || !state || !state.videoId;

      if (status === "loading") {
        bodyEl.setAttribute("aria-busy", "true");
        setStatus(t("panel_loading"));
        if (srStatusEl) srStatusEl.textContent = "";
        bodyEl.appendChild(makeEl("p", "kupas-message", t("panel_loading")));
        return;
      }

      bodyEl.removeAttribute("aria-busy");

      if (status === "error") {
        const msg = errorMessage(state && state.reason);
        setStatus(msg);
        if (srStatusEl) srStatusEl.textContent = "";
        const box = makeEl("div", "kupas-error-box");
        box.appendChild(makeEl("p", "kupas-message", msg));
        if (currentOnRefresh) {
          const retryBtn = makeEl("button", "kupas-btn", t("panel_retry"));
          retryBtn.type = "button";
          retryBtn.addEventListener("click", () => currentOnRefresh());
          box.appendChild(retryBtn);
        }
        bodyEl.appendChild(box);
        return;
      }

      if (status === "data" && state && state.watch) {
        setStatus("");
        if (srStatusEl) srStatusEl.textContent = t("panel_loaded");
        const titleText = state.watch.title || t("debug_unknown");
        const channelText = state.watch.channel || t("debug_unknown");
        videoTitleEl.textContent = titleText;
        videoTitleEl.title = titleText;
        videoChannelEl.textContent = channelText;
        videoChannelEl.title = channelText;
        videoBarEl.hidden = false;
        tabsEl.hidden = false;
        renderTabs(state);
        return;
      }

      setStatus("");
      if (srStatusEl) srStatusEl.textContent = "";
      bodyEl.appendChild(makeEl("p", "kupas-message", t("panel_open_video_first")));
    } catch {
      // Never break YouTube.
    }
  }

  function open(state) {
    ensureHost();
    if (!isOpen()) {
      previousFocus = document.activeElement;
    }
    if (state) render(state);
    host.dataset.open = "true";
    if (closeBtn) {
      closeBtn.focus();
    }
  }

  function close() {
    try {
      if (!isOpen()) return;
      settingsOpen = false;
      delete host.dataset.open;
      if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === "function") {
        previousFocus.focus();
      }
      previousFocus = null;
    } catch {
      // Never break YouTube.
    }
  }

  function toggle(state) {
    try {
      if (isOpen()) {
        close();
      } else {
        open(state);
      }
    } catch {
      // Never break YouTube.
    }
  }

  Kupas.panel = { toggle, render, close, isOpen, setSettings, copyText };
})();
