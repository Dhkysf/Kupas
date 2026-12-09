(function () {
  "use strict";

  const Kupas = (globalThis.Kupas = globalThis.Kupas || {});

  Kupas.panelCss = `
[hidden] {
  display: none !important;
}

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
  --surface: #f4f4f5;
  --focus: #0b57d0;
  --btn-hover: #e4e4e7;
  --chip-bg: #e4e4e7;
  --chip-fg: #18181b;
  --banner-bg: #eff6ff;
  --banner-fg: #1e3a8a;
  --error-bg: #fef2f2;
  --error-fg: #991b1b;
}

:host([data-open="true"]) {
  display: block;
}

:host([data-theme="dark"]) {
  --bg: #18181b;
  --fg: #f4f4f5;
  --muted: #a1a1aa;
  --border: #3f3f46;
  --surface: #27272a;
  --focus: #8ab4f8;
  --btn-hover: #3f3f46;
  --chip-bg: #3f3f46;
  --chip-fg: #f4f4f5;
  --banner-bg: #172554;
  --banner-fg: #bfdbfe;
  --error-bg: #450a0a;
  --error-fg: #fecaca;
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
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.kupas-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.kupas-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.kupas-icon-btn {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--fg);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.kupas-icon-btn:hover:not(:disabled) {
  background: var(--btn-hover);
}

.kupas-icon-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.kupas-copy-btn {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: transparent;
  color: var(--fg);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.kupas-copy-btn:hover:not(:disabled) {
  background: var(--btn-hover);
}

.kupas-copy-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.kupas-icon-btn:focus-visible,
.kupas-copy-btn:focus-visible,
.kupas-btn:focus-visible,
.kupas-link-btn:focus-visible,
.kupas-tab:focus-visible,
.kupas-time-btn:focus-visible,
.kupas-tabpanel:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.kupas-video-bar {
  padding: 8px 16px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
  min-width: 0;
}

.kupas-video-bar-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kupas-video-bar-channel {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kupas-tabs {
  display: flex;
  gap: 4px;
  padding: 6px 16px 0;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.kupas-tab {
  padding: 6px 8px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.kupas-tab:hover {
  color: var(--fg);
}

.kupas-tab[aria-selected="true"] {
  color: var(--fg);
  border-bottom-color: var(--focus);
}

.kupas-tab.is-muted {
  font-weight: 400;
  opacity: 0.78;
}

.kupas-tab.is-muted:hover,
.kupas-tab.is-muted[aria-selected="true"] {
  font-weight: 600;
  opacity: 1;
}

.kupas-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.kupas-status {
  margin: 0;
  padding: 6px 16px;
  font-size: 12px;
  color: var(--muted);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.kupas-status:empty {
  display: none;
}

.kupas-body {
  padding: 12px 16px 24px;
  overflow-y: auto;
  overflow-x: hidden;
  flex: 1;
}

.kupas-message {
  margin: 0 0 8px;
}

.kupas-banner {
  margin: 0 0 12px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--banner-bg);
  color: var(--banner-fg);
  font-size: 12px;
}

.kupas-error-box {
  padding: 12px;
  border-radius: 8px;
  background: var(--error-bg);
  color: var(--error-fg);
}

.kupas-btn {
  margin-top: 8px;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font-size: 13px;
  cursor: pointer;
}

.kupas-btn:hover:not(:disabled) {
  background: var(--btn-hover);
}

.kupas-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.kupas-section {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.kupas-section:last-child {
  border-bottom: 0;
}

.kupas-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--muted);
}

.kupas-group-title {
  margin: 10px 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--fg);
}

.kupas-step-num {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  flex-shrink: 0;
}

.kupas-video-title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
}

.kupas-meta {
  margin: 2px 0;
  font-size: 13px;
  color: var(--muted);
}

.kupas-desc {
  margin: 0;
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-word;
}

.kupas-desc.is-collapsed {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 12;
  overflow: hidden;
}

.kupas-link-btn {
  display: block;
  margin-top: 8px;
  padding: 4px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--fg);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.kupas-link-btn:hover {
  background: var(--btn-hover);
}

.kupas-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kupas-chapter-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
}

.kupas-time {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--muted);
  flex-shrink: 0;
}

.kupas-chapter-title {
  flex: 1;
  min-width: 0;
  word-break: break-word;
}

.kupas-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 4px;
}

.kupas-chip {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--chip-bg);
  color: var(--chip-fg);
  font-size: 11px;
  font-weight: 500;
  flex-shrink: 0;
}

.kupas-comment {
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--surface);
}

.kupas-comment-text {
  margin: 0;
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-word;
}

.kupas-notice {
  margin: 0 0 12px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--surface);
  color: var(--muted);
  font-size: 12px;
}

.kupas-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  min-width: 0;
}

.kupas-row-body {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.kupas-row-text {
  display: block;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.kupas-row-text.is-collapsed-note {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
  overflow: hidden;
}

.kupas-time-btn {
  padding: 1px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  color: var(--focus);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  flex-shrink: 0;
}

.kupas-time-btn:hover {
  background: var(--btn-hover);
}

.kupas-time-inline {
  padding: 0 4px;
  vertical-align: baseline;
}

.kupas-desc-lines {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
}

.kupas-desc-lines.is-collapsed {
  max-height: 18em;
  overflow: hidden;
}

.kupas-desc-line {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.kupas-desc-text {
  flex: 1;
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.kupas-desc-gap {
  height: 8px;
}

.kupas-desc-sep {
  border-top: 1px dashed var(--border);
  margin: 4px 0 0;
  height: 4px;
}

.kupas-removed-list {
  margin-top: 8px;
  color: var(--muted);
}

.kupas-removed-list .kupas-row-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kupas-rank-badge {
  display: inline-block;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--chip-bg);
  color: var(--chip-fg);
  font-size: 12px;
  font-weight: 600;
  margin-right: 4px;
}

.kupas-muted {
  color: var(--muted);
  font-style: italic;
}

.kupas-candidate {
  margin-top: 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 10px;
}

.kupas-candidate-summary {
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}

.kupas-candidate-summary:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.kupas-candidate[open] .kupas-candidate-summary {
  margin-bottom: 8px;
}

.kupas-kind-chip {
  font-weight: 600;
}

.kupas-kind-verdict {
  background: var(--banner-bg);
  color: var(--banner-fg);
}

.kupas-kind-cons {
  background: var(--error-bg);
  color: var(--error-fg);
}

.kupas-context-line {
  display: block;
  font-size: 12px;
  color: var(--muted);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.kupas-settings-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.kupas-settings-bar .kupas-btn {
  margin-top: 0;
}

.kupas-settings-heading {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.kupas-settings-heading:focus-visible,
.kupas-select:focus-visible,
.kupas-check-row input:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.kupas-field {
  margin-bottom: 14px;
}

.kupas-field-label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
}

.kupas-select {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--fg);
  font-size: 13px;
}

.kupas-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}

.kupas-settings-about {
  margin-top: 20px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
`;
})();
