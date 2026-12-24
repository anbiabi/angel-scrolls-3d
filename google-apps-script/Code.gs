/**
 * Google Apps Script — Zero-Backend Leaderboard & Email Verification for Angel Scrolls 3D
 *
 * Setup:
 * 1. Create a Google Sheet.
 * 2. Extensions -> Apps Script -> paste this code -> Deploy -> New deployment -> Web app
 *    (Execute as: Me, Who has access: Anyone).
 *    Note: Authorize MailApp permission when deploying so verification codes can be emailed.
 * 3. Copy the Web App URL into src/config.js (GOOGLE_SHEET_URL) or paste it in the app.
 * 4. Only the Google Sheet admin can clear/reset rows directly in the spreadsheet.
 */

const SHEET_NAME = 'Leaderboard';
const VERIFY_SHEET_NAME = 'Verifications';
const MAX_PLAYERS_PER_EMAIL = 2;
const CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['key', 'email', 'name', 'highScore', 'bestBooks', 'completed', 'bestTime', 'runs', 'updatedAt']);
  }
  return sheet;
}

function getVerifySheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(VERIFY_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(VERIFY_SHEET_NAME);
    sheet.appendRow(['email', 'code', 'expiresAt', 'verified']);
  }
  return sheet;
}

function readAllRows(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r[0]) continue;
    rows.push({
      rowIndex: i + 1,
      key: String(r[0]),
      email: String(r[1] || '').toLowerCase(),
      name: String(r[2] || ''),
      highScore: Number(r[3] || 0),
      bestBooks: Number(r[4] || 0),
      completed: r[5] === true || r[5] === 'true',
      bestTime: r[6] === '' || r[6] == null ? null : Number(r[6]),
      runs: Number(r[7] || 1),
      updatedAt: String(r[8] || ''),
    });
  }
  return rows;
}

function findVerifyRow(vSheet, email) {
  const values = vSheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim().toLowerCase() === email) {
      return {
        rowIndex: i + 1,
        email,
        code: String(values[i][1] || ''),
        expiresAt: Number(values[i][2] || 0),
        verified: values[i][3] === true || values[i][3] === 'true',
      };
    }
  }
  return null;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  const sheet = getSheet();
  const entries = readAllRows(sheet).map(({ rowIndex, ...rest }) => rest);
  return jsonResponse({ ok: true, entries });
}

function handleSendCode(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: 'Invalid email address.' });
  }
  const vSheet = getVerifySheet();
  const existing = findVerifyRow(vSheet, email);
  if (existing && existing.verified) {
    return jsonResponse({ ok: true, alreadyVerified: true });
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = Date.now() + CODE_TTL_MS;

  if (existing) {
    vSheet.getRange(existing.rowIndex, 1, 1, 4).setValues([[email, code, expiresAt, false]]);
  } else {
    vSheet.appendRow([email, code, expiresAt, false]);
  }

  MailApp.sendEmail({
    to: email,
    subject: 'Angel Scrolls 3D — Email Verification Code',
    body: 'Your 6-digit verification code is: ' + code + '\n\nThis code expires in 15 minutes.',
  });

  return jsonResponse({ ok: true, sent: true });
}

function handleVerifyCode(email, code) {
  const vSheet = getVerifySheet();
  const existing = findVerifyRow(vSheet, email);
  if (!existing) {
    return jsonResponse({ ok: false, error: 'No verification code requested for this email.' });
  }
  if (existing.verified) {
    return jsonResponse({ ok: true, verified: true });
  }
  if (Date.now() > existing.expiresAt) {
    return jsonResponse({ ok: false, error: 'Verification code expired. Please request a new code.' });
  }
  if (String(code || '').trim() !== existing.code) {
    return jsonResponse({ ok: false, error: 'Incorrect verification code.' });
  }

  vSheet.getRange(existing.rowIndex, 4).setValue(true);
  return jsonResponse({ ok: true, verified: true });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = String(data.action || 'submit_run');
    const email = String(data.email || '').trim().toLowerCase();

    if (action === 'send_code') {
      return handleSendCode(email);
    }
    if (action === 'verify_code') {
      return handleVerifyCode(email, data.code);
    }

    const name = String(data.name || '').trim();
    const score = Number(data.score || 0);
    const booksGathered = Number(data.booksGathered || 0);
    const completed = Boolean(data.completed);
    const elapsedSeconds = data.elapsedSeconds != null ? Number(data.elapsedSeconds) : null;

    if (!email || !name) {
      return jsonResponse({ ok: false, error: 'Email and player name are required.' });
    }

    const vRow = findVerifyRow(getVerifySheet(), email);
    if (!vRow || !vRow.verified) {
      return jsonResponse({ ok: false, error: 'Email must be verified before submitting scores.' });
    }

    const key = email + '::' + name.toLowerCase();
    const sheet = getSheet();
    const rows = readAllRows(sheet);
    const existing = rows.find((r) => r.key === key);

    if (!existing) {
      const emailCount = rows.filter((r) => r.email === email).length;
      if (emailCount >= MAX_PLAYERS_PER_EMAIL) {
        return jsonResponse({
          ok: false,
          error: 'Maximum ' + MAX_PLAYERS_PER_EMAIL + ' players allowed per email.',
        });
      }
      const now = new Date().toISOString();
      sheet.appendRow([
        key,
        email,
        name,
        score,
        booksGathered,
        completed,
        completed ? elapsedSeconds : '',
        1,
        now,
      ]);
    } else {
      const nextHigh = Math.max(existing.highScore, score);
      const nextBooks = Math.max(existing.bestBooks, booksGathered);
      const nextCompleted = existing.completed || completed;
      let nextBestTime = existing.bestTime;
      if (completed && elapsedSeconds != null) {
        nextBestTime = existing.bestTime == null
          ? elapsedSeconds
          : Math.min(existing.bestTime, elapsedSeconds);
      }
      const now = new Date().toISOString();
      sheet.getRange(existing.rowIndex, 1, 1, 9).setValues([[
        key,
        email,
        name,
        nextHigh,
        nextBooks,
        nextCompleted,
        nextBestTime == null ? '' : nextBestTime,
        existing.runs + 1,
        now,
      ]]);
    }

    const updated = readAllRows(sheet).map(({ rowIndex, ...rest }) => rest);
    return jsonResponse({ ok: true, entries: updated });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}
