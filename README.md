<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Angel Scrolls 3D — 3D Bible Memory Arcade WebApp" />
</p>

<p align="center">
  <a href="https://angel-scrolls-3d.vercel.app"><strong>Play Live Now</strong></a> ·
  <a href="#how-it-works">How It Works</a> ·
  <a href="#multi-language-support">5 Languages</a> ·
  <a href="#google-sheets-leaderboard">Google Sheets Leaderboard</a> ·
  <a href="#run-locally">Run Locally</a>
</p>

---

Most of us lose hours every week to mindless scrolling on our phones. **Angel Scrolls 3D** turns those spare 3 minutes into something lasting: a light, addictive 3D Snake-inspired arcade game where you guide a radiant angel across a celestial sanctuary to gather all **66 books of the Bible in exact canonical order** — from **Genesis** to **Revelation**.

Instead of passive flashcards, you steer, read ahead, beat a 30-second countdown, and build real muscle memory for the entire Scripture canon.

---

## Why Play?

- **Replace doomscrolling with purpose** — fast, 2–4 minute rounds that actually sharpen your knowledge of all 39 Old Testament and 27 New Testament books.
- **Learn by doing, not cramming** — only the **next 3 books** appear on the board at once, forcing quick recall of what comes next.
- **Instant arcade feedback** — synthesized Web Audio harp & celesta chimes, division milestones (Law, History, Poetry, Gospels, Epistles), and a 66/66 victory fanfare.
- **Play anywhere** — zero-install WebApp (desktop, mobile swipe/D-pad, PWA-ready for Android APK or desktop EXE packaging).

---

## How It Works

1. **Enter your player name** and press **Begin Flight**.
2. **Gather the exact next book** in order (`#1 Genesis` → `#2 Exodus` → … → `#66 Revelation`).
   - Eating a book out of order ends the run immediately.
3. **Beat the 30.0-second timer** — every correct book resets the clock to `30.0s` and awards a speed bonus.
4. **Fly through permeable walls** — crossing any edge wraps you smoothly to the opposite side of the sanctuary.
5. **Climb the Leaderboard** — verify your email once with a 6-digit code to record your highest score (up to **2 players per email**).

---

## Multi-Language Support

Switch languages anytime from the top-right selector — all 66 3D book nameplates and HUD prompts update live:

| Code | Language | First Book (`#1`) | Last Book (`#66`) |
| --- | --- | --- | --- |
| `en` | English | Genesis | Revelation |
| `ko` | 한국어 (Korean) | 창세기 | 요한계시록 |
| `fr` | Français (French) | Genèse | Apocalypse |
| `zh` | 中文 (Chinese) | 创世记 | 启示录 |
| `es` | Español (Spanish) | Génesis | Apocalipsis |

---

## Google Sheets Leaderboard (Zero Backend)

No database or server hosting required. The Leaderboard and Switch Player flows are backed by a Google Sheet via Google Apps Script (`google-apps-script/Code.gs`) with built-in **first-time 6-digit email verification**:

1. Create a new **Google Sheet**.
2. Open **Extensions → Apps Script** and paste the contents of [`google-apps-script/Code.gs`](./google-apps-script/Code.gs).
3. Click **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`) and authorize email sending (`MailApp`).
4. Paste your Web App URL into [`src/config.js`](./src/config.js) (`GOOGLE_SHEET_URL`) or directly inside the in-game Leaderboard **Save URL** field.

> **Admin-only resets:** There is no client-side reset button. Only the Google Sheet owner can edit or clear leaderboard rows directly in the spreadsheet.

---

## Run Locally

Zero build step required — just serve the folder with any static server:

```bash
git clone https://github.com/anbiabi/angel-scrolls-3d.git
cd angel-scrolls-3d
python3 -m http.server 8095
```

Open `http://localhost:8095` in your browser.

---

## WebApp / APK / EXE Packaging

Built with relative `./` paths, a standalone [`manifest.webmanifest`](./manifest.webmanifest), and a network-first service worker ([`sw.js`](./sw.js)), so it can be:

- Installed directly as a **PWA** on mobile or desktop.
- Wrapped into an **Android APK** (Capacitor or Trusted Web Activity).
- Packaged into a **Windows/macOS/Linux EXE** (Electron or Tauri).
