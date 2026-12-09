(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const lang = params.get("lang") === "id" ? "id" : "en";
  const initialVideoId = params.get("v") || "dQw4w9WgXcQ";
  let fakeUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(initialVideoId)}`;

  let messages = {};
  const listeners = [];

  const ready = fetch(`../_locales/${lang}/messages.json`)
    .then((res) => (res.ok ? res.json() : {}))
    .then((data) => {
      messages = data || {};
    })
    .catch(() => {
      messages = {};
    });

  globalThis.chrome = {
    __ready: ready,
    i18n: {
      getMessage(key) {
        return messages[key] ? messages[key].message : "";
      }
    },
    runtime: {
      id: "kupas-preview",
      onMessage: {
        addListener(fn) {
          if (typeof fn === "function") listeners.push(fn);
        }
      },
      _dispatch(msg) {
        for (const fn of listeners) {
          fn(msg);
        }
      }
    }
  };

  globalThis.Kupas = globalThis.Kupas || {};
  globalThis.Kupas.getUrl = function getUrl() {
    return fakeUrl;
  };
  globalThis.Kupas._setPreviewUrl = function _setPreviewUrl(url) {
    fakeUrl = url;
    document.dispatchEvent(new Event("yt-navigate-finish"));
  };
})();
