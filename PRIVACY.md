# Privacy Policy — Kupas

Effective date: 2026-12-10

Kupas collects nothing. It has no server, no account system, no analytics, no telemetry, and no AI or third-party API calls.

## What Kupas reads and when

- **On-demand only:** Kupas sends requests only to `https://www.youtube.com`, only after you open the drawer or click **Refresh** or **Load transcript**, and only for the video you are watching (the watch page and the first page of comments).
- **Transcripts:** Transcripts are read directly from YouTube's own transcript panel on the page when you click **Load transcript**.
- **Stays in your browser:** Nothing read from YouTube ever leaves your browser. Commenter names, channel IDs, and avatars are never extracted, shown, or stored.

## What Kupas stores

- **Settings only:** The only stored data is your settings object (`kupas.settings`: default tab and debug toggle) in `chrome.storage.sync`.
- Your browser (Chrome, Edge, or Firefox) may sync `chrome.storage.sync` across your own signed-in devices.
- Removing the Kupas extension deletes its stored data.
- **Firefox data collection declaration:** On Firefox, Kupas declares `"data_collection_permissions": { "required": ["none"] }` in `manifest.json` ("no data collection").

## Permissions explained

- `storage`: saves your `kupas.settings` preferences.
- `https://www.youtube.com/*`: lets Kupas run on YouTube watch pages and read the watch page and first page of comments for the video you are watching.

## Contact

For questions or privacy issues, open an issue at https://github.com/Dhkysf/Kupas/issues.
