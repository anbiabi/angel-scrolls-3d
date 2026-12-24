# Angel Scrolls 3D (WebApp / PWA)

A lightweight 3D Three.js snake-style WebApp where you guide a radiant angel to gather all **66 books of the Bible** in exact canonical order (**Genesis → Revelation**).

## Features
- **66 Books in Order**: Gather books #1 through #66; only the next 3 books appear on the board at once.
- **30-Second Timer**: You have **30.0 seconds** to gather each next book; otherwise the flight resets.
- **Permeable Sanctuary Walls**: Fly through any edge to wrap around to the opposite side.
- **Multi-Language Bible Books**: Switch anytime between English, 한국어 (Korean), Français (French), 中文 (Chinese), and Español (Spanish).
- **Email Gate (Max 2 Players/Email) + Google Sheet Leaderboard**: Leaderboard and Switch Player are gated behind email registration, allowing up to 2 players per email, with zero backend via Google Sheets.
- **WebApp / APK / EXE Ready**: Uses relative paths (`./`), `manifest.webmanifest`, and `sw.js` so it can be installed as a PWA or wrapped into an Android APK (Capacitor/TWA) or desktop EXE (Electron/Tauri).

## Google Sheet Leaderboard Setup (Zero Backend)
1. Create a Google Sheet.
2. Open **Extensions → Apps Script** and paste the code from `google-apps-script/Code.gs`.
3. Click **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`).
4. Paste the Web App URL into `src/config.js` (`GOOGLE_SHEET_URL`) or directly in the in-game Leaderboard **Save URL** box.

## Run Locally
```bash
python3 -m http.server 8095
```
Open `http://localhost:8095` in your browser.

## Run Tests
```bash
node --test tests/gameEngine.test.mjs
```
