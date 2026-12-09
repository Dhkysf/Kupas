"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..", "..");

function forbid(name) {
  return {
    enumerable: false,
    configurable: false,
    get() {
      throw new Error(`src/core/ must not access ${name}`);
    }
  };
}

function loadCore() {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  const scripts = manifest.content_scripts[0].js.filter((p) => p.startsWith("src/core/"));

  const context = {
    URL,
    URLSearchParams,
    console,
    globalThis: null
  };
  context.globalThis = context;

  Object.defineProperties(context, {
    document: forbid("document"),
    window: forbid("window"),
    chrome: forbid("chrome")
  });

  vm.createContext(context);

  for (const rel of scripts) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    vm.runInContext(code, context, { filename: rel });
  }

  return context.Kupas;
}

function loadWithContent(extraRelPaths, globals = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  const coreScripts = manifest.content_scripts[0].js.filter((p) => p.startsWith("src/core/"));

  const context = {
    URL,
    URLSearchParams,
    console,
    AbortController,
    setTimeout,
    clearTimeout,
    ...globals,
    globalThis: null
  };
  context.globalThis = context;

  vm.createContext(context);

  for (const rel of [...coreScripts, ...extraRelPaths]) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    vm.runInContext(code, context, { filename: rel });
  }

  return context.Kupas;
}

module.exports = { loadCore, loadWithContent, ROOT };
