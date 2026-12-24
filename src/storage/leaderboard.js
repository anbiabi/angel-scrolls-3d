import { APP_CONFIG } from '../config.js';

const STORAGE_KEY = 'angel_scrolls_3d_leaderboard_v1';
const LAST_PLAYER_KEY = 'angel_scrolls_3d_last_player_v1';
const REGISTERED_EMAIL_KEY = 'angel_scrolls_3d_email_v1';
const VERIFIED_EMAILS_KEY = 'angel_scrolls_3d_verified_emails_v1';
const SHEET_URL_KEY = 'angel_scrolls_3d_sheet_url_v1';
const LANG_KEY = 'angel_scrolls_3d_lang_v1';

function resolveStorage(storage) {
  if (storage) return storage;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function normalizePlayerName(name) {
  const trimmed = String(name || '').trim().replace(/\s+/g, ' ');
  return trimmed.slice(0, 24) || 'Pilgrim';
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function getRegisteredEmail(storage) {
  const store = resolveStorage(storage);
  return store ? store.getItem(REGISTERED_EMAIL_KEY) || '' : '';
}

export function setRegisteredEmail(email, storage) {
  const store = resolveStorage(storage);
  if (!store) return;
  store.setItem(REGISTERED_EMAIL_KEY, normalizeEmail(email));
}

export function getVerifiedEmails(storage) {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(VERIFIED_EMAILS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isEmailVerified(email, storage) {
  const norm = normalizeEmail(email);
  return Boolean(norm) && getVerifiedEmails(storage).includes(norm);
}

export function markEmailVerified(email, storage) {
  const store = resolveStorage(storage);
  const norm = normalizeEmail(email);
  if (!store || !norm) return;
  const list = getVerifiedEmails(store);
  if (!list.includes(norm)) {
    list.push(norm);
    store.setItem(VERIFIED_EMAILS_KEY, JSON.stringify(list));
  }
}

/**
 * Requests a 6-digit verification code to be sent to the user's email
 * via the Google Sheet Apps Script Web App.
 */
export async function requestEmailVerificationCode(email, storage) {
  const norm = normalizeEmail(email);
  if (!isValidEmail(norm)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (isEmailVerified(norm, storage)) {
    return { ok: true, alreadyVerified: true };
  }
  const url = getSheetUrl(storage);
  if (!url || typeof fetch !== 'function') {
    return {
      ok: false,
      error: 'Google Sheet Web App URL is required to send verification codes.',
    };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'send_code', email: norm }),
    });
    const data = await res.json();
    if (data && data.alreadyVerified) {
      markEmailVerified(norm, storage);
    }
    return data || { ok: false, error: 'Unexpected response from Google Sheet.' };
  } catch {
    return { ok: false, error: 'Network error contacting Google Sheet.' };
  }
}

/**
 * Verifies the 6-digit code against the Google Sheet Apps Script Web App.
 */
export async function verifyEmailCode(email, code, storage) {
  const norm = normalizeEmail(email);
  const cleanCode = String(code || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: 'Enter the 6-digit code sent to your email.' };
  }
  const url = getSheetUrl(storage);
  if (!url || typeof fetch !== 'function') {
    return {
      ok: false,
      error: 'Google Sheet Web App URL is required to verify codes.',
    };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'verify_code', email: norm, code: cleanCode }),
    });
    const data = await res.json();
    if (data && data.ok && data.verified) {
      markEmailVerified(norm, storage);
    }
    return data || { ok: false, error: 'Verification failed.' };
  } catch {
    return { ok: false, error: 'Network error contacting Google Sheet.' };
  }
}

export function getSavedLanguage(storage) {
  const store = resolveStorage(storage);
  return (store && store.getItem(LANG_KEY)) || 'en';
}

export function setSavedLanguage(lang, storage) {
  const store = resolveStorage(storage);
  if (!store) return;
  store.setItem(LANG_KEY, lang);
}

export function getSheetUrl(storage) {
  const store = resolveStorage(storage);
  const saved = store ? store.getItem(SHEET_URL_KEY) || '' : '';
  return saved || APP_CONFIG.GOOGLE_SHEET_URL || '';
}

export function setSheetUrl(url, storage) {
  const store = resolveStorage(storage);
  if (!store) return;
  const trimmed = String(url || '').trim();
  if (trimmed) {
    store.setItem(SHEET_URL_KEY, trimmed);
  } else {
    store.removeItem(SHEET_URL_KEY);
  }
}

export function getLastPlayerName(storage) {
  const store = resolveStorage(storage);
  if (!store) return '';
  return store.getItem(LAST_PLAYER_KEY) || '';
}

export function setLastPlayerName(name, storage) {
  const store = resolveStorage(storage);
  if (!store) return;
  store.setItem(LAST_PLAYER_KEY, normalizePlayerName(name));
}

export function loadLeaderboard(storage) {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function sortLeaderboard(entries) {
  return [...entries].sort((a, b) => {
    if (Boolean(b.completed) !== Boolean(a.completed)) {
      return b.completed ? 1 : -1;
    }
    if (b.highScore !== a.highScore) {
      return b.highScore - a.highScore;
    }
    if (b.bestBooks !== a.bestBooks) {
      return b.bestBooks - a.bestBooks;
    }
    return (a.bestTime || Infinity) - (b.bestTime || Infinity);
  });
}

/**
 * Returns all player records belonging to an email.
 */
export function getPlayersForEmail(email, storage) {
  const normEmail = normalizeEmail(email);
  if (!normEmail) return [];
  return loadLeaderboard(storage).filter((e) => normalizeEmail(e.email) === normEmail);
}

/**
 * Checks whether a player name can be used under the given email
 * (either already registered to that email, or fewer than MAX_PLAYERS_PER_EMAIL exist).
 */
export function canUsePlayerUnderEmail(email, playerName, storage) {
  const normEmail = normalizeEmail(email);
  const displayName = normalizePlayerName(playerName);
  const players = getPlayersForEmail(normEmail, storage);
  const exists = players.some(
    (p) => normalizePlayerName(p.name).toLowerCase() === displayName.toLowerCase()
  );
  if (exists) {
    return { allowed: true, existing: true, players };
  }
  if (players.length >= APP_CONFIG.MAX_PLAYERS_PER_EMAIL) {
    return {
      allowed: false,
      existing: false,
      players,
      reason: `Maximum ${APP_CONFIG.MAX_PLAYERS_PER_EMAIL} players allowed per email (${normEmail}).`,
    };
  }
  return { allowed: true, existing: false, players };
}

/**
 * Records a finished run for a player, keeping their highest score,
 * best book count (out of 66), and fastest completion time if completed.
 * Enforces max 2 players per email when email is provided.
 */
export function recordPlayerRun(
  { email = '', playerName, score, booksGathered, completed = false, elapsedSeconds = 0 },
  storage
) {
  const store = resolveStorage(storage);
  const normEmail = normalizeEmail(email || getRegisteredEmail(store));
  const displayName = normalizePlayerName(playerName);
  const key = normEmail ? `${normEmail}::${displayName.toLowerCase()}` : displayName.toLowerCase();

  setLastPlayerName(displayName, store);

  const entries = loadLeaderboard(store);
  const existingIdx = entries.findIndex((e) => e.key === key);

  if (existingIdx === -1 && normEmail) {
    const check = canUsePlayerUnderEmail(normEmail, displayName, store);
    if (!check.allowed) {
      return {
        error: check.reason,
        playerRecord: null,
        isNewHighScore: false,
        leaderboard: sortLeaderboard(entries),
      };
    }
  }

  let isNewHighScore = false;
  let record;

  if (existingIdx === -1) {
    isNewHighScore = score > 0;
    record = {
      key,
      email: normEmail,
      name: displayName,
      highScore: score,
      bestBooks: booksGathered,
      completed: Boolean(completed),
      bestTime: completed ? elapsedSeconds : null,
      runs: 1,
      updatedAt: new Date().toISOString(),
    };
    entries.push(record);
  } else {
    const prev = entries[existingIdx];
    isNewHighScore = score > prev.highScore;
    const nowCompleted = Boolean(prev.completed || completed);
    let bestTime = prev.bestTime;
    if (completed) {
      bestTime = prev.bestTime == null ? elapsedSeconds : Math.min(prev.bestTime, elapsedSeconds);
    }

    record = {
      ...prev,
      email: normEmail || prev.email || '',
      name: displayName,
      highScore: Math.max(prev.highScore, score),
      bestBooks: Math.max(prev.bestBooks, booksGathered),
      completed: nowCompleted,
      bestTime,
      runs: (prev.runs || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    entries[existingIdx] = record;
  }

  const sorted = sortLeaderboard(entries);
  if (store) {
    store.setItem(STORAGE_KEY, JSON.stringify(sorted));
  }

  return {
    playerRecord: record,
    isNewHighScore,
    leaderboard: sorted,
  };
}

/**
 * Fetches leaderboard from Google Sheet (if configured) and caches locally.
 */
export async function syncLeaderboardFromSheet(storage) {
  const url = getSheetUrl(storage);
  if (!url || typeof fetch !== 'function') {
    return sortLeaderboard(loadLeaderboard(storage));
  }
  try {
    const res = await fetch(url, { method: 'GET' });
    const data = await res.json();
    if (data && data.ok && Array.isArray(data.entries)) {
      const sorted = sortLeaderboard(data.entries);
      const store = resolveStorage(storage);
      if (store) {
        store.setItem(STORAGE_KEY, JSON.stringify(sorted));
      }
      return sorted;
    }
  } catch {
    // Offline or CORS fallback: use local cache
  }
  return sortLeaderboard(loadLeaderboard(storage));
}

/**
 * Pushes a run to Google Sheet (if configured) and updates local cache.
 */
export async function pushRunToSheet(payload, storage) {
  const url = getSheetUrl(storage);
  if (!url || typeof fetch !== 'function') return null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data && data.ok && Array.isArray(data.entries)) {
      const sorted = sortLeaderboard(data.entries);
      const store = resolveStorage(storage);
      if (store) {
        store.setItem(STORAGE_KEY, JSON.stringify(sorted));
      }
      return sorted;
    }
  } catch {
    // Graceful offline fallback
  }
  return null;
}

