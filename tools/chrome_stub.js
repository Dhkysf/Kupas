(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const lang = params.get("lang") === "id" ? "id" : "en";
  const initialVideoId = params.get("v") || "0QqQwvTf1vY";
  const delayMs = Math.max(0, Number(params.get("delay")) || 0);
  const failMode = params.get("fail") || "";
  const transcriptMode = params.get("transcript") || "";
  let failWatchUsed = false;
  let failCommentsUsed = false;
  let fakeUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(initialVideoId)}`;

  const realFetch = globalThis.fetch.bind(globalThis);
  const tokenToVideo = new Map();
  let messages = {};
  const listeners = [];

  const ready = realFetch(`../_locales/${lang}/messages.json`)
    .then((res) => (res.ok ? res.json() : {}))
    .then((data) => {
      messages = data || {};
    })
    .catch(() => {
      messages = {};
    });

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

    return [
      "<!DOCTYPE html><html><head></head><body>",
      `<script>ytcfg.set(${JSON.stringify(ytcfgBlock)});</script>`,
      `<script>var ytInitialPlayerResponse = ${JSON.stringify(watchData.playerResponse || {})};</script>`,
      `<script>var ytInitialData = ${JSON.stringify(watchData.initialData || {})};</script>`,
      "</body></html>"
    ].join("\n");
  }

  const SAMPLE_TIMEDTEXT = {
    events: [
      { tStartMs: 0, segs: [{ utf8: "Sample intro\nline" }] },
      { tStartMs: 12000, segs: [{ utf8: "Second sample segment" }] },
      { tStartMs: 25000, segs: [{ utf8: "Third sample segment" }] },
      { tStartMs: 41000, segs: [{ utf8: "Fourth sample segment" }] }
    ]
  };

  const SAMPLE_TRANSCRIPT_PANEL = {
    actions: [
      {
        updateEngagementPanelAction: {
          content: {
            transcriptRenderer: {
              content: {
                transcriptSearchPanelRenderer: {
                  body: {
                    transcriptSegmentListRenderer: {
                      initialSegments: [
                        { transcriptSegmentRenderer: { startMs: "0", snippet: { runs: [{ text: "Panel sample one" }] } } },
                        { transcriptSegmentRenderer: { startMs: "15000", snippet: { runs: [{ text: "Panel sample two" }] } } },
                        { transcriptSegmentRenderer: { startMs: "30000", snippet: { runs: [{ text: "Panel sample three" }] } } },
                        { transcriptSegmentRenderer: { startMs: "45000", snippet: { runs: [{ text: "Panel sample four" }] } } }
                      ]
                    }
                  }
                }
              }
            }
          }
        }
      }
    ]
  };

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

    if (
      urlStr.startsWith("https://www.youtube.com/api/timedtext") ||
      urlStr.startsWith("https://www.youtube.com/youtubei/v1/get_transcript")
    ) {
      await waitDelay(init && init.signal);
      if (transcriptMode === "timeout") {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      }
      if (transcriptMode === "http403") {
        return new Response("", { status: 403 });
      }
      const isTimedText = urlStr.startsWith("https://www.youtube.com/api/timedtext");
      if (transcriptMode === "empty") {
        return new Response(isTimedText ? "" : "{}", {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" }
        });
      }
      const payload = isTimedText ? SAMPLE_TIMEDTEXT : SAMPLE_TRANSCRIPT_PANEL;
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }

    return realFetch(input, init);
  };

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
