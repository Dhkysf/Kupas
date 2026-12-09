<img src="icons/icon-128.png" alt="Kupas icon" width="64" height="64">

# Kupas

> **Status:** `v0.1.0` — Release-ready. Extraction modes (Recipe, List, Review, Overview), auto tab selection, and Settings are complete.

Kupas is a Chrome and Edge extension that turns a YouTube video into tidy notes (recipes, top lists, review navigation) using **only data already on the page**.

- **What it does NOT do:** no AI, no API key, no account, no own server, no background scraping.

## Install (GitHub Release)

1. Download `kupas-0.1.0.zip` from [GitHub Releases](https://github.com/Dhkysf/Kupas/releases) and unzip it.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Microsoft Edge).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder.
5. Pin **Kupas** from the Extensions menu so its toolbar icon is visible.

## Install from source (development)

1. Clone this repository.
2. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `Kupas` folder.

## How it works

Kupas opens on the best-matching tab automatically:
- **Recipe** — ingredients (grouped) + steps.
- **List** — ranked/numbered items with jump-to-time buttons.
- **Review** — jump to verdict, pros, and cons, plus transcript keyword hits.
- **Overview** — chapters, creator notes, and cleaned description.

Click the **Settings** gear in the drawer header to choose a fixed default tab or show the raw `Data` tab.

## Usage

- Open any YouTube video (`https://www.youtube.com/watch?v=...`).
- Click the **Kupas** toolbar icon or press `Alt+Shift+K` to open/close the right-side drawer.
- To change the shortcut, open `chrome://extensions/shortcuts` (or `edge://extensions/shortcuts`).
- **Reload tip:** after you click **Reload** on Kupas in `chrome://extensions` or `edge://extensions`, refresh your YouTube tab.

## Development

```powershell
node tests/run_all.js
node tools/serve.js
node tools/pack.js
```

Open `http://localhost:8766/tools/preview.html` (or `?lang=id` for Indonesian) to preview the drawer without YouTube.

## Privacy

Kupas runs 100% locally in your browser, makes no AI or third-party calls, and only reads `https://www.youtube.com/*` when you open the panel. See [PRIVACY.md](PRIVACY.md) for details.
