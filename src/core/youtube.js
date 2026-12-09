(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  Kupas.videoIdFromUrl = function videoIdFromUrl(url) {
    if (typeof url !== "string" || !url) return null;
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return null;
    }
    if (parsed.protocol !== "https:") return null;
    if (parsed.hostname !== "www.youtube.com") return null;
    if (parsed.pathname !== "/watch") return null;
    const id = parsed.searchParams.get("v");
    return id && VIDEO_ID_RE.test(id) ? id : null;
  };
})();
