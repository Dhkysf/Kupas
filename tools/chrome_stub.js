(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const lang = params.get("lang") === "id" ? "id" : "en";
  const initialVideoId = params.get("v") || "0QqQwvTf1vY";
  const delayMs = Math.max(0, Number(params.get("delay")) || 0);
  const failMode = params.get("fail") || "";
  const playabilityParam = params.get("playability");
  let failWatchUsed = false;
  let failCommentsUsed = false;
  let fakeUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(initialVideoId)}`;

  const realFetch = globalThis.fetch.bind(globalThis);
  const tokenToVideo = new Map();
  let messages = {};
  let manifestData = { version: "0.0.1" };
  const listeners = [];
  const storageData = {};
  const storageListeners = [];

  const settingsParam = params.get("settings");
  if (settingsParam) {
    try {
      storageData["kupas.settings"] = JSON.parse(settingsParam);
    } catch {
      // Ignore invalid ?settings= JSON.
    }
  }

  const ready = Promise.all([
    realFetch(`../_locales/${lang}/messages.json`)
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        messages = data || {};
      })
      .catch(() => {
        messages = {};
      }),
    realFetch("../manifest.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.version) manifestData = data;
      })
      .catch(() => {})
  ]);

  function waitDelay(signal) {
    if (delayMs <= 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
        return;
      }
      const timer = setTimeout(resolve, delayMs);
      if (signal) {
        signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          },
          { once: true }
        );
      }
    });
  }

  function buildWatchHtml(watchData, videoId) {
    const cfg = watchData.ytcfg || {};
    const ytcfgBlock = {
      INNERTUBE_API_KEY: cfg.apiKey || "PREVIEW_KEY",
      INNERTUBE_CLIENT_VERSION: cfg.clientVersion || "2.20261208.00.00",
      VISITOR_DATA: cfg.visitorData || "PREVIEW_VISITOR",
      HL: cfg.hl || lang,
      GL: cfg.gl || (lang === "id" ? "ID" : "US")
    };
    const token =
      watchData?.initialData?.contents?.twoColumnWatchNextResults?.results?.results?.contents?.find(
        (c) => c?.itemSectionRenderer?.sectionIdentifier === "comment-item-section"
      )?.itemSectionRenderer?.contents?.[0]?.continuationItemRenderer?.continuationEndpoint
        ?.continuationCommand?.token;
    if (token) tokenToVideo.set(token, videoId);

    const pr = Object.assign({}, watchData.playerResponse || {});
    if (playabilityParam) pr.playabilityStatus = { status: playabilityParam };

    return [
      "<!DOCTYPE html><html><head></head><body>",
      `<script>ytcfg.set(${JSON.stringify(ytcfgBlock)});</script>`,
      `<script>var ytInitialPlayerResponse = ${JSON.stringify(pr)};</script>`,
      `<script>var ytInitialData = ${JSON.stringify(watchData.initialData || {})};</script>`,
      "</body></html>"
    ].join("\n");
  }

  globalThis.fetch = async function stubFetch(input, init) {
    const urlStr = typeof input === "string" ? input : input && input.url ? input.url : "";
    if (urlStr.startsWith("https://www.youtube.com/watch")) {
      await waitDelay(init && init.signal);
      if (failMode === "watch" && !failWatchUsed) {
        failWatchUsed = true;
        return new Response("", { status: 503 });
      }
      const videoId = new URL(urlStr).searchParams.get("v");
      const res = await realFetch(`../tests/fixtures/videos/${videoId}/watch.json`);
      if (!res.ok) return new Response("", { status: res.status });
      const watchData = await res.json();
      return new Response(buildWatchHtml(watchData, videoId), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }

    if (urlStr.startsWith("https://www.youtube.com/youtubei/v1/next")) {
      await waitDelay(init && init.signal);
      if (failMode === "comments403" && (!init || init.credentials !== "omit")) {
        return new Response("{}", { status: 403 });
      }
      if (failMode === "comments" && !failCommentsUsed) {
        failCommentsUsed = true;
        return new Response("{}", { status: 503 });
      }
      let token = null;
      try {
        token = JSON.parse(init && init.body ? init.body : "{}").continuation || null;
      } catch {
        token = null;
      }
      const fallbackId = new URL(fakeUrl).searchParams.get("v") || initialVideoId;
      const videoId = (token && tokenToVideo.get(token)) || fallbackId;
      const res = await realFetch(`../tests/fixtures/videos/${videoId}/comments.json`);
      if (!res.ok) return new Response("{}", { status: res.status });
      const text = await res.text();
      return new Response(text, {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }

    return realFetch(input, init);
  };

  globalThis.chrome = {
    __ready: ready,
    i18n: {
      getMessage(key, subs) {
        let msg = messages[key] ? messages[key].message : "";
        if (!msg || subs === undefined) return msg;
        const list = Array.isArray(subs) ? subs : [subs];
        return msg.replace(/\$(\d+)/g, (_, n) => (list[Number(n) - 1] ?? ""));
      }
    },
    storage: {
      sync: {
        async get(key) {
          if (typeof key === "string") {
            return Object.hasOwn(storageData, key) ? { [key]: storageData[key] } : {};
          }
          return { ...storageData };
        },
        async set(obj) {
          const changes = {};
          for (const [k, v] of Object.entries(obj || {})) {
            changes[k] = { oldValue: storageData[k], newValue: v };
            storageData[k] = v;
          }
          for (const fn of storageListeners) {
            fn(changes, "sync");
          }
        }
      },
      onChanged: {
        addListener(fn) {
          if (typeof fn === "function") storageListeners.push(fn);
        }
      }
    },
    runtime: {
      id: "kupas-preview",
      getManifest() {
        return manifestData;
      },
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

  const clipboardMode = params.get("clipboard") || "";
  const stubClipboard = {
    async writeText(text) {
      if (clipboardMode === "fail") {
        throw new Error("Clipboard write failed");
      }
      globalThis.__kupasLastCopied = String(text);
    }
  };
  try {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: stubClipboard
    });
  } catch {
    // Ignore if navigator.clipboard is non-configurable.
  }
})();
