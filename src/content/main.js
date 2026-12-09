(function () {
  "use strict";

  const Kupas = globalThis.Kupas;
  let currentVideoId = null;
  let requestSeq = 0;

  function alive() {
    return typeof chrome !== "undefined" && Boolean(chrome.runtime && chrome.runtime.id);
  }

  function readVideoId() {
    const url = typeof Kupas.getUrl === "function" ? Kupas.getUrl() : location.href;
    return Kupas.videoIdFromUrl(url);
  }

  function safeRenderError() {
    try {
      if (Kupas.panel && Kupas.panel.isOpen()) {
        Kupas.panel.render({ status: "error", reason: "generic", onRefresh: handleRefresh });
      }
    } catch {
      // Never break YouTube.
    }
  }

  function loadCurrent(options) {
    if (!Kupas.panel) return;
    if (!currentVideoId) {
      Kupas.panel.render({ status: "empty" });
      return;
    }

    const videoId = currentVideoId;
    const seq = ++requestSeq;
    Kupas.panel.render({ status: "loading", videoId, onRefresh: handleRefresh });

    Promise.all([
      Kupas.loadVideo(videoId, options),
      typeof Kupas.getSettings === "function" ? Kupas.getSettings() : Promise.resolve(null)
    ]).then(
      ([res, settings]) => {
        try {
          if (!alive() || seq !== requestSeq || videoId !== currentVideoId) return;
          if (!Kupas.panel || !Kupas.panel.isOpen()) return;
          if (settings && typeof Kupas.panel.setSettings === "function") {
            Kupas.panel.setSettings(settings);
          }
          if (!res || !res.ok) {
            Kupas.panel.render({
              status: "error",
              videoId,
              reason: (res && res.reason) || "generic",
              onRefresh: handleRefresh
            });
            return;
          }
          Kupas.panel.render({
            status: "data",
            videoId,
            watch: res.watch,
            comments: res.comments,
            transcript:
              typeof Kupas.getCachedTranscript === "function"
                ? Kupas.getCachedTranscript(videoId)
                : null,
            preserveTab: Boolean(options && options.refresh),
            onRefresh: handleRefresh,
            onLoadTranscript: () => handleLoadTranscript(videoId, seq)
          });
        } catch (err) {
          if (typeof Kupas.log === "function") Kupas.log("render error", err);
          safeRenderError();
        }
      },
      (err) => {
        if (typeof Kupas.log === "function") Kupas.log("loadVideo error", err);
        if (alive() && seq === requestSeq && videoId === currentVideoId) {
          safeRenderError();
        }
      }
    );
  }

  function handleLoadTranscript(videoId, seq) {
    if (typeof Kupas.readTranscript !== "function") {
      return Promise.resolve(null);
    }
    return Kupas.readTranscript(videoId).then((res) => {
      if (!alive() || seq !== requestSeq || videoId !== currentVideoId) return null;
      if (!Kupas.panel || !Kupas.panel.isOpen()) return null;
      return res;
    });
  }

  function handleRefresh() {
    try {
      if (!alive() || !Kupas.panel || !Kupas.panel.isOpen()) return;
      currentVideoId = readVideoId();
      loadCurrent({ refresh: true });
    } catch (err) {
      if (typeof Kupas.log === "function") Kupas.log("refresh error", err);
      safeRenderError();
    }
  }

  function onNavigate() {
    try {
      if (!alive()) return;
      const nextId = readVideoId();
      if (nextId === currentVideoId) return;
      currentVideoId = nextId;
      requestSeq += 1;
      if (Kupas.panel && Kupas.panel.isOpen()) {
        loadCurrent({ refresh: false });
      }
    } catch (err) {
      if (typeof Kupas.log === "function") Kupas.log("navigate error", err);
      safeRenderError();
    }
  }

  function onMessage(msg) {
    try {
      if (!alive()) return;
      if (!msg || msg.type !== "kupas:toggle") return;
      if (!Kupas.panel) return;

      if (Kupas.panel.isOpen()) {
        requestSeq += 1;
        Kupas.panel.close();
        return;
      }

      currentVideoId = readVideoId();
      if (!currentVideoId) {
        Kupas.panel.toggle({ status: "empty" });
        return;
      }

      Kupas.panel.toggle({ status: "loading", videoId: currentVideoId, onRefresh: handleRefresh });
      loadCurrent({ refresh: false });
    } catch (err) {
      if (typeof Kupas.log === "function") Kupas.log("toggle error", err);
      safeRenderError();
    }
  }

  try {
    if (!alive()) return;
    currentVideoId = readVideoId();
    if (typeof Kupas.getSettings === "function") {
      Kupas.getSettings().then((s) => {
        if (Kupas.panel && typeof Kupas.panel.setSettings === "function") {
          Kupas.panel.setSettings(s);
        }
      });
    }
    if (typeof Kupas.onSettingsChanged === "function") {
      Kupas.onSettingsChanged((s) => {
        if (Kupas.panel && typeof Kupas.panel.setSettings === "function") {
          Kupas.panel.setSettings(s);
        }
      });
    }
    document.addEventListener("yt-navigate-finish", onNavigate);
    window.addEventListener("popstate", onNavigate);
    chrome.runtime.onMessage.addListener(onMessage);
  } catch {
    // Never break YouTube.
  }
})();
