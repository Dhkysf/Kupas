(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const HOST_ID = "kupas-root";

  let host = null;
  let bodyEl = null;
  let closeBtn = null;
  let previousFocus = null;
  let themeObserver = null;

  function t(key) {
    try {
      return chrome.i18n.getMessage(key) || key;
    } catch {
      return key;
    }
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

    const header = document.createElement("div");
    header.className = "kupas-header";

    const title = document.createElement("h2");
    title.className = "kupas-title";
    title.textContent = t("panel_title");

    closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "kupas-close";
    closeBtn.setAttribute("aria-label", t("panel_close"));
    closeBtn.textContent = "\u00D7";
    closeBtn.addEventListener("click", close);

    header.append(title, closeBtn);

    bodyEl = document.createElement("div");
    bodyEl.className = "kupas-body";

    drawer.append(header, bodyEl);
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

  function render(state) {
    try {
      ensureHost();
      syncTheme();
      bodyEl.replaceChildren();

      const msg = document.createElement("p");
      msg.className = "kupas-message";

      if (state && state.error) {
        msg.textContent = t("error_generic");
        bodyEl.appendChild(msg);
        return;
      }

      if (state && state.videoId) {
        msg.textContent = t("panel_placeholder");
        const idEl = document.createElement("p");
        idEl.className = "kupas-video-id";
        idEl.textContent = state.videoId;
        bodyEl.append(msg, idEl);
        return;
      }

      msg.textContent = t("panel_open_video_first");
      bodyEl.appendChild(msg);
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
