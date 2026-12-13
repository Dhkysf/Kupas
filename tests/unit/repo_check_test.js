"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ROOT } = require("../helpers/harness");

const SKIP_DIRS = new Set([".git", ".codegraph", "node_modules", "raw"]);
const TEXT_EXTS = new Set([".js", ".json", ".html", ".css", ".md", ".txt"]);

function walk(dir, filterExt) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, filterExt));
    } else if (!filterExt || filterExt.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

module.exports = (test, assert) => {
  test("repo: no forbidden DOM/eval APIs or non-YouTube URLs in src/", () => {
    const srcFiles = walk(path.join(ROOT, "src"), new Set([".js"]));
    assert.ok(srcFiles.length > 0, "Expected files in src/");

    const forbidden = /\b(innerHTML|outerHTML|insertAdjacentHTML|eval)\b|\bnew\s+Function\b/;
    const fetchRe = /\bfetch\s*\(/;
    const clickRe = /\.click\s*\(/;
    const storageRe = /\bchrome\.storage\b/;
    const straySelectorRe = /\.(?:querySelector|querySelectorAll|closest|matches)\s*\(\s*["'`]/;
    const urlRe = /https?:\/\/([^\s"'`<>)]+)/g;

    for (const file of srcFiles) {
      const rel = path.relative(ROOT, file).replace(/\\/g, "/");
      const text = fs.readFileSync(file, "utf8");
      assert.ok(!forbidden.test(text), `Forbidden API found in ${rel}`);
      if (rel !== "src/content/fetch.js") {
        assert.ok(!fetchRe.test(text), `fetch() is only allowed in src/content/fetch.js, found in ${rel}`);
      }
      if (rel !== "src/content/settings.js") {
        assert.ok(!storageRe.test(text), `chrome.storage is only allowed in src/content/settings.js, found in ${rel}`);
      }
      if (rel !== "src/content/transcript.js") {
        assert.ok(!clickRe.test(text), `.click() is only allowed in src/content/transcript.js, found in ${rel}`);
      } else {
        assert.ok(!straySelectorRe.test(text), `Selector literal outside SELECTORS found in ${rel}`);
      }

      for (const m of text.matchAll(urlRe)) {
        const host = m[1].split("/")[0];
        assert.equal(host, "www.youtube.com", `Disallowed URL host in ${rel}: ${m[0]}`);
      }
    }
  });

  test("repo: no local paths or emails in tracked text files", () => {
    const files = walk(ROOT, TEXT_EXTS);
    const winPathRe = /[A-Za-z]:\\[A-Za-z0-9_.-]/;
    const unixPathRe = /\/(?:Users|home)\/[A-Za-z0-9_.-]+/;
    const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

    for (const file of files) {
      const rel = path.relative(ROOT, file).replace(/\\/g, "/");
      if (rel === "tests/unit/repo_check_test.js") continue;
      if (rel.startsWith("tests/fixtures/videos/")) continue;
      const text = fs.readFileSync(file, "utf8");
      assert.ok(!winPathRe.test(text), `Windows local path found in ${rel}`);
      assert.ok(!unixPathRe.test(text), `Unix local path found in ${rel}`);
      assert.ok(!emailRe.test(text), `Email address found in ${rel}`);
    }
  });

  test("repo: manifest permissions, scripts, and preview.html script order match", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
    assert.deepEqual(manifest.permissions, ["storage"]);
    assert.deepEqual(manifest.host_permissions, ["https://www.youtube.com/*"]);
    assert.equal(manifest.minimum_chrome_version, "121");
    assert.equal(typeof manifest.background?.service_worker, "string");
    assert.ok(Array.isArray(manifest.background?.scripts), "manifest.background.scripts must be an array");
    assert.equal(manifest.background.scripts.length, 1);
    assert.equal(manifest.background.scripts[0], manifest.background.service_worker);
    assert.equal(manifest.browser_specific_settings?.gecko?.id, "kupas@dhkysf");
    assert.equal(manifest.browser_specific_settings?.gecko?.strict_min_version, "140.0");
    assert.deepEqual(manifest.browser_specific_settings?.gecko?.data_collection_permissions?.required, ["none"]);

    const scripts = [manifest.background.service_worker, ...manifest.content_scripts[0].js];
    for (const rel of scripts) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing manifest script: ${rel}`);
    }

    const preview = fs.readFileSync(path.join(ROOT, "tools", "preview.html"), "utf8");
    const previewScripts = [...preview.matchAll(/<script\s+src="\.\.\/(src\/[^"]+)"/g)].map(
      (m) => m[1]
    );
    assert.deepEqual(previewScripts, manifest.content_scripts[0].js);
  });

  test("repo: locales match and all used i18n keys exist", () => {
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, "_locales", "en", "messages.json"), "utf8"));
    const id = JSON.parse(fs.readFileSync(path.join(ROOT, "_locales", "id", "messages.json"), "utf8"));

    const enKeys = Object.keys(en).sort();
    const idKeys = Object.keys(id).sort();
    assert.deepEqual(idKeys, enKeys, "Locale keys differ between en and id");

    for (const key of enKeys) {
      assert.ok(en[key].message && en[key].description, `en.${key} missing message/description`);
      assert.ok(id[key].message && id[key].description, `id.${key} missing message/description`);
    }

    const usedKeys = new Set();
    const manifestText = fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8");
    for (const m of manifestText.matchAll(/__MSG_([a-z0-9_]+)__/g)) {
      usedKeys.add(m[1]);
    }

    for (const file of walk(path.join(ROOT, "src"), new Set([".js"]))) {
      const text = fs.readFileSync(file, "utf8");
      for (const m of text.matchAll(/(?:\bt|getMessage)\(\s*["']([a-z0-9_]+)["']\s*[,)]/g)) {
        usedKeys.add(m[1]);
      }
      for (const m of text.matchAll(/__MSG_([a-z0-9_]+)__/g)) {
        usedKeys.add(m[1]);
      }
      for (const m of text.matchAll(/["'](why_[a-z0-9_]+)["']/g)) {
        usedKeys.add(m[1]);
      }
    }

    for (const key of usedKeys) {
      assert.ok(Object.hasOwn(en, key), `Missing i18n key in en: ${key}`);
      assert.ok(Object.hasOwn(id, key), `Missing i18n key in id: ${key}`);
    }
  });

  test("repo: fixtures are within size limits, anonymised, and redacted", () => {
    const videosDir = path.join(ROOT, "tests", "fixtures", "videos");
    if (!fs.existsSync(videosDir)) return;

    const dirs = fs.readdirSync(videosDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    const piiRe = /displayName|avatar|streamingData|responseContext|"UC[0-9A-Za-z_-]{22}"|[?&]ip=/;
    const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

    for (const dir of dirs) {
      const base = path.join(videosDir, dir.name);
      const watchPath = path.join(base, "watch.json");
      const commentsPath = path.join(base, "comments.json");

      const watchStat = fs.statSync(watchPath);
      const commentsStat = fs.statSync(commentsPath);
      assert.ok(watchStat.size <= 100 * 1024, `${dir.name}/watch.json is ${watchStat.size} bytes (> 100 KB)`);
      assert.ok(commentsStat.size <= 60 * 1024, `${dir.name}/comments.json is ${commentsStat.size} bytes (> 60 KB)`);

      const watchText = fs.readFileSync(watchPath, "utf8");
      const commentsText = fs.readFileSync(commentsPath, "utf8");
      assert.ok(!piiRe.test(watchText), `Forbidden pattern in ${dir.name}/watch.json`);
      assert.ok(!piiRe.test(commentsText), `Forbidden pattern in ${dir.name}/comments.json`);
      assert.ok(!emailRe.test(watchText), `Email found in ${dir.name}/watch.json`);
      assert.ok(!emailRe.test(commentsText), `Email found in ${dir.name}/comments.json`);

      const watchObj = JSON.parse(watchText);
      if (watchObj.ytcfg?.apiKey !== null) {
        assert.equal(watchObj.ytcfg?.apiKey, "REDACTED", `${dir.name}/watch.json apiKey not REDACTED`);
      }
      if (watchObj.ytcfg?.visitorData !== null) {
        assert.equal(watchObj.ytcfg?.visitorData, "REDACTED", `${dir.name}/watch.json visitorData not REDACTED`);
      }
    }
  });

  test("repo: panel.css.js enforces [hidden] { display: none !important }", () => {
    const cssText = fs.readFileSync(path.join(ROOT, "src", "panel", "panel.css.js"), "utf8");
    assert.match(
      cssText,
      /\[hidden\]\s*\{[^}]*display\s*:\s*none\s*!important/i,
      "Expected [hidden] { display: none !important } in src/panel/panel.css.js"
    );
  });

  test("repo: manifest version is SemVer and declared icons exist with matching PNG dimensions", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
    assert.match(manifest.version, /^\d+\.\d+\.\d+$/, "manifest.version must be SemVer x.y.z");
    assert.ok(manifest.icons && typeof manifest.icons === "object", "manifest.icons missing");
    assert.deepEqual(Object.keys(manifest.icons).sort((a, b) => Number(a) - Number(b)), [
      "16",
      "32",
      "48",
      "128"
    ]);
    assert.ok(
      manifest.action && manifest.action.default_icon && typeof manifest.action.default_icon === "object",
      "manifest.action.default_icon missing"
    );
    assert.deepEqual(
      Object.keys(manifest.action.default_icon).sort((a, b) => Number(a) - Number(b)),
      ["16", "32"]
    );

    const declared = [
      ...Object.entries(manifest.icons),
      ...Object.entries(manifest.action.default_icon)
    ];
    for (const [sizeStr, relPath] of declared) {
      const full = path.join(ROOT, relPath);
      assert.ok(fs.existsSync(full), `Missing icon file: ${relPath}`);
      const buf = Buffer.alloc(24);
      const fd = fs.openSync(full, "r");
      try {
        const bytesRead = fs.readSync(fd, buf, 0, 24, 0);
        assert.equal(bytesRead, 24, `Icon too small for PNG header: ${relPath}`);
      } finally {
        fs.closeSync(fd);
      }
      assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `Invalid PNG signature: ${relPath}`);
      assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR", `Missing IHDR chunk: ${relPath}`);
      const size = Number(sizeStr);
      assert.equal(buf.readUInt32BE(16), size, `${relPath} width != ${size}`);
      assert.equal(buf.readUInt32BE(20), size, `${relPath} height != ${size}`);
    }
  });

  test("repo: PRIVACY.md exists and CHANGELOG.md has a section for manifest.version", () => {
    assert.ok(fs.existsSync(path.join(ROOT, "PRIVACY.md")), "Missing PRIVACY.md");
    const changelogPath = path.join(ROOT, "CHANGELOG.md");
    assert.ok(fs.existsSync(changelogPath), "Missing CHANGELOG.md");
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
    const changelog = fs.readFileSync(changelogPath, "utf8");
    const escaped = manifest.version.replace(/\./g, "\\.");
    assert.match(
      changelog,
      new RegExp(`^## \\[${escaped}\\]`, "m"),
      `CHANGELOG.md missing section for ${manifest.version}`
    );
  });
};
