(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  Kupas.panelCss = `
:host {
  all: initial;
  position: fixed;
  top: 56px;
  right: 0;
  bottom: 0;
  width: 380px;
  max-width: 90vw;
  z-index: 2200;
  display: none;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  --bg: #ffffff;
  --fg: #111111;
  --muted: #52525b;
  --border: #d4d4d8;
  --focus: #0b57d0;
  --btn-hover: #e4e4e7;
}

:host([data-open="true"]) {
  display: block;
}

:host([data-theme="dark"]) {
  --bg: #18181b;
  --fg: #f4f4f5;
  --muted: #a1a1aa;
  --border: #3f3f46;
  --focus: #8ab4f8;
  --btn-hover: #3f3f46;
}

.kupas-drawer {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--fg);
  border-left: 1px solid var(--border);
  box-shadow: -4px 0 16px rgba(0, 0, 0, 0.2);
}

.kupas-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.kupas-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.kupas-close {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--fg);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.kupas-close:hover {
  background: var(--btn-hover);
}

.kupas-close:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.kupas-body {
  padding: 16px;
  overflow-y: auto;
  flex: 1;
}

.kupas-message {
  margin: 0 0 8px;
}

.kupas-video-id {
  margin: 0;
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--muted);
}
`;
})();
