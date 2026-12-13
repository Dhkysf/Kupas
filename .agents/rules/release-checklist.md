---
trigger: manual
description: Step-by-step manual release checklist for packing and publishing a new version of the Kupas extension.
---

# Release Checklist

## 1. Bump the version
- `manifest.json` → `version` (`MAJOR.MINOR.PATCH`, SemVer: fix → patch, feat → minor).
- `docs/PROGRESS.md` → current version line. `CHANGELOG.md` → new section (Added / Changed / Fixed).

## 2. Automated checks
- `node tests/run_all.js` — all pass.
- `node tools/pack.js` → `dist/kupas-<ver>-chrome.zip` and `dist/kupas-<ver>-firefox.zip`. Each zip contains only `manifest.json`, `_locales/`, `icons/`, `src/`, `LICENSE`, `PRIVACY.md` (the script prints its file list; check there is no `tests/`, `tools/`, `docs/`, `.agents/`, `dist/`, or dotfile).
- Optional Firefox validator check: unzip `dist/kupas-<ver>-firefox.zip` to a temp folder and run `npx --yes web-ext@latest lint --source-dir <temp dir>` (0 errors).

## 3. Manual smoke test (owner, Chrome, Edge, AND Firefox 140+)
- Remove the unpacked dev copy, then load the unzipped release folder (`kupas-<ver>-chrome.zip` in Chrome/Edge; `kupas-<ver>-firefox.zip` via `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → `manifest.json` in Firefox).
- Open each acceptance video from `docs/PLAN.md` §7: the drawer opens on the expected tab and shows the expected result.
- Click a timestamp → the video jumps. Copy → clipboard has plain text.
- Navigate from one video to another without reloading → the drawer updates.
- YouTube dark and light theme both readable.
- DevTools console on the YouTube tab: no `[Kupas]` errors (with debug off there should be no output at all).

## 4. Tag and release (owner pushes)
```powershell
git tag -a v<ver> -m "Release v<ver>"
```
- The **owner** runs `git push` and `git push origin v<ver>`.
- GitHub Release: attach `kupas-<ver>-chrome.zip` and `kupas-<ver>-firefox.zip` and paste both SHA-256 checksums (`Get-FileHash .\dist\kupas-<ver>-*.zip -Algorithm SHA256`).

## Release-notes template
```markdown
## Kupas v<ver>

Turn YouTube recipes, top-N lists, and reviews into tidy notes. No AI, no API key.

### Install (Chrome / Edge)
1. Download `kupas-<ver>-chrome.zip` and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.

### Install (Firefox 140+)
1. Download `kupas-<ver>-firefox.zip` and unzip it.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and pick `manifest.json` inside the unzipped folder.

### Changes
<from CHANGELOG.md>

### Checksums
- `kupas-<ver>-chrome.zip` SHA-256: `<PASTE_SHA256_HERE>`
- `kupas-<ver>-firefox.zip` SHA-256: `<PASTE_SHA256_HERE>`
```

## 5. Stores (optional)
- Edge Add-ons: free developer account. Chrome Web Store: one-time developer fee (check the current price).
- Firefox Add-ons (AMO): free Mozilla account; upload `dist/kupas-<ver>-firefox.zip` (`data_collection_permissions` is already declared in the manifest).
- All stores need: the target zip, `PRIVACY.md` as the privacy policy URL, 1280×800 screenshots, and the single-purpose description: "Shows recipes, lists, and review sections of the YouTube video you are watching, using only data on the page."
