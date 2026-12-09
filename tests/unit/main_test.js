"use strict";

const { loadWithContent } = require("../helpers/harness");

const WATCH_A = "https://www.youtube.com/watch?v=aaaaaaaaaaa";
const WATCH_B = "https://www.youtube.com/watch?v=bbbbbbbbbbb";
const HOME_URL = "https://www.youtube.com/";

function setup(initialUrl = WATCH_A) {
  const listeners = {};
  let msgFn = null;
  const loads = [];
  const location = { href: initialUrl };

  const panel = {
    open: false,
    calls: [],
    isOpen() {
      return panel.open;
    },
    toggle(state) {
      panel.open = !panel.open;
      panel.calls.push(["toggle", state]);
    },
    close() {
      panel.open = false;
      panel.calls.push(["close"]);
    },
    render(state) {
      panel.calls.push(["render", state]);
    },
    setSettings(settings) {
      panel.calls.push(["settings", settings]);
    }
  };

  const fakeKupas = {
    panel,
    loadVideo(id, opts) {
      let resolve;
      const promise = new Promise((r) => {
        resolve = r;
      });
      loads.push({ id, opts, resolve });
      return promise;
    },
    getSettings: () => Promise.resolve({}),
    onSettingsChanged: () => {},
    log: () => {}
  };

  const chrome = {
    runtime: {
      id: "ext-id",
      onMessage: {
        addListener(fn) {
          msgFn = fn;
        }
      }
    }
  };

  const Kupas = loadWithContent(["src/content/main.js"], {
    Kupas: fakeKupas,
    location,
    document: {
      addEventListener(type, fn) {
        listeners[type] = fn;
      }
    },
    window: {
      addEventListener(type, fn) {
        listeners[type] = fn;
      }
    },
    chrome
  });

  return {
    Kupas,
    panel,
    loads,
    chrome,
    nav(url) {
      location.href = url;
      listeners["yt-navigate-finish"]();
    },
    toggle() {
      msgFn({ type: "kupas:toggle" });
    },
    flush: () => new Promise((r) => setImmediate(r))
  };
}

module.exports = (test, assert) => {
  test("main: no load before the drawer opens", () => {
    const ctx = setup(WATCH_A);
    assert.equal(ctx.loads.length, 0);
    ctx.nav(WATCH_B);
    assert.equal(ctx.loads.length, 0);
  });

  test("main: toggle on a watch page triggers one loadVideo and renders loading", () => {
    const ctx = setup(WATCH_A);
    ctx.toggle();
    assert.equal(ctx.loads.length, 1);
    assert.equal(ctx.loads[0].id, "aaaaaaaaaaa");
    assert.equal(ctx.loads[0].opts.refresh, false);
    const renders = ctx.panel.calls.filter(([kind]) => kind === "render");
    assert.equal(renders.length, 1);
    assert.equal(renders[0][1].status, "loading");
    assert.equal(renders[0][1].videoId, "aaaaaaaaaaa");
  });

  test("main: navigation while closed triggers no load", () => {
    const ctx = setup(WATCH_A);
    ctx.toggle();
    assert.equal(ctx.loads.length, 1);
    ctx.toggle(); // close
    assert.equal(ctx.panel.isOpen(), false);
    ctx.nav(WATCH_B);
    assert.equal(ctx.loads.length, 1);
  });

  test("main: navigation while open triggers one load for the new ID", () => {
    const ctx = setup(WATCH_A);
    ctx.toggle();
    assert.equal(ctx.loads.length, 1);
    ctx.nav(WATCH_B);
    assert.equal(ctx.loads.length, 2);
    assert.equal(ctx.loads[1].id, "bbbbbbbbbbb");
  });

  test("main: slow result for video A arriving after switching to video B is not rendered", async () => {
    const ctx = setup(WATCH_A);
    ctx.toggle();
    ctx.nav(WATCH_B);

    ctx.loads[1].resolve({ ok: true, watch: {}, comments: {} });
    await ctx.flush();
    ctx.loads[0].resolve({ ok: true, watch: {}, comments: {} });
    await ctx.flush();

    const dataRenders = ctx.panel.calls
      .filter(([kind, s]) => kind === "render" && s.status === "data")
      .map(([, s]) => s);
    assert.equal(dataRenders.length, 1);
    assert.equal(dataRenders[0].videoId, "bbbbbbbbbbb");

    // Also verify resolving A first after switching to B does not render A.
    const ctx2 = setup(WATCH_A);
    ctx2.toggle();
    ctx2.nav(WATCH_B);
    ctx2.loads[0].resolve({ ok: true, watch: {}, comments: {} });
    await ctx2.flush();
    const dataRenders2 = ctx2.panel.calls.filter(([kind, s]) => kind === "render" && s.status === "data");
    assert.equal(dataRenders2.length, 0);
  });

  test("main: Refresh passes { refresh: true } and preserveTab: true", async () => {
    const ctx = setup(WATCH_A);
    ctx.toggle();
    const loadingRender = ctx.panel.calls.find(([kind, s]) => kind === "render" && s.status === "loading");
    loadingRender[1].onRefresh();

    assert.equal(ctx.loads.length, 2);
    assert.equal(ctx.loads[1].opts.refresh, true);

    ctx.loads[1].resolve({ ok: true, watch: {}, comments: {} });
    await ctx.flush();
    const dataRender = ctx.panel.calls.find(([kind, s]) => kind === "render" && s.status === "data");
    assert.equal(dataRender[1].preserveTab, true);
  });

  test("main: toggle on a non-watch page renders empty state with no load", () => {
    const ctx = setup(HOME_URL);
    ctx.toggle();
    assert.equal(ctx.loads.length, 0);
    const toggleCall = ctx.panel.calls.find(([kind]) => kind === "toggle");
    assert.ok(toggleCall);
    assert.equal(toggleCall[1].status, "empty");
  });

  test("main: after chrome.runtime.id disappears nothing runs", async () => {
    const ctx = setup(WATCH_A);
    ctx.toggle();
    assert.equal(ctx.loads.length, 1);

    delete ctx.chrome.runtime.id;
    ctx.loads[0].resolve({ ok: true, watch: {}, comments: {} });
    await ctx.flush();

    const dataRenders = ctx.panel.calls.filter(([kind, s]) => kind === "render" && s.status === "data");
    assert.equal(dataRenders.length, 0);

    const callsBefore = ctx.panel.calls.length;
    ctx.toggle();
    ctx.nav(WATCH_B);
    assert.equal(ctx.loads.length, 1);
    assert.equal(ctx.panel.calls.length, callsBefore);
  });
};
