# Store Listing Copy — Kupas

Optional listing text for Chrome Web Store and Microsoft Edge Add-ons.

## Name

`Kupas — recipes, lists & reviews from YouTube`

## Short description (120 / 132 chars)

`Turn YouTube recipes, top lists, and reviews into tidy notes using only data on the page. No AI, no API key, no account.`

## Single-purpose statement

`Shows recipes, lists, and review sections of the YouTube video you are watching, using only data on the page.`

## Long description (English)

Kupas turns the YouTube video you are watching into tidy, structured notes using only data already on the page — no AI, no API key, no account, and no external server.

- **Recipe:** Extracts ingredients (grouped by section) and steps from the description, chapters, or transcript.
- **List:** Extracts ranked/numbered items from "Top N" videos with click-to-seek timestamps, missing-rank warnings, and labelled viewer-comment lists.
- **Review:** Highlights verdict, pros, and cons chapters for quick navigation, plus transcript keyword hits.
- **Overview:** Shows chapters, pinned/creator notes, and a cleaned description.

Every item shows where it came from (`chapter`, `description`, `pinned comment`, `viewer comment`, `transcript`), and creator text is never rewritten.

Works in English and Indonesian.

## Long description (Indonesian)

Kupas mengubah video YouTube yang sedang kamu tonton menjadi catatan rapi hanya dari data yang sudah ada di halaman — tanpa AI, tanpa API key, tanpa akun, dan tanpa server sendiri.

- **Resep:** Mengambil bahan (dikelompokkan per bagian) dan langkah dari deskripsi, chapter, atau transkrip.
- **Daftar:** Mengambil item bernomor dari video "Top N" lengkap dengan tombol lompat ke menit, peringatan urutan hilang, dan daftar komentar penonton yang diberi label.
- **Ulasan:** Menyorot bagian kesimpulan, kelebihan, dan kekurangan untuk navigasi cepat, ditambah pencarian kata kunci di transkrip.
- **Ringkasan:** Menampilkan chapter, catatan kreator/tersemat, dan deskripsi yang sudah dibersihkan.

Setiap item menampilkan sumbernya (`chapter`, `description`, `pinned comment`, `viewer comment`, `transcript`), dan teks kreator tidak pernah diubah.

Mendukung bahasa Inggris dan Indonesia.

## Permission justifications

- `storage`: Saves the user's `kupas.settings` preferences (default tab and debug toggle) in `chrome.storage.sync`.
- `https://www.youtube.com/*`: Runs the drawer on YouTube watch pages and fetches the watch page and first page of comments for the video being watched, only after the user opens the drawer.

## Privacy policy URL

`https://github.com/Dhkysf/Kupas/blob/main/PRIVACY.md`

## Screenshots (1280×800)

1. **Recipe** on `LCx46_E4th0` (Rudy Choirudin — es pisang ijo)
2. **List** on `0QqQwvTf1vY` (Cnext — 10 action films 2026)
3. **Review** on `8FE9HxKxeWY` (okemudin — ASUS ProArt P16 review)
4. **Overview** on `RcakhQN0lOM` (GTID — Skyworth monitor review)
