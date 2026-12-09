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

  Kupas.textOf = function textOf(node) {
    if (typeof node === "string") return node;
    if (!node || typeof node !== "object") return "";
    if (typeof node.simpleText === "string") return node.simpleText;
    if (Array.isArray(node.runs)) {
      return node.runs.map((r) => (r && typeof r.text === "string" ? r.text : "")).join("");
    }
    if (typeof node.content === "string") return node.content;
    return "";
  };

  Kupas._walk = function walk(root, key) {
    const found = [];
    if (!root || typeof root !== "object") return found;
    const seen = new Set();
    const stack = [root];

    while (stack.length > 0) {
      const cur = stack.pop();
      if (!cur || typeof cur !== "object" || seen.has(cur)) continue;
      seen.add(cur);

      if (Array.isArray(cur)) {
        for (let i = cur.length - 1; i >= 0; i -= 1) stack.push(cur[i]);
        continue;
      }

      if (Object.hasOwn(cur, key) && cur[key] !== undefined) {
        found.push(cur[key]);
      }

      const keys = Object.keys(cur);
      for (let i = keys.length - 1; i >= 0; i -= 1) {
        const val = cur[keys[i]];
        if (val && typeof val === "object") stack.push(val);
      }
    }
    return found;
  };

  function parseTimeText(str) {
    if (typeof str !== "string") return null;
    const parts = str.trim().split(":");
    if (parts.length !== 2 && parts.length !== 3) return null;
    const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
    if (nums.some((n) => !Number.isFinite(n))) return null;
    if (nums.length === 2) return nums[0] * 60 + nums[1];
    return nums[0] * 3600 + nums[1] * 60 + nums[2];
  }

  function nonEmpty(str) {
    return typeof str === "string" && str.trim().length > 0 ? str : null;
  }

  function extractChapters(initialData) {
    const out = [];
    const bar =
      initialData?.playerOverlays?.playerOverlayRenderer?.decoratedPlayerBarRenderer
        ?.decoratedPlayerBarRenderer?.playerBar?.multiMarkersPlayerBarRenderer ||
      Kupas._walk(initialData, "multiMarkersPlayerBarRenderer")[0];

    const markersMap = Array.isArray(bar?.markersMap) ? bar.markersMap : [];
    for (const entry of markersMap) {
      if (!entry || entry.key === "AUTO_CHAPTERS") continue;
      const chapters = entry.value?.chapters;
      if (!Array.isArray(chapters)) continue;
      for (const item of chapters) {
        const cr = item?.chapterRenderer;
        if (!cr) continue;
        const ms = Number(cr.timeRangeStartMillis);
        const t = Number.isFinite(ms) ? Math.floor(ms / 1000) : NaN;
        const title = Kupas.textOf(cr.title).trim();
        if (Number.isFinite(t) && t >= 0 && title) {
          out.push({ t, title, source: "chapter" });
        }
      }
    }

    if (out.length === 0) {
      const panels = initialData?.engagementPanels || initialData;
      const autoItems = Kupas._walk(panels, "macroMarkersListItemRenderer");
      for (const item of autoItems) {
        if (!item || typeof item !== "object") continue;
        const startSec = Number(item.startTimeSeconds);
        const t =
          Number.isFinite(startSec) && startSec >= 0
            ? Math.floor(startSec)
            : parseTimeText(Kupas.textOf(item.timeDescription));
        const title = Kupas.textOf(item.title).trim();
        if (Number.isFinite(t) && t >= 0 && title) {
          out.push({ t, title, source: "auto_chapter" });
        }
      }
    }

    out.sort((a, b) => a.t - b.t);
    const seen = new Set();
    return out.filter((c) => {
      const k = `${c.t}\0${c.title}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function extractCommentsToken(initialData, resultsContents) {
    const fromResults = resultsContents.find(
      (c) => c?.itemSectionRenderer?.sectionIdentifier === "comment-item-section"
    )?.itemSectionRenderer;

    const section =
      fromResults ||
      Kupas._walk(initialData, "itemSectionRenderer").find(
        (s) => s?.sectionIdentifier === "comment-item-section"
      );

    if (!section) return null;
    const cmds = Kupas._walk(section, "continuationCommand");
    for (const cmd of cmds) {
      if (typeof cmd?.token === "string" && cmd.token) return cmd.token;
    }
    return null;
  }

  Kupas.parseWatch = function parseWatch(input) {
    try {
      if (!input || typeof input !== "object" || (!input.initialData && !input.playerResponse)) {
        return { ok: false, reason: "parse_error" };
      }

      const initialData = input.initialData || {};
      const playerResponse = input.playerResponse || {};
      const playability = nonEmpty(playerResponse?.playabilityStatus?.status);
      const videoDetails = playerResponse?.videoDetails || null;

      const resultsContents =
        initialData?.contents?.twoColumnWatchNextResults?.results?.results?.contents;
      const contents = Array.isArray(resultsContents) ? resultsContents : [];

      const primaryInfo =
        contents.find((c) => c?.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer ||
        Kupas._walk(initialData, "videoPrimaryInfoRenderer")[0] ||
        null;

      const secondaryInfo =
        contents.find((c) => c?.videoSecondaryInfoRenderer)?.videoSecondaryInfoRenderer ||
        Kupas._walk(initialData, "videoSecondaryInfoRenderer")[0] ||
        null;

      const videoId =
        nonEmpty(videoDetails?.videoId) ||
        nonEmpty(initialData?.currentVideoEndpoint?.watchEndpoint?.videoId);

      const title =
        nonEmpty(videoDetails?.title) || nonEmpty(Kupas.textOf(primaryInfo?.title));

      const channel =
        nonEmpty(videoDetails?.author) ||
        nonEmpty(Kupas.textOf(secondaryInfo?.owner?.videoOwnerRenderer?.title)) ||
        nonEmpty(Kupas.textOf(Kupas._walk(initialData, "videoOwnerRenderer")[0]?.title));

      const isLive = videoDetails?.isLive === true;
      const isUpcoming = videoDetails?.isUpcoming === true;
      const rawLen = videoDetails?.lengthSeconds;
      const numLen = rawLen != null && rawLen !== "" ? Number(rawLen) : NaN;
      const lengthSeconds =
        !isLive && !isUpcoming && Number.isFinite(numLen) && numLen > 0 ? numLen : null;

      let description = null;
      if (typeof videoDetails?.shortDescription === "string") {
        description = videoDetails.shortDescription;
      } else {
        const descText =
          Kupas.textOf(secondaryInfo?.attributedDescription) ||
          Kupas.textOf(secondaryInfo?.description);
        description = descText || null;
      }

      const chapters = extractChapters(initialData);

      const rawTracks =
        playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      const captionTracks = Array.isArray(rawTracks)
        ? rawTracks.map((tr) => ({
            languageCode: nonEmpty(tr?.languageCode),
            kind: tr?.kind === "asr" ? "asr" : "manual",
            name: nonEmpty(Kupas.textOf(tr?.name)),
            baseUrl: typeof tr?.baseUrl === "string" ? tr.baseUrl : null
          }))
        : [];

      const transcriptEndpoints = Kupas._walk(
        initialData?.engagementPanels || initialData,
        "getTranscriptEndpoint"
      );
      const transcriptParams =
        transcriptEndpoints.map((ep) => nonEmpty(ep?.params)).find(Boolean) || null;

      const commentsToken = extractCommentsToken(initialData, contents);

      return {
        ok: true,
        videoId,
        title,
        channel,
        lengthSeconds,
        isLive,
        playability,
        description,
        chapters,
        captionTracks,
        transcriptParams,
        commentsToken
      };
    } catch {
      return { ok: false, reason: "parse_error" };
    }
  };
})();
