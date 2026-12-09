"use strict";

const { loadWithContent } = require("../helpers/harness");

function makeFakeChrome(initialStore = {}) {
  const store = { ...initialStore };
  const listeners = [];
  return {
    _store: store,
    _emit(changes, areaName = "sync") {
      for (const fn of listeners) fn(changes, areaName);
    },
    storage: {
      sync: {
        async get(key) {
          if (typeof key === "string") {
            return Object.hasOwn(store, key) ? { [key]: store[key] } : {};
          }
          return { ...store };
        },
        async set(obj) {
          Object.assign(store, obj);
        }
      },
      onChanged: {
        addListener(fn) {
          if (typeof fn === "function") listeners.push(fn);
        }
      }
    }
  };
}

module.exports = (test, assert) => {
  test("settings: returns defaults when empty and sanitizes invalid values", async () => {
    const emptyChrome = makeFakeChrome();
    const k1 = loadWithContent(["src/content/settings.js"], { chrome: emptyChrome });
    assert.deepEqual(JSON.parse(JSON.stringify(await k1.getSettings())), {
      defaultTab: "auto",
      debug: false
    });

    const badChrome = makeFakeChrome({
      "kupas.settings": { defaultTab: "data", debug: "yes", extra: 123 }
    });
    const k2 = loadWithContent(["src/content/settings.js"], { chrome: badChrome });
    assert.deepEqual(JSON.parse(JSON.stringify(await k2.getSettings())), {
      defaultTab: "auto",
      debug: false
    });
  });

  test("settings: setSettings merges patch, validates, and persists", async () => {
    const fakeChrome = makeFakeChrome();
    const Kupas = loadWithContent(["src/content/settings.js"], { chrome: fakeChrome });

    const s1 = await Kupas.setSettings({ defaultTab: "review" });
    assert.deepEqual(JSON.parse(JSON.stringify(s1)), { defaultTab: "review", debug: false });
    assert.deepEqual(JSON.parse(JSON.stringify(fakeChrome._store["kupas.settings"])), {
      defaultTab: "review",
      debug: false
    });

    const s2 = await Kupas.setSettings({ debug: true, defaultTab: "invalid" });
    assert.deepEqual(JSON.parse(JSON.stringify(s2)), { defaultTab: "auto", debug: true });
    assert.deepEqual(JSON.parse(JSON.stringify(fakeChrome._store["kupas.settings"])), {
      defaultTab: "auto",
      debug: true
    });
  });

  test("settings: onSettingsChanged fires only for sync kupas.settings and Kupas.log respects debug", async () => {
    const fakeChrome = makeFakeChrome();
    const logs = [];
    const fakeConsole = {
      log: (...args) => logs.push(args)
    };
    const Kupas = loadWithContent(["src/content/settings.js"], {
      chrome: fakeChrome,
      console: fakeConsole
    });

    const received = [];
    Kupas.onSettingsChanged((s) => received.push(s));

    Kupas.log("hidden");
    assert.equal(logs.length, 0);

    fakeChrome._emit({ "kupas.settings": { newValue: { defaultTab: "list", debug: true } } }, "local");
    assert.equal(received.length, 0);

    fakeChrome._emit({ other: { newValue: 1 } }, "sync");
    assert.equal(received.length, 0);

    fakeChrome._emit({ "kupas.settings": { newValue: { defaultTab: "list", debug: true } } }, "sync");
    assert.equal(received.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(received[0])), { defaultTab: "list", debug: true });

    Kupas.log("visible", 42);
    assert.equal(logs.length, 1);
    assert.equal(logs[0][0], "[Kupas]");
    assert.equal(logs[0][1], "visible");
    assert.equal(logs[0][2], 42);
  });
};
