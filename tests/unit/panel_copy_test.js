"use strict";

const { loadWithContent } = require("../helpers/harness");

function makeFakeEnv({ writeText, execResult = true, execThrows = false } = {}) {
  const children = [];
  const execCalls = [];

  const container = {
    appendChild(el) {
      el.isConnected = true;
      children.push(el);
    }
  };

  const document = {
    createElement(tag) {
      const el = {
        tagName: tag.toUpperCase(),
        style: {},
        attrs: {},
        isConnected: false,
        focused: false,
        selected: false,
        setAttribute(k, v) {
          this.attrs[k] = v;
        },
        focus() {
          this.focused = true;
        },
        select() {
          this.selected = true;
        },
        remove() {
          this.isConnected = false;
          const idx = children.indexOf(this);
          if (idx >= 0) children.splice(idx, 1);
        }
      };
      return el;
    },
    execCommand(cmd) {
      execCalls.push(cmd);
      if (execThrows) throw new Error("execCommand failed");
      return execResult;
    }
  };

  const navigator = writeText ? { clipboard: { writeText } } : {};
  const Kupas = loadWithContent(["src/panel/panel.js"], {
    navigator,
    document,
    chrome: { i18n: { getMessage: (k) => k } }
  });

  return { Kupas, container, children, execCalls };
}

module.exports = (test, assert) => {
  test("panel.copyText: uses navigator.clipboard.writeText when available", async () => {
    const written = [];
    const { Kupas, container, execCalls } = makeFakeEnv({
      writeText: async (text) => {
        written.push(text);
      }
    });

    await Kupas.panel.copyText("hello", container);
    assert.deepEqual(written, ["hello"]);
    assert.deepEqual(execCalls, []);
  });

  test("panel.copyText: falls back to textarea + execCommand when clipboard.writeText rejects", async () => {
    const { Kupas, container, children, execCalls } = makeFakeEnv({
      writeText: async () => {
        throw new Error("NotAllowedError");
      },
      execResult: true
    });

    await Kupas.panel.copyText("hello", container);
    assert.deepEqual(execCalls, ["copy"]);
    assert.equal(children.length, 0, "Textarea must be removed after copy");
  });

  test("panel.copyText: rejects and cleans up textarea when both clipboard and execCommand fail", async () => {
    const { Kupas, container, children, execCalls } = makeFakeEnv({
      writeText: async () => {
        throw new Error("NotAllowedError");
      },
      execResult: false
    });

    await assert.rejects(() => Kupas.panel.copyText("hello", container), /Copy failed/);
    assert.deepEqual(execCalls, ["copy"]);
    assert.equal(children.length, 0, "Textarea must be removed even on failure");
  });
};
