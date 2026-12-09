(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});
  const STORAGE_KEY = "kupas.settings";
  const VALID_TABS = new Set(["auto", "overview", "recipe", "list", "review"]);
  const DEFAULTS = { defaultTab: "auto", debug: false };

  let cached = { ...DEFAULTS };
  const listeners = [];

  function normalize(raw) {
    const obj = raw && typeof raw === "object" ? raw : {};
    return {
      defaultTab: VALID_TABS.has(obj.defaultTab) ? obj.defaultTab : DEFAULTS.defaultTab,
      debug: obj.debug === true
    };
  }

  Kupas.getSettings = async function getSettings() {
    try {
      if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.sync) {
        return { ...cached };
      }
      const res = await chrome.storage.sync.get(STORAGE_KEY);
      cached = normalize(res && res[STORAGE_KEY]);
      return { ...cached };
    } catch {
      return { ...cached };
    }
  };

  Kupas.setSettings = async function setSettings(patch) {
    const current = await Kupas.getSettings();
    const p = patch && typeof patch === "object" ? patch : {};
    const merged = {
      defaultTab: Object.hasOwn(p, "defaultTab") ? p.defaultTab : current.defaultTab,
      debug: Object.hasOwn(p, "debug") ? p.debug : current.debug
    };
    const next = normalize(merged);
    cached = next;
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
        await chrome.storage.sync.set({ [STORAGE_KEY]: next });
      }
    } catch {
      // Ignore storage write errors.
    }
    return { ...next };
  };

  Kupas.onSettingsChanged = function onSettingsChanged(fn) {
    if (typeof fn === "function") listeners.push(fn);
  };

  Kupas.log = function log(...args) {
    if (cached.debug) {
      console.log("[Kupas]", ...args);
    }
  };

  try {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== "sync" || !changes || !Object.hasOwn(changes, STORAGE_KEY)) return;
        cached = normalize(changes[STORAGE_KEY].newValue);
        for (const fn of listeners) {
          try {
            fn({ ...cached });
          } catch {
            // Never break listeners.
          }
        }
      });
    }
  } catch {
    // Ignore if storage.onChanged is unavailable.
  }
})();
