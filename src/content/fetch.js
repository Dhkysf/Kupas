(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
  const TIMEOUT_MS = 15000;
  const TRANSIENT_COMMENT_REASONS = new Set(["network", "timeout", "blocked"]);
  const MAX_CACHE = 30;
  const cache = new Map();
  const inFlight = new Set();

  function trimCache() {
    if (cache.size <= MAX_CACHE) return;
    for (const [key, val] of cache) {
      if (cache.size <= MAX_CACHE) break;
      if (!inFlight.has(val)) cache.delete(key);
    }
  }

  function touchCache(videoId, promise) {
    cache.delete(videoId);
    cache.set(videoId, promise);
    trimCache();
  }

  function shouldCache(res) {
    if (!res || !res.ok) return false;
    if (res.comments && !res.comments.ok && TRANSIENT_COMMENT_REASONS.has(res.comments.reason)) {
      return false;
    }
    return true;
  }

  function isBlockedStatus(status) {
    return status === 401 || status === 403 || status === 429;
  }

  async function fetchWithTimeout(url, init, readAs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (!res.ok) {
        return { ok: false, status: res.status };
      }
      try {
        const data = readAs === "json" ? await res.json() : await res.text();
        return { ok: true, data };
      } catch (err) {
        if (err && err.name === "AbortError") return { ok: false, kind: "timeout" };
        return { ok: false, kind: "parse_error" };
      }
    } catch (err) {
      if (err && err.name === "AbortError") return { ok: false, kind: "timeout" };
      return { ok: false, kind: "network" };
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchWatch(videoId) {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    let res = await fetchWithTimeout(url, {}, "text");
    if (!res.ok && res.kind === "network") {
      res = await fetchWithTimeout(url, {}, "text");
    }

    if (!res.ok) {
      if (res.kind) return { ok: false, reason: res.kind };
      return { ok: false, reason: isBlockedStatus(res.status) ? "blocked" : "network" };
    }

    const html = res.data;
    const initialData = Kupas.extractJsonVar(html, "ytInitialData");
    const playerResponse = Kupas.extractJsonVar(html, "ytInitialPlayerResponse");
    const ytcfg = Kupas.extractYtcfg(html);
    const watch = Kupas.parseWatch({ initialData, playerResponse, ytcfg });

    if (!watch.ok) {
      return { ok: false, reason: watch.reason || "parse_error" };
    }
    if (watch.videoId && watch.videoId !== videoId) {
      return { ok: false, reason: "mismatch" };
    }
    return { ok: true, watch, ytcfg };
  }

  function buildInnertubePost(endpointPath, ytcfg, payload) {
    const url = new URL(`https://www.youtube.com/youtubei/v1/${endpointPath}?prettyPrint=false`);
    if (ytcfg && ytcfg.apiKey) {
      url.searchParams.set("key", ytcfg.apiKey);
    }

    const headers = {
      "Content-Type": "application/json",
      "X-YouTube-Client-Name": "1"
    };
    if (ytcfg && ytcfg.clientVersion) {
      headers["X-YouTube-Client-Version"] = ytcfg.clientVersion;
    }

    const client = {
      clientName: "WEB",
      clientVersion: (ytcfg && ytcfg.clientVersion) || "2.20261208.00.00"
    };
    if (ytcfg && ytcfg.hl) client.hl = ytcfg.hl;
    if (ytcfg && ytcfg.gl) client.gl = ytcfg.gl;
    if (ytcfg && ytcfg.visitorData) client.visitorData = ytcfg.visitorData;

    return {
      url: url.toString(),
      init: {
        method: "POST",
        headers,
        body: JSON.stringify({ context: { client }, ...payload })
      }
    };
  }

  async function fetchComments(token, ytcfg) {
    if (!token) {
      return { ok: false, reason: "no_comments", comments: [] };
    }

    const req = buildInnertubePost("next", ytcfg, { continuation: token });

    let res = await fetchWithTimeout(req.url, req.init, "json");
    if (!res.ok && (res.status === 401 || res.status === 403)) {
      res = await fetchWithTimeout(req.url, { ...req.init, credentials: "omit" }, "json");
    } else if (!res.ok && res.kind === "network") {
      res = await fetchWithTimeout(req.url, req.init, "json");
    }

    if (!res.ok) {
      const reason = res.kind
        ? res.kind
        : isBlockedStatus(res.status)
          ? "blocked"
          : "network";
      return { ok: false, reason, comments: [] };
    }

    return Kupas.parseComments(res.data);
  }

  async function performLoad(videoId) {
    const watchRes = await fetchWatch(videoId);
    if (!watchRes.ok) {
      return { ok: false, videoId, reason: watchRes.reason };
    }
    const comments = await fetchComments(watchRes.watch.commentsToken, watchRes.ytcfg);
    return { ok: true, videoId, watch: watchRes.watch, comments, ytcfg: watchRes.ytcfg };
  }

  Kupas.loadVideo = function loadVideo(videoId, options) {
    if (typeof videoId !== "string" || !VIDEO_ID_RE.test(videoId)) {
      return Promise.resolve({ ok: false, videoId, reason: "parse_error" });
    }
    const refresh = Boolean(options && options.refresh);
    if (!refresh && cache.has(videoId)) {
      const hit = cache.get(videoId);
      touchCache(videoId, hit);
      return hit;
    }

    const promise = performLoad(videoId)
      .then((res) => {
        if (!shouldCache(res) && cache.get(videoId) === promise) {
          cache.delete(videoId);
        }
        return res;
      })
      .finally(() => {
        inFlight.delete(promise);
        trimCache();
      });

    inFlight.add(promise);
    touchCache(videoId, promise);
    return promise;
  };
})();
