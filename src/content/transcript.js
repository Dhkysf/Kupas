(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  const SELECTORS = {
    showTranscriptBtn: "ytd-video-description-transcript-section-renderer button",
    descriptionExpand: "#description ytd-text-inline-expander > tp-yt-paper-button#expand",
    descriptionExpander: "ytd-text-inline-expander",
    expanderCollapse: ":scope > tp-yt-paper-button#collapse",
    engagementPanel: "ytd-engagement-panel-section-list-renderer",
    panelCloseBtn: "#visibility-button button, button[aria-label='Close'], button[aria-label='Tutup']",
    transcriptChip: "yt-chip-cloud-chip-renderer, chip-view-model button, [role='tab']",
    vmRow: "transcript-segment-view-model",
    vmTime: ".ytwTranscriptSegmentViewModelTimestamp",
    vmText: 'span[role="text"]',
    vmA11yTime: ".ytwTranscriptSegmentViewModelTimestampA11yLabel",
    legacyRow: "ytd-transcript-segment-renderer",
    legacyTime: ".segment-timestamp",
    legacyText: ".segment-text"
  };

  const PANEL_TIMEOUT_MS = 8000;
  const EXPAND_WAIT_MS = 1500;
  const LAZY_TIMEOUT_MS = 20000;
  const MAX_ROWS = 5000;
  const STABLE_CHECKS = 2;
  const SCROLL_STEP_MS = 180;
  const CHIP_RE = /\b(transcript|transkrip)\b/i;

  const MAX_CACHE = 30;
  const cache = new Map();
  const inFlight = new Map();

  function cacheGet(videoId) {
    if (!videoId || !cache.has(videoId)) return null;
    const val = cache.get(videoId);
    cache.delete(videoId);
    cache.set(videoId, val);
    return val;
  }

  function cacheSet(videoId, val) {
    cache.delete(videoId);
    cache.set(videoId, val);
    while (cache.size > MAX_CACHE) {
      cache.delete(cache.keys().next().value);
    }
  }

  function findVisible(selector, root) {
    const els = [...(root || document).querySelectorAll(selector)];
    return els.find((el) => el.getClientRects().length > 0) || null;
  }

  function currentPageVideoId() {
    const url = typeof Kupas.getUrl === "function" ? Kupas.getUrl() : location.href;
    return Kupas.videoIdFromUrl(url);
  }

  function isPanelVisible(panel) {
    if (!panel) return true;
    if (panel.getAttribute("visibility") === "ENGAGEMENT_PANEL_VISIBILITY_HIDDEN") return false;
    if (panel.hidden || panel.style.display === "none") return false;
    return true;
  }

  function findVisibleRows() {
    const vmRows = [...document.querySelectorAll(SELECTORS.vmRow)].filter((el) =>
      isPanelVisible(el.closest(SELECTORS.engagementPanel))
    );
    if (vmRows.length > 0) return { layout: "view_model", rows: vmRows };

    const legacyRows = [...document.querySelectorAll(SELECTORS.legacyRow)].filter((el) =>
      isPanelVisible(el.closest(SELECTORS.engagementPanel))
    );
    if (legacyRows.length > 0) return { layout: "legacy", rows: legacyRows };

    return null;
  }

  function findTranscriptChip() {
    const panels = [...document.querySelectorAll(SELECTORS.engagementPanel)].filter(isPanelVisible);
    for (const panel of panels) {
      for (const chip of panel.querySelectorAll(SELECTORS.transcriptChip)) {
        if (chip.getAttribute("aria-selected") === "true") continue;
        if (CHIP_RE.test(chip.textContent || "")) return chip;
      }
    }
    return null;
  }

  function waitWithNavigation(videoId, timeoutMs, onCheck) {
    return new Promise((resolve) => {
      let done = false;
      let timer = null;
      let observer = null;

      function finish(val) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        if (observer) observer.disconnect();
        document.removeEventListener("yt-navigate-finish", check);
        window.removeEventListener("popstate", check);
        resolve(val);
      }

      function check() {
        if (currentPageVideoId() !== videoId) {
          finish({ status: "video_changed" });
          return;
        }
        const res = onCheck();
        if (res !== undefined) finish({ status: "ok", value: res });
      }

      timer = setTimeout(() => finish({ status: "timeout" }), timeoutMs);
      observer = new MutationObserver(check);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["visibility", "hidden", "style", "class", "is-expanded"]
      });
      document.addEventListener("yt-navigate-finish", check);
      window.addEventListener("popstate", check);
      check();
    });
  }

  function findScrollableAncestor(row, stopAt) {
    let el = row ? row.parentElement : null;
    while (el && el !== document.body) {
      if (el.scrollHeight > el.clientHeight + 4) {
        const overflowY = getComputedStyle(el).overflowY;
        if (overflowY === "auto" || overflowY === "scroll") return el;
      }
      if (el === stopAt) break;
      el = el.parentElement;
    }
    return null;
  }

  function sleepOrNav(videoId, ms) {
    return new Promise((resolve) => {
      let done = false;
      function finish(changed) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        document.removeEventListener("yt-navigate-finish", onNav);
        window.removeEventListener("popstate", onNav);
        resolve(changed);
      }
      function onNav() {
        if (currentPageVideoId() !== videoId) finish(true);
      }
      const timer = setTimeout(() => finish(currentPageVideoId() !== videoId), ms);
      document.addEventListener("yt-navigate-finish", onNav);
      window.addEventListener("popstate", onNav);
    });
  }

  function extractRow(row, layout) {
    if (layout === "view_model") {
      const time = row.querySelector(SELECTORS.vmTime)?.textContent || "";
      const text = [...row.querySelectorAll(SELECTORS.vmText)]
        .filter(
          (el) =>
            !el.matches(SELECTORS.vmA11yTime) &&
            !el.closest(SELECTORS.vmA11yTime) &&
            !el.closest(SELECTORS.vmTime)
        )
        .map((el) => el.textContent || "")
        .join(" ");
      return { time, text };
    }
    return {
      time: row.querySelector(SELECTORS.legacyTime)?.textContent || "",
      text: row.querySelector(SELECTORS.legacyText)?.textContent || ""
    };
  }

  async function runRead(videoId) {
    const savedScrollY = window.scrollY;
    const savedFocus = document.activeElement;
    let openedByUs = false;
    let expandedExpander = null;
    let touchedUi = false;
    let openedPanel = null;
    let savedScroller = null;
    let savedScrollerTop = 0;

    try {
      let found = findVisibleRows();
      if (!found) {
        let btn = findVisible(SELECTORS.showTranscriptBtn);
        if (!btn) {
          const expand = findVisible(SELECTORS.descriptionExpand);
          if (expand) {
            expandedExpander = expand.closest(SELECTORS.descriptionExpander);
            touchedUi = true;
            expand.click();
            const expRes = await waitWithNavigation(videoId, EXPAND_WAIT_MS, () =>
              findVisible(SELECTORS.showTranscriptBtn) || undefined
            );
            if (expRes.status === "video_changed") {
              return { ok: false, reason: "video_changed" };
            }
            btn = expRes.status === "ok" ? expRes.value : findVisible(SELECTORS.showTranscriptBtn);
          }
        }
        if (!btn) return { ok: false, reason: "no_transcript_button" };
        if (currentPageVideoId() !== videoId) return { ok: false, reason: "video_changed" };

        openedByUs = true;
        touchedUi = true;
        btn.click();

        let chipClicked = false;
        const waitRes = await waitWithNavigation(videoId, PANEL_TIMEOUT_MS, () => {
          const rows = findVisibleRows();
          if (rows) return rows;
          if (!chipClicked) {
            const chip = findTranscriptChip();
            if (chip) {
              chipClicked = true;
              chip.click();
            }
          }
          return undefined;
        });

        if (waitRes.status === "video_changed") return { ok: false, reason: "video_changed" };
        if (waitRes.status !== "ok") return { ok: false, reason: "panel_timeout" };
        found = waitRes.value;
      }

      openedPanel = found.rows[0]?.closest(SELECTORS.engagementPanel) || null;

      let truncated = false;
      const scroller = findScrollableAncestor(found.rows[0], openedPanel);
      if (scroller) {
        if (!openedByUs) {
          savedScroller = scroller;
          savedScrollerTop = scroller.scrollTop;
        }
        const start = Date.now();
        let prevCount = found.rows.length;
        let stable = 0;
        while (Date.now() - start < LAZY_TIMEOUT_MS && found.rows.length < MAX_ROWS) {
          if (currentPageVideoId() !== videoId) return { ok: false, reason: "video_changed" };
          scroller.scrollTop = scroller.scrollHeight;
          const navChanged = await sleepOrNav(videoId, SCROLL_STEP_MS);
          if (navChanged) return { ok: false, reason: "video_changed" };
          found = findVisibleRows() || found;
          if (found.rows.length === prevCount) {
            stable += 1;
            if (stable >= STABLE_CHECKS) break;
          } else {
            stable = 0;
            prevCount = found.rows.length;
          }
        }
        if (stable < STABLE_CHECKS) {
          truncated = true;
        }
      }

      if (currentPageVideoId() !== videoId) return { ok: false, reason: "video_changed" };

      const rawRows = found.rows.map((row) => extractRow(row, found.layout));
      const segments = Kupas.normalizeTranscript(rawRows);
      if (segments.length === 0) return { ok: false, reason: "no_rows" };

      const result = { ok: true, segments, layout: found.layout, truncated };
      cacheSet(videoId, result);
      return result;
    } finally {
      const sameVideo = currentPageVideoId() === videoId;
      if (openedByUs) {
        const panel =
          openedPanel && openedPanel.isConnected
            ? openedPanel
            : sameVideo
              ? [...document.querySelectorAll(SELECTORS.engagementPanel)].filter(isPanelVisible).pop()
              : null;
        const closeBtn = panel ? findVisible(SELECTORS.panelCloseBtn, panel) : null;
        if (closeBtn) closeBtn.click();
      } else if (sameVideo && savedScroller && savedScroller.isConnected) {
        savedScroller.scrollTop = savedScrollerTop;
      }
      if (sameVideo && expandedExpander && expandedExpander.isConnected) {
        const colRes = await waitWithNavigation(videoId, EXPAND_WAIT_MS, () => {
          if (!expandedExpander.isConnected) return null;
          return findVisible(SELECTORS.expanderCollapse, expandedExpander) || undefined;
        });
        if (colRes.status === "ok" && colRes.value) {
          colRes.value.click();
        }
      }
      if (touchedUi && currentPageVideoId() === videoId) {
        window.scrollTo(0, savedScrollY);
        if (savedFocus && savedFocus.isConnected && typeof savedFocus.focus === "function") {
          savedFocus.focus({ preventScroll: true });
        }
      }
    }
  }

  Kupas.getCachedTranscript = function getCachedTranscript(videoId) {
    return cacheGet(videoId);
  };

  Kupas.readTranscript = function readTranscript(videoId) {
    if (!videoId || currentPageVideoId() !== videoId) {
      return Promise.resolve({ ok: false, reason: "video_changed" });
    }
    const cached = cacheGet(videoId);
    if (cached) {
      return Promise.resolve(cached);
    }
    if (inFlight.has(videoId)) {
      return inFlight.get(videoId);
    }
    const p = runRead(videoId).finally(() => {
      if (inFlight.get(videoId) === p) inFlight.delete(videoId);
    });
    inFlight.set(videoId, p);
    return p;
  };
})();
