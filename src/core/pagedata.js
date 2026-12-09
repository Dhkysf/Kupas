(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  function decodeJsonAt(str, startIdx) {
    let i = startIdx;
    while (i < str.length && /\s/.test(str[i])) i += 1;
    const open = str[i];
    if (open !== "{" && open !== "[") return null;

    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let j = i; j < str.length; j += 1) {
      const ch = str[j];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === "\"") {
          inString = false;
        }
        continue;
      }

      if (ch === "\"") {
        inString = true;
      } else if (ch === "{" || ch === "[") {
        depth += 1;
      } else if (ch === "}" || ch === "]") {
        depth -= 1;
        if (depth === 0) {
          try {
            return JSON.parse(str.slice(i, j + 1));
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  Kupas.extractJsonVar = function extractJsonVar(html, name) {
    if (typeof html !== "string" || typeof name !== "string" || !name) return null;
    const escapedName = escapeRegex(name);
    const re = new RegExp(
      `(?:var\\s+${escapedName}|window\\[\\s*["']${escapedName}["']\\s*\\])\\s*=`,
      "g"
    );
    let m;
    while ((m = re.exec(html)) !== null) {
      const parsed = decodeJsonAt(html, m.index + m[0].length);
      if (parsed !== null) return parsed;
    }
    return null;
  };

  function pickString(val) {
    return typeof val === "string" && val.length > 0 ? val : null;
  }

  Kupas.extractYtcfg = function extractYtcfg(html) {
    const out = {
      apiKey: null,
      clientVersion: null,
      visitorData: null,
      hl: null,
      gl: null
    };
    if (typeof html !== "string" || !html) return out;

    const re = /ytcfg\.set\s*\(/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      const obj = decodeJsonAt(html, m.index + m[0].length);
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) continue;

      const client = obj.INNERTUBE_CONTEXT && obj.INNERTUBE_CONTEXT.client;
      out.apiKey = pickString(obj.INNERTUBE_API_KEY) || out.apiKey;
      out.clientVersion =
        pickString(obj.INNERTUBE_CLIENT_VERSION) ||
        pickString(client && client.clientVersion) ||
        out.clientVersion;
      out.visitorData =
        pickString(obj.VISITOR_DATA) ||
        pickString(client && client.visitorData) ||
        out.visitorData;
      out.hl = pickString(obj.HL) || pickString(client && client.hl) || out.hl;
      out.gl = pickString(obj.GL) || pickString(client && client.gl) || out.gl;
    }
    return out;
  };
})();
