(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
  const TIMEOUT_MS = 15000;
  const TRANSIENT_COMMENT_REASONS = new Set(["network", "timeout", "blocked"]);
  const cache = new Map();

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
      return cache.get(videoId);
    }

    const promise = performLoad(videoId).then((res) => {
      if (!shouldCache(res) && cache.get(videoId) === promise) {
        cache.delete(videoId);
      }
      return res;
    });

    cache.set(videoId, promise);
    return promise;
  };

  function buildTimedTextUrl(baseUrl) {
    if (typeof baseUrl !== "string" || !baseUrl) return null;
    try {
      const parsed = new URL(baseUrl, "https://www.youtube.com");
      const out = new URL("https://www.youtube.com/api/timedtext");
      for (const [k, v] of parsed.searchParams.entries()) {
        out.searchParams.append(k, v);
      }
      out.searchParams.set("fmt", "json3");
      return out.toString();
    } catch {
      return null;
    }
  }

  function byteLength(str) {
    return typeof TextEncoder === "function" ? new TextEncoder().encode(str).length : str.length;
  }

  async function probeTranscriptMethod(method, url, init, parser) {
    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (!res.ok) {
        return {
          method,
          status: res.status,
          outcome: "http_error",
          bytes: 0,
          segments: 0,
          first: [],
          ms: Date.now() - start
        };
      }
      const text = await res.text();
      const bytes = byteLength(text);
      if (text.trim().length === 0) {
        return {
          method,
          status: res.status,
          outcome: "empty",
          bytes,
          segments: 0,
          first: [],
          ms: Date.now() - start
        };
      }
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        return {
          method,
          status: res.status,
          outcome: "parse_error",
          bytes,
          segments: 0,
          first: [],
          ms: Date.now() - start
        };
      }
      const segments = parser(parsed);
      if (segments.length === 0) {
        return {
          method,
          status: res.status,
          outcome: "empty",
          bytes,
          segments: 0,
          first: [],
          ms: Date.now() - start
        };
      }
      return {
        method,
        status: res.status,
        outcome: "ok",
        bytes,
        segments: segments.length,
        first: segments.slice(0, 2),
        ms: Date.now() - start
      };
    } catch (err) {
      const outcome = err && err.name === "AbortError" ? "timeout" : "network";
      return {
        method,
        status: null,
        outcome,
        bytes: 0,
        segments: 0,
        first: [],
        ms: Date.now() - start
      };
    } finally {
      clearTimeout(timer);
    }
  }

  Kupas.testTranscript = async function testTranscript(videoId) {
    const loaded = await Kupas.loadVideo(videoId);
    const watch = loaded && loaded.ok ? loaded.watch : null;
    const ytcfg = loaded && loaded.ok ? loaded.ytcfg : null;
    const picked = watch ? Kupas.pickCaptionTrack(watch.captionTracks) : null;
    const track = picked
      ? { languageCode: picked.languageCode || null, kind: picked.kind || "manual" }
      : null;

    const methods = [];
    const ttUrl = buildTimedTextUrl(picked && picked.baseUrl);
    if (!ttUrl) {
      methods.push({
        method: "timedtext",
        status: null,
        outcome: "skipped",
        reason: "no_tracks",
        bytes: 0,
        segments: 0,
        first: [],
        ms: 0
      });
    } else {
      methods.push(await probeTranscriptMethod("timedtext", ttUrl, {}, Kupas.parseTimedText));
    }

    const params = watch && watch.transcriptParams;
    if (!params) {
      for (const method of ["get_transcript", "get_transcript_omit"]) {
        methods.push({
          method,
          status: null,
          outcome: "skipped",
          reason: "no_params",
          bytes: 0,
          segments: 0,
          first: [],
          ms: 0
        });
      }
    } else {
      const gtReq = buildInnertubePost("get_transcript", ytcfg, { params });
      methods.push(
        await probeTranscriptMethod("get_transcript", gtReq.url, gtReq.init, Kupas.parseTranscriptPanel)
      );
      methods.push(
        await probeTranscriptMethod(
          "get_transcript_omit",
          gtReq.url,
          { ...gtReq.init, credentials: "omit" },
          Kupas.parseTranscriptPanel
        )
      );
    }

    return { videoId, track, methods };
  };
})();
