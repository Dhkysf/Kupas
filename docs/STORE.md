# Store Listing Copy — Kupas

Ready-to-paste submission text and asset mapping for Chrome Web Store, Microsoft Edge Add-ons, and Firefox Add-ons (AMO).

---

## 1. Common Fields

- **Name (English, 51 / 75 chars):** `Kupas: recipes, lists & reviews from YouTube videos` *(does not start with "YouTube")*
- **Name (Indonesian, 48 / 75 chars):** `Kupas: resep, daftar & ulasan dari video YouTube`
- **Short name:** `Kupas`
- **Short description (English, 120 / 132 chars):**
  `Turn YouTube recipes, top lists, and reviews into tidy notes using only data on the page. No AI, no API key, no account.`
- **Short description (Indonesian, 125 / 132 chars):**
  `Ubah resep, daftar top, dan ulasan YouTube jadi catatan rapi hanya dari data di halaman. Tanpa AI, tanpa API key, tanpa akun.`
- **Single-purpose statement:**
  `Shows recipes, lists, and review sections of the YouTube video you are watching, using only data on the page.`
- **Category:**
  - Chrome Web Store: `Productivity` → `Tools` / `Workflow`
  - Microsoft Edge Add-ons: `Productivity`
  - Firefox Add-ons (AMO): `Search Tools` *(chosen over `Other` because Kupas extracts and lets users search/jump directly to ingredients, ranked list items, and review verdict/pros/cons inside YouTube videos, and AMO has no top-level Productivity category)*
- **Privacy policy URL:** `https://github.com/Dhkysf/Kupas/blob/main/PRIVACY.md`
- **Support URL:** `https://github.com/Dhkysf/Kupas/issues`
- **Homepage URL:** `https://github.com/Dhkysf/Kupas`
- **AI disclosure:**
  `Kupas uses no AI, no LLM calls, and no API keys. The extension code was written with an AI coding agent and reviewed and tested by the author.`

### Long description (English)

Kupas turns the YouTube video you are watching into tidy, structured notes using only data already on the page — no AI, no API key, no account, and no external server.

- **Recipe:** Extracts ingredients (grouped by section) and steps from the description, chapters, or transcript.
- **List:** Extracts ranked/numbered items from "Top N" videos with click-to-seek timestamps, missing-rank warnings, and labelled viewer-comment lists.
- **Review:** Highlights verdict, pros, and cons chapters for quick navigation, plus transcript keyword hits.
- **Overview:** Shows chapters, pinned/creator notes, and a cleaned description.

Every item shows where it came from (`chapter`, `description`, `pinned comment`, `viewer comment`, `transcript`), and creator text is never rewritten.

Works in English and Indonesian.

### Long description (Indonesian)

Kupas mengubah video YouTube yang sedang kamu tonton menjadi catatan rapi hanya dari data yang sudah ada di halaman — tanpa AI, tanpa API key, tanpa akun, dan tanpa server sendiri.

- **Resep:** Mengambil bahan (dikelompokkan per bagian) dan langkah dari deskripsi, chapter, atau transkrip.
- **Daftar:** Mengambil item bernomor dari video "Top N" lengkap dengan tombol lompat ke menit, peringatan urutan hilang, dan daftar komentar penonton yang diberi label.
- **Ulasan:** Menyorot bagian kesimpulan, kelebihan, dan kekurangan untuk navigasi cepat, ditambah pencarian kata kunci di transkrip.
- **Ringkasan:** Menampilkan chapter, catatan kreator/tersemat, dan deskripsi yang sudah dibersihkan.

Setiap item menampilkan sumbernya (`chapter`, `description`, `pinned comment`, `viewer comment`, `transcript`), dan teks kreator tidak pernah diubah.

Mendukung bahasa Inggris dan Indonesia.

### Permission justifications

- `storage`: Saves the user's `kupas.settings` preferences (default tab and debug toggle) in `chrome.storage.sync`.
- `https://www.youtube.com/*`: Runs the drawer on YouTube watch pages and fetches the watch page and first page of comments for the video being watched, only after the user opens the drawer.

---

## 2. Chrome Web Store

- **Package:** `dist/kupas-0.1.1-chrome.zip`
- **Name & summary:** Read automatically from `manifest.json` (`__MSG_ext_name__` / `__MSG_ext_description__`).
- **Developer registration:** One-time Chrome Web Store developer registration fee is paid by the owner.
- **Privacy practices:**
  - **Data usage:** No user data collected (leave all data collection checkboxes unchecked).
  - **Certifications (check all three):**
    1. I do not sell or transfer user data to third parties, outside of the approved use cases.
    2. I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
    3. I do not use or transfer user data to determine creditworthiness or for lending purposes.
- **Does it use remote code?** → **No**
  `All scripts, styles, and locale strings are bundled in the zip; no external scripts, fonts, eval, or dynamic code execution.`
- **Images (24-bit PNG, no alpha):**
  - Store icon: `icons/icon-128.png`
  - Screenshot 1 (Recipe on `LCx46_E4th0`): `docs/store/screenshot-recipe-1280x800.png`
  - Screenshot 2 (List on `0QqQwvTf1vY`): `docs/store/screenshot-list-1280x800.png`
  - Screenshot 3 (Review on `8FE9HxKxeWY`): `docs/store/screenshot-review-1280x800.png`
  - Screenshot 4 (Overview on `RcakhQN0lOM`): `docs/store/screenshot-overview-1280x800.png`
  - Small promo tile (440×280): `docs/store/promo-small-440x280.png`
  - Marquee promo tile (1400×560): `docs/store/promo-large-1400x560.png`

---

## 3. Microsoft Edge Add-ons

- **Package:** `dist/kupas-0.1.1-chrome.zip` *(same zip as Chrome)*
- **Partner Center fields:**
  - Title & short description: from `manifest.json`
  - Category: `Productivity`
  - Privacy policy URL, Support URL, Homepage URL: see Common Fields above.
- **Images (24-bit PNG, no alpha):**
  - Screenshots (1280×800): `docs/store/screenshot-recipe-1280x800.png`, `docs/store/screenshot-list-1280x800.png`, `docs/store/screenshot-review-1280x800.png`, `docs/store/screenshot-overview-1280x800.png`
  - Small promo tile (440×280): `docs/store/promo-small-440x280.png`
  - Large promo tile (1400×560): `docs/store/promo-large-1400x560.png`
- **Notes for certification:**
  `No login, account, or API key is required. To test: open https://www.youtube.com/watch?v=LCx46_E4th0 in Edge, click the Kupas toolbar icon (or press Alt+Shift+K) to open the right-side drawer. It opens on the Recipe tab showing ingredients and steps. Click any timestamp to seek the video, or click Copy to copy plain-text notes.`

---

## 4. Firefox Add-ons (AMO)

- **Package:** `dist/kupas-0.1.1-firefox.zip`
- **Listing & compatibility:** Listed on AMO; **Firefox desktop only (140+)** — untick **Firefox for Android**.
- **Summary (≤ 250 chars):**
  - English (120 / 250): `Turn YouTube recipes, top lists, and reviews into tidy notes using only data on the page. No AI, no API key, no account.`
  - Indonesian (125 / 250): `Ubah resep, daftar top, dan ulasan YouTube jadi catatan rapi hanya dari data di halaman. Tanpa AI, tanpa API key, tanpa akun.`
- **Category:** `Search Tools`
- **License:** `MIT`
- **Data collection:** `None` *(matches `"data_collection_permissions": { "required": ["none"] }` in `manifest.json`)*
- **Screenshots (1280×800):**
  - `docs/store/screenshot-recipe-1280x800.png`
  - `docs/store/screenshot-list-1280x800.png`
  - `docs/store/screenshot-review-1280x800.png`
  - `docs/store/screenshot-overview-1280x800.png`
- **Notes to reviewer:**
  `Kupas has no build step, no minified code, and no third-party runtime dependencies — the uploaded zip is the exact source code (also at https://github.com/Dhkysf/Kupas). Kupas uses no AI, no LLM calls, and no API keys; the code was written with an AI coding agent and reviewed and tested by the author. To test: open https://www.youtube.com/watch?v=LCx46_E4th0, click the Kupas toolbar icon (or press Alt+Shift+K), and the drawer opens on the Recipe tab with ingredients, steps, click-to-seek timestamps, and a Copy button.`
