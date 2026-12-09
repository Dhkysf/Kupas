(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const HOST_ID = "kupas-root";

  let host = null;
  let bodyEl = null;
  let statusEl = null;
  let refreshBtn = null;
  let closeBtn = null;
  let previousFocus = null;
  let themeObserver = null;
  let currentOnRefresh = null;

  function t(key, subs) {
    try {
      return chrome.i18n.getMessage(key, subs) || key;
    } catch {
      return key;
    }
  }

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

  function makeSection(headingText) {
    const sec = makeEl("section", "kupas-section");
    sec.appendChild(makeEl("h3", "kupas-section-title", headingText));
    return sec;
  }

  function syncTheme() {
    if (!host) return;
    host.dataset.theme = document.documentElement.hasAttribute("dark") ? "dark" : "light";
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
    refreshBtn = makeEl("button", "kupas-icon-btn", "\u21BB");
    refreshBtn.type = "button";
    refreshBtn.setAttribute("aria-label", t("panel_refresh"));
    refreshBtn.addEventListener("click", () => {
      if (typeof currentOnRefresh === "function") currentOnRefresh();
    });

    closeBtn = makeEl("button", "kupas-icon-btn", "\u00D7");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", t("panel_close"));
    closeBtn.addEventListener("click", close);

    actions.append(refreshBtn, closeBtn);
    header.append(title, actions);

    statusEl = makeEl("p", "kupas-status");
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");

    bodyEl = makeEl("div", "kupas-body");

    drawer.append(header, statusEl, bodyEl);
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
    document.addEventListener("keydown", onKeyDown);
  }

  function onKeyDown(e) {
    if (e.key === "Escape" && isOpen()) {
      close();
    }
  }

  function isOpen() {
    return Boolean(host && host.dataset.open === "true");
  }

  function renderData(watch, comments, onLoadTranscript) {
    bodyEl.appendChild(makeEl("p", "kupas-banner", t("debug_banner")));

    const videoSec = makeSection(t("debug_section_video"));
    videoSec.appendChild(makeEl("p", "kupas-video-title", watch.title || t("debug_unknown")));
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
    bodyEl.appendChild(videoSec);

    const descSec = makeSection(t("debug_section_description"));
    if (watch.description) {
      const descEl = makeEl("p", "kupas-desc", watch.description);
      const isLong = watch.description.split("\n").length > 12 || watch.description.length > 500;
      if (isLong) {
        descEl.classList.add("is-collapsed");
        const toggleBtn = makeEl("button", "kupas-link-btn", t("panel_show_more"));
        toggleBtn.type = "button";
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.addEventListener("click", () => {
          const collapsed = descEl.classList.toggle("is-collapsed");
          toggleBtn.setAttribute("aria-expanded", String(!collapsed));
          toggleBtn.textContent = collapsed ? t("panel_show_more") : t("panel_show_less");
        });
        descSec.append(descEl, toggleBtn);
      } else {
        descSec.appendChild(descEl);
      }
    } else {
      descSec.appendChild(makeEl("p", "kupas-meta", t("debug_none")));
    }
    bodyEl.appendChild(descSec);

    const chapters = Array.isArray(watch.chapters) ? watch.chapters : [];
    const chapSec = makeSection(`${t("debug_section_chapters")} (${chapters.length})`);
    if (chapters.length === 0) {
      chapSec.appendChild(makeEl("p", "kupas-meta", t("debug_none")));
    } else {
      const ul = makeEl("ul", "kupas-list");
      for (const ch of chapters) {
        const li = makeEl("li", "kupas-chapter-row");
        li.appendChild(makeEl("span", "kupas-time", Kupas.formatTime(ch.t)));
        li.appendChild(makeEl("span", "kupas-chapter-title", ch.title));
        const chipKey = ch.source === "auto_chapter" ? "source_auto_chapter" : "source_chapter";
        li.appendChild(makeEl("span", "kupas-chip", t(chipKey)));
        ul.appendChild(li);
      }
      chapSec.appendChild(ul);
    }
    bodyEl.appendChild(chapSec);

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
    bodyEl.appendChild(capSec);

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
        li.appendChild(makeEl("p", "kupas-comment-text", c.text || ""));
        ul.appendChild(li);
      }
      comSec.appendChild(ul);
    }
    bodyEl.appendChild(comSec);

    if (typeof onLoadTranscript === "function") {
      const trSec = makeSection(t("debug_section_transcript"));
      trSec.appendChild(makeEl("p", "kupas-meta", t("debug_transcript_note")));
      const loadBtn = makeEl("button", "kupas-btn", t("debug_transcript_load"));
      loadBtn.type = "button";
      const trStatus = makeEl("p", "kupas-meta", "");
      trStatus.setAttribute("role", "status");
      trStatus.setAttribute("aria-live", "polite");
      const outBox = makeEl("div");

      loadBtn.addEventListener("click", async () => {
        loadBtn.disabled = true;
        trStatus.textContent = t("debug_transcript_loading");
        outBox.replaceChildren();
        try {
          const res = await onLoadTranscript();
          if (!trSec.isConnected) return;
          if (!res) {
            trStatus.textContent = "";
            return;
          }
          if (!res.ok) {
            trStatus.textContent = errorMessage(res.reason);
            return;
          }
          const total = res.segments.length;
          const shown = res.segments.slice(0, 20);
          trStatus.textContent = t("debug_transcript_count", [String(total)]);
          const ul = makeEl("ul", "kupas-list");
          for (const seg of shown) {
            const li = makeEl("li", "kupas-chapter-row");
            li.appendChild(makeEl("span", "kupas-time", Kupas.formatTime(seg.t)));
            li.appendChild(makeEl("span", "kupas-chapter-title", seg.text));
            li.appendChild(makeEl("span", "kupas-chip", t("source_transcript")));
            ul.appendChild(li);
          }
          outBox.appendChild(ul);
          outBox.appendChild(
            makeEl("p", "kupas-meta", t("debug_transcript_showing", [String(shown.length), String(total)]))
          );
        } catch {
          if (trSec.isConnected) trStatus.textContent = t("error_generic");
        } finally {
          if (trSec.isConnected) loadBtn.disabled = false;
        }
      });

      trSec.append(loadBtn, trStatus, outBox);
      bodyEl.appendChild(trSec);
    }
  }

  function render(state) {
    try {
      ensureHost();
      syncTheme();
      bodyEl.replaceChildren();
      currentOnRefresh = state && typeof state.onRefresh === "function" ? state.onRefresh : null;

      const status = state && state.status ? state.status : state && state.error ? "error" : "empty";
      refreshBtn.disabled = status === "loading" || !state || !state.videoId;

      if (status === "loading") {
        bodyEl.setAttribute("aria-busy", "true");
        statusEl.textContent = t("panel_loading");
        bodyEl.appendChild(makeEl("p", "kupas-message", t("panel_loading")));
        return;
      }

      bodyEl.removeAttribute("aria-busy");

      if (status === "error") {
        const msg = errorMessage(state && state.reason);
        statusEl.textContent = msg;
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
        statusEl.textContent = t("panel_loaded");
        renderData(state.watch, state.comments, state.onLoadTranscript);
        return;
      }

      statusEl.textContent = "";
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
    render(state);
    host.dataset.open = "true";
    if (closeBtn) {
      closeBtn.focus();
    }
  }

  function close() {
    try {
      if (!isOpen()) return;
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

  Kupas.panel = { toggle, render, close, isOpen };
})();
