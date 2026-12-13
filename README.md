<p align="center">
  <img src="icons/icon-128.png" alt="Kupas icon" width="96">
</p>

<h1 align="center">Kupas</h1>

<p align="center">
  Turn YouTube recipes, top lists, and reviews into tidy notes — using only what is already on the page. No AI, no API key, no account.
</p>

<p align="center">
  <a href="https://github.com/Dhkysf/Kupas/releases/latest"><img src="https://img.shields.io/github/v/release/Dhkysf/Kupas?style=flat-square&label=release&color=E8590C" alt="Latest release"></a>
  <a href="https://github.com/Dhkysf/Kupas/releases"><img src="https://img.shields.io/github/downloads/Dhkysf/Kupas/total?style=flat-square&color=10b981" alt="Downloads"></a>
  <a href="#install-github-release"><img src="https://img.shields.io/badge/browser-Chrome%20%7C%20Edge%20%7C%20Firefox-4285F4?style=flat-square" alt="Chrome, Edge, and Firefox"></a>
  <a href="#development"><img src="https://img.shields.io/badge/Manifest-V3-6366f1?style=flat-square" alt="Manifest V3"></a>
  <a href="PRIVACY.md"><img src="https://img.shields.io/badge/AI-none-94a3b8?style=flat-square" alt="No AI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Dhkysf/Kupas?style=flat-square&color=94a3b8" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://github.com/Dhkysf/Kupas/releases/latest"><img src="https://img.shields.io/badge/Download_v0.1.1-E8590C?style=for-the-badge" alt="Download Kupas v0.1.1"></a>
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#install-github-release">Install</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#development">Development</a> ·
  <a href="#privacy">Privacy</a>
</p>

**What Kupas does NOT do:** no AI, no API key, no account, no own server, no background scraping.

<p align="center">
  <img src="docs/screenshots/recipe.png" alt="Kupas Recipe tab on a cooking video" width="49%">
  <img src="docs/screenshots/list.png" alt="Kupas List tab with a missing-rank warning" width="49%">
</p>

## How it works

Kupas opens on the best-matching tab automatically:
- **Recipe** — ingredients (grouped) + steps.
- **List** — ranked/numbered items with jump-to-time buttons.
- **Review** — jump to verdict, pros, and cons, plus transcript keyword hits.
- **Overview** — chapters, creator notes, and cleaned description.

Click the **Settings** gear in the drawer header to choose a fixed default tab or show the raw `Data` tab.

## Install (GitHub Release)

### Chrome / Edge
1. Download `kupas-0.1.1-chrome.zip` from [GitHub Releases](https://github.com/Dhkysf/Kupas/releases) and unzip it.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Microsoft Edge).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder.
5. Pin **Kupas** from the Extensions menu so its toolbar icon is visible.

### Firefox (140+)
1. Download `kupas-0.1.1-firefox.zip` from [GitHub Releases](https://github.com/Dhkysf/Kupas/releases) and unzip it.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and pick `manifest.json` inside the unzipped folder.

## Browser stores

- Chrome Web Store: coming soon.
- Microsoft Edge Add-ons: coming soon.
- Firefox Add-ons (AMO): coming soon.

## Install from source (development)

1. Clone this repository.
2. **Chrome / Edge:** open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, click **Load unpacked**, and select the `Kupas` folder.
3. **Firefox:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and select `manifest.json` in the `Kupas` folder.

## Usage

- Open any YouTube video (`https://www.youtube.com/watch?v=...`).
- Click the **Kupas** toolbar icon or press `Alt+Shift+K` to open/close the right-side drawer.
- To change the shortcut, open `chrome://extensions/shortcuts` (Chrome), `edge://extensions/shortcuts` (Edge), or `about:addons` → gear icon → **Manage Extension Shortcuts** (Firefox).
- **Reload tip:** after you reload Kupas in `chrome://extensions`, `edge://extensions`, or `about:debugging`, refresh your YouTube tab.

## Development

```powershell
node tests/run_all.js
node tools/serve.js
node tools/pack.js
```

Open `http://localhost:8766/tools/preview.html` (or `?lang=id` for Indonesian) to preview the drawer without YouTube.

## Privacy

Kupas runs 100% locally in your browser, makes no AI or third-party calls, and only reads `https://www.youtube.com/*` when you open the panel. See [PRIVACY.md](PRIVACY.md) for details.
