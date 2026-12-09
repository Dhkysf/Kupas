# Kupas

> **Status:** Feature-complete (`v0.0.1`, P08). Extraction modes (Recipe, List, Review, Overview), auto tab selection, and Settings are working. Audit & release packaging come next.

Kupas is a Chrome and Edge extension that turns a YouTube video into tidy notes (recipes, top lists, review navigation) using **only data already on the page**.

- **What it does NOT do:** no AI, no API key, no account, no own server, no background scraping.

## Install (Load unpacked)

### Chrome
1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `Kupas` folder.
4. Pin **Kupas** from the puzzle-piece Extensions menu so its toolbar icon is visible.

### Microsoft Edge
1. Open `edge://extensions` in Edge.
2. Turn on **Developer mode** (left sidebar or top toggle).
3. Click **Load unpacked** and select this `Kupas` folder.
4. Pin **Kupas** to the toolbar if needed.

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
- **Important:** after you click **Reload** on Kupas in `chrome://extensions` or `edge://extensions`, refresh your YouTube tab.

## Development

```powershell
node tests/run_all.js
node tools/serve.js
```

Open `http://localhost:8766/tools/preview.html` (or `?lang=id` for Indonesian) to preview the drawer without YouTube.

## Privacy

Kupas runs 100% locally in your browser, makes no AI or third-party calls, and only reads `https://www.youtube.com/*` when you open the panel.
