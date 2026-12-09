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
    const urlRe = /https?:\/\/([^\s"'`<>)]+)/g;

    for (const file of srcFiles) {
      const rel = path.relative(ROOT, file);
      const text = fs.readFileSync(file, "utf8");
      assert.ok(!forbidden.test(text), `Forbidden API found in ${rel}`);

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
      for (const m of text.matchAll(/(?:\bt|getMessage)\(\s*["']([a-z0-9_]+)["']\s*\)/g)) {
        usedKeys.add(m[1]);
      }
      for (const m of text.matchAll(/__MSG_([a-z0-9_]+)__/g)) {
        usedKeys.add(m[1]);
      }
    }

    for (const key of usedKeys) {
      assert.ok(Object.hasOwn(en, key), `Missing i18n key in en: ${key}`);
      assert.ok(Object.hasOwn(id, key), `Missing i18n key in id: ${key}`);
    }
  });
};
