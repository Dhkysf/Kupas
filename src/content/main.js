(function () {
  "use strict";

  const Kupas = globalThis.Kupas;
  let currentVideoId = null;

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
        Kupas.panel.render({ error: true });
      }
    } catch {
      // Never break YouTube.
    }
  }

  function onNavigate() {
    try {
      if (!alive()) return;
      const nextId = readVideoId();
      if (nextId === currentVideoId) return;
      currentVideoId = nextId;
      if (Kupas.panel && Kupas.panel.isOpen()) {
        Kupas.panel.render({ videoId: currentVideoId });
      }
    } catch {
      safeRenderError();
    }
  }

  function onMessage(msg) {
    try {
      if (!alive()) return;
      if (!msg || msg.type !== "kupas:toggle") return;
      currentVideoId = readVideoId();
      if (Kupas.panel) {
        Kupas.panel.toggle({ videoId: currentVideoId });
      }
    } catch {
      safeRenderError();
    }
  }

  try {
    if (!alive()) return;
    currentVideoId = readVideoId();
    document.addEventListener("yt-navigate-finish", onNavigate);
    window.addEventListener("popstate", onNavigate);
    chrome.runtime.onMessage.addListener(onMessage);
  } catch {
    // Never break YouTube.
  }
})();
