import { BIBLE_BOOKS } from './data/bibleBooks.js';
import { getLocalizedBookName } from './data/i18nBooks.js';
import { AngelGameEngine, BOOK_TIMER_SECONDS, DIRECTIONS, GRID_SIZE } from './game/gameEngine.js';
import { AngelScene3D } from './game/scene3d.js';
import { HeavenlyAudio } from './audio/heavenlyAudio.js';
import {
  canUsePlayerUnderEmail,
  getLastPlayerName,
  getPlayersForEmail,
  getRegisteredEmail,
  getSavedLanguage,
  getSheetUrl,
  isEmailVerified,
  isValidEmail,
  loadLeaderboard,
  normalizeEmail,
  normalizePlayerName,
  pushRunToSheet,
  recordPlayerRun,
  requestEmailVerificationCode,
  setLastPlayerName,
  setRegisteredEmail,
  setSavedLanguage,
  setSheetUrl,
  sortLeaderboard,
  syncLeaderboardFromSheet,
  verifyEmailCode,
} from './storage/leaderboard.js';

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

const engine = new AngelGameEngine({ gridSize: GRID_SIZE });
const audio = new HeavenlyAudio();

const canvasContainer = document.getElementById('canvas-container');
const scene3d = new AngelScene3D(canvasContainer, GRID_SIZE);

// HUD elements
const hudScore = document.getElementById('hud-score');
const hudProgress = document.getElementById('hud-progress');
const hudBookPrompt = document.getElementById('hud-book-prompt');
const hudTimer = document.getElementById('hud-timer');
const timerBarFill = document.getElementById('timer-bar-fill');
const hudPlayer = document.getElementById('hud-player');
const milestoneBanner = document.getElementById('milestone-banner');
const muteBtn = document.getElementById('mute-btn');
const guideToggle = document.getElementById('guide-toggle');
const languageSelect = document.getElementById('language-select');
muteBtn.textContent = audio.muted ? '🔇 Muted' : '🔊 Sound';

// Overlays
const startOverlay = document.getElementById('start-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const resumeBtn = document.getElementById('resume-btn');
const endOverlay = document.getElementById('end-overlay');
const emailOverlay = document.getElementById('email-overlay');
const leaderboardOverlay = document.getElementById('leaderboard-overlay');

const playerNameInput = document.getElementById('player-name-input');
const startError = document.getElementById('start-error');
const startBtn = document.getElementById('start-btn');
const openLeaderboardBtn = document.getElementById('open-leaderboard-btn');

const endTitle = document.getElementById('end-title');
const endReason = document.getElementById('end-reason');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endBooks = document.getElementById('end-books');
const playAgainBtn = document.getElementById('play-again-btn');
const endLeaderboardBtn = document.getElementById('end-leaderboard-btn');
const changePlayerBtn = document.getElementById('change-player-btn');

// Email gate elements
const emailInput = document.getElementById('email-input');
const verifyCodeRow = document.getElementById('verify-code-row');
const verifyCodeInput = document.getElementById('verify-code-input');
const emailStatus = document.getElementById('email-status');
const emailError = document.getElementById('email-error');
const emailPlayersWrap = document.getElementById('email-players-wrap');
const emailPlayersList = document.getElementById('email-players-list');
const emailContinueBtn = document.getElementById('email-continue-btn');
const emailCancelBtn = document.getElementById('email-cancel-btn');

// Leaderboard elements
const leaderboardBody = document.getElementById('leaderboard-body');
const sheetUrlInput = document.getElementById('sheet-url-input');
const saveSheetBtn = document.getElementById('save-sheet-btn');
const closeLeaderboardBtn = document.getElementById('close-leaderboard-btn');

let activeLanguage = getSavedLanguage();
languageSelect.value = activeLanguage;
scene3d.setLanguage(activeLanguage);

let activeEmail = getRegisteredEmail();
let activePlayerName = getLastPlayerName() || '';
if (activePlayerName && activePlayerName !== 'Pilgrim') {
  playerNameInput.value = activePlayerName;
} else {
  activePlayerName = '';
  playerNameInput.value = '';
}

let guidedMode = false;
let lastTickSecond = null;
let milestoneTimeout = null;
let pendingEmailAction = null; // 'leaderboard' | 'switch_player'
const moveAccumulator = { value: 0 };

function showMilestone(text) {
  milestoneBanner.textContent = text;
  milestoneBanner.classList.add('visible');
  if (milestoneTimeout) clearTimeout(milestoneTimeout);
  milestoneTimeout = setTimeout(() => {
    milestoneBanner.classList.remove('visible');
  }, 2600);
}

function updateHUD() {
  hudScore.textContent = engine.score.toLocaleString();
  hudProgress.textContent = `${engine.gatheredCount} / ${BIBLE_BOOKS.length}`;

  const expected = engine.expectedBook;
  if (!expected) {
    hudBookPrompt.textContent = 'All 66 Complete!';
  } else if (guidedMode) {
    hudBookPrompt.textContent = `#${expected.order} ${getLocalizedBookName(expected.order, activeLanguage)}`;
  } else if (engine.gatheredCount === 0) {
    hudBookPrompt.textContent = `Book #1 (${expected.division})`;
  } else {
    const prev = BIBLE_BOOKS[engine.gatheredCount - 1];
    hudBookPrompt.textContent = `Book #${expected.order} (after ${getLocalizedBookName(prev.order, activeLanguage)})`;
  }

  const t = Math.max(0, engine.timeLeft);
  hudTimer.textContent = `${t.toFixed(1)}s`;
  const pct = (t / BOOK_TIMER_SECONDS) * 100;
  timerBarFill.style.width = `${pct}%`;

  if (t <= 5.0 && engine.status === 'playing') {
    hudTimer.classList.add('urgent');
    timerBarFill.classList.add('urgent');
    const sec = Math.ceil(t);
    if (sec !== lastTickSecond && sec > 0) {
      lastTickSecond = sec;
      audio.playTimerTick();
    }
  } else {
    hudTimer.classList.remove('urgent');
    timerBarFill.classList.remove('urgent');
    lastTickSecond = null;
  }
}

function renderLeaderboard(entriesOverride) {
  const entries = entriesOverride || sortLeaderboard(loadLeaderboard());
  leaderboardBody.innerHTML = '';

  if (entries.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = `<td colspan="5" class="empty-row">No pilgrims recorded yet. Gather the 66 books to claim #1!</td>`;
    leaderboardBody.appendChild(row);
    return;
  }

  const normEmail = normalizeEmail(activeEmail);
  const currentKey = normEmail
    ? `${normEmail}::${normalizePlayerName(activePlayerName).toLowerCase()}`
    : normalizePlayerName(activePlayerName).toLowerCase();

  entries.forEach((entry, idx) => {
    const row = document.createElement('tr');
    if (activePlayerName && entry.key === currentKey) {
      row.classList.add('current-player');
    }

    const rankBadge = idx === 0 ? '👑 #1' : `#${idx + 1}`;
    const statusBadge = entry.completed
      ? `<span class="badge-complete">66/66 ✨</span>`
      : `${entry.bestBooks}/66`;

    row.innerHTML = `
      <td>${rankBadge}</td>
      <td>${escapeHtml(entry.name)}</td>
      <td>${statusBadge}</td>
      <td><strong>${entry.highScore.toLocaleString()}</strong></td>
      <td>${entry.runs || 1}</td>
    `;
    leaderboardBody.appendChild(row);
  });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderEmailPlayersPreview(email) {
  const players = getPlayersForEmail(email);
  emailPlayersList.innerHTML = '';
  if (players.length === 0) {
    emailPlayersWrap.classList.add('hidden');
    return;
  }
  emailPlayersWrap.classList.remove('hidden');
  players.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'secondary-btn';
    btn.textContent = `${p.name} (${p.highScore})`;
    btn.addEventListener('click', () => {
      activeEmail = normalizeEmail(email);
      setRegisteredEmail(activeEmail);
      playerNameInput.value = p.name;
      activePlayerName = p.name;
      emailOverlay.classList.add('hidden');
      endOverlay.classList.add('hidden');
      startOverlay.classList.remove('hidden');
      startError.classList.add('hidden');
    });
    emailPlayersList.appendChild(btn);
  });
}

let awaitingCodeForEmail = '';
let pendingRunForEmail = null;

function resetEmailModalState(emailValue = '') {
  awaitingCodeForEmail = '';
  verifyCodeRow.classList.add('hidden');
  verifyCodeInput.value = '';
  emailStatus.classList.add('hidden');
  emailError.classList.add('hidden');
  const norm = normalizeEmail(emailValue);
  emailContinueBtn.textContent = isEmailVerified(norm) ? 'Continue' : 'Send Verification Code';
  emailContinueBtn.disabled = false;
}

async function proceedAfterEmailVerified(email) {
  activeEmail = email;
  setRegisteredEmail(email);

  if (pendingRunForEmail && pendingRunForEmail.playerName) {
    const boundRun = { ...pendingRunForEmail, email: activeEmail };
    const res = recordPlayerRun(boundRun);
    if (!res.error) {
      await pushRunToSheet(boundRun);
    }
    pendingRunForEmail = null;
  }

  emailOverlay.classList.add('hidden');

  if (pendingEmailAction === 'leaderboard') {
    openLeaderboardModal();
  } else if (pendingEmailAction === 'switch_player') {
    endOverlay.classList.add('hidden');
    startOverlay.classList.remove('hidden');
    playerNameInput.focus();
  }
}

function requireEmailFor(action) {
  pendingEmailAction = action;
  if (activeEmail && isValidEmail(activeEmail) && isEmailVerified(activeEmail) && action === 'leaderboard') {
    openLeaderboardModal();
    return;
  }
  emailInput.value = activeEmail || '';
  resetEmailModalState(emailInput.value);
  renderEmailPlayersPreview(emailInput.value);
  emailOverlay.classList.remove('hidden');
  emailInput.focus();
}

async function openLeaderboardModal() {
  sheetUrlInput.value = getSheetUrl();
  renderLeaderboard();
  leaderboardOverlay.classList.remove('hidden');
  const synced = await syncLeaderboardFromSheet();
  renderLeaderboard(synced);
}

function startGame() {
  const rawName = playerNameInput.value.trim().replace(/\s+/g, ' ');
  if (!rawName) {
    startError.textContent = "enter a player's name";
    startError.classList.remove('hidden');
    playerNameInput.focus();
    return;
  }

  const candidateName = normalizePlayerName(rawName);
  if (activeEmail && isValidEmail(activeEmail)) {
    const check = canUsePlayerUnderEmail(activeEmail, candidateName);
    if (!check.allowed) {
      startError.textContent = check.reason;
      startError.classList.remove('hidden');
      return;
    }
  }
  startError.classList.add('hidden');

  activePlayerName = candidateName;
  setLastPlayerName(activePlayerName);
  playerNameInput.value = activePlayerName;
  hudPlayer.textContent = activePlayerName;

  startOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  emailOverlay.classList.add('hidden');
  leaderboardOverlay.classList.add('hidden');

  moveAccumulator.value = 0;
  lastTickSecond = null;
  engine.start();
  updateHUD();
}

function pauseGame() {
  if (engine.status !== 'playing') return;
  engine.pause();
  audio.playPause(true);
  pauseOverlay.classList.remove('hidden');
}

function resumeGame() {
  if (engine.status !== 'paused') return;
  pauseOverlay.classList.add('hidden');
  lastTime = performance.now();
  audio.playPause(false);
  engine.resume();
}

async function handleRunFinished(isVictory) {
  const payload = {
    email: activeEmail,
    playerName: activePlayerName,
    name: activePlayerName,
    score: engine.score,
    booksGathered: engine.gatheredCount,
    completed: isVictory,
    elapsedSeconds: engine.totalElapsed,
  };

  const result = recordPlayerRun(payload);
  if (activeEmail && isEmailVerified(activeEmail)) {
    pushRunToSheet(payload).catch(() => {});
  } else {
    pendingRunForEmail = payload;
  }

  endTitle.textContent = isVictory
    ? 'Heavenly Victory! 66 / 66'
    : 'Flight Ended';
  endTitle.className = isVictory ? 'victory-title' : 'gameover-title';

  endReason.textContent = engine.endReason;
  endScore.textContent = engine.score.toLocaleString();
  const bestVal = result.playerRecord ? result.playerRecord.highScore : engine.score;
  endBest.textContent = `${bestVal.toLocaleString()}${
    result.isNewHighScore ? ' (New Best!)' : ''
  }`;
  endBooks.textContent = `${engine.gatheredCount} / ${BIBLE_BOOKS.length}`;

  endOverlay.classList.remove('hidden');
}

// Language selector
languageSelect.addEventListener('change', () => {
  activeLanguage = languageSelect.value;
  setSavedLanguage(activeLanguage);
  scene3d.setLanguage(activeLanguage);
  updateHUD();
});

// Button listeners
startBtn.addEventListener('click', startGame);
playerNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') startGame();
});

playAgainBtn.addEventListener('click', startGame);
resumeBtn.addEventListener('click', resumeGame);
changePlayerBtn.addEventListener('click', () => requireEmailFor('switch_player'));

// Auto-pause when leaving page/tab (web), window (PC), or app screen (phone)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame();
});
window.addEventListener('blur', pauseGame);
window.addEventListener('pagehide', pauseGame);

openLeaderboardBtn.addEventListener('click', () => requireEmailFor('leaderboard'));
endLeaderboardBtn.addEventListener('click', () => requireEmailFor('leaderboard'));

emailInput.addEventListener('input', () => {
  resetEmailModalState(emailInput.value);
  renderEmailPlayersPreview(emailInput.value);
});

emailContinueBtn.addEventListener('click', async () => {
  const email = normalizeEmail(emailInput.value);
  if (!isValidEmail(email)) {
    emailError.textContent = 'Please enter a valid email address.';
    emailError.classList.remove('hidden');
    return;
  }
  emailError.classList.add('hidden');

  if (isEmailVerified(email)) {
    proceedAfterEmailVerified(email);
    return;
  }

  emailContinueBtn.disabled = true;

  if (awaitingCodeForEmail !== email) {
    emailContinueBtn.textContent = 'Sending...';
    const res = await requestEmailVerificationCode(email);
    emailContinueBtn.disabled = false;

    if (!res.ok) {
      emailError.textContent = res.error || 'Could not send verification code.';
      emailError.classList.remove('hidden');
      emailContinueBtn.textContent = 'Send Verification Code';
      return;
    }

    if (res.alreadyVerified) {
      proceedAfterEmailVerified(email);
      return;
    }

    awaitingCodeForEmail = email;
    verifyCodeRow.classList.remove('hidden');
    emailStatus.textContent = `6-digit verification code sent to ${email}.`;
    emailStatus.classList.remove('hidden');
    emailContinueBtn.textContent = 'Verify & Continue';
    verifyCodeInput.focus();
    return;
  }

  emailContinueBtn.textContent = 'Verifying...';
  const verifyRes = await verifyEmailCode(email, verifyCodeInput.value);
  emailContinueBtn.disabled = false;

  if (!verifyRes.ok) {
    emailError.textContent = verifyRes.error || 'Verification failed.';
    emailError.classList.remove('hidden');
    emailContinueBtn.textContent = 'Verify & Continue';
    return;
  }

  proceedAfterEmailVerified(email);
});

emailCancelBtn.addEventListener('click', () => {
  emailOverlay.classList.add('hidden');
});

saveSheetBtn.addEventListener('click', async () => {
  setSheetUrl(sheetUrlInput.value);
  const synced = await syncLeaderboardFromSheet();
  renderLeaderboard(synced);
});

closeLeaderboardBtn.addEventListener('click', () => {
  leaderboardOverlay.classList.add('hidden');
});

muteBtn.addEventListener('click', () => {
  const muted = audio.toggleMute();
  muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
});

guideToggle.addEventListener('click', () => {
  guidedMode = !guidedMode;
  guideToggle.textContent = guidedMode ? '📖 Guided: ON' : '📖 Guided: OFF';
  updateHUD();
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  if (engine.status === 'paused') {
    if (e.key === 'p' || e.key === 'P' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      resumeGame();
    }
    return;
  }
  if (engine.status !== 'playing') return;

  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    e.preventDefault();
    pauseGame();
    return;
  }

  switch (e.key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      e.preventDefault();
      engine.queueDirection(DIRECTIONS.UP);
      break;
    case 'ArrowDown':
    case 's':
    case 'S':
      e.preventDefault();
      engine.queueDirection(DIRECTIONS.DOWN);
      break;
    case 'ArrowLeft':
    case 'a':
    case 'A':
      e.preventDefault();
      engine.queueDirection(DIRECTIONS.LEFT);
      break;
    case 'ArrowRight':
    case 'd':
    case 'D':
      e.preventDefault();
      engine.queueDirection(DIRECTIONS.RIGHT);
      break;
  }
});

// Touch / mobile swipe & D-pad support
let touchStart = null;
canvasContainer.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
}, { passive: true });

canvasContainer.addEventListener('touchend', (e) => {
  if (!touchStart || engine.status !== 'playing') return;
  const dx = e.changedTouches[0].clientX - touchStart.x;
  const dy = e.changedTouches[0].clientY - touchStart.y;
  touchStart = null;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    engine.queueDirection(dx > 0 ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT);
  } else {
    engine.queueDirection(dy > 0 ? DIRECTIONS.DOWN : DIRECTIONS.UP);
  }
}, { passive: true });

document.querySelectorAll('[data-dir]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dir = DIRECTIONS[btn.dataset.dir];
    if (dir) engine.queueDirection(dir);
  });
});

// Main animation loop
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now / 1000;

  if (engine.status === 'playing') {
    const events = engine.update(dt, moveAccumulator);
    for (const ev of events) {
      if (ev.type === 'book_eaten') {
        scene3d.spawnBurst(ev.position.x, ev.position.z, 0xffe073, ev.milestone ? 34 : 16);
        if (ev.milestone) {
          audio.playMilestone();
          showMilestone(`✨ ${ev.milestone.label} (+${ev.milestone.bonus})`);
        } else {
          audio.playBookGathered(ev.book.order);
        }
      } else if (ev.type === 'gameover') {
        audio.playGameOver();
        handleRunFinished(false);
      } else if (ev.type === 'victory') {
        scene3d.spawnBurst(engine.snake[0].x, engine.snake[0].z, 0xfff3a8, 55);
        audio.playVictory();
        handleRunFinished(true);
      }
    }
    updateHUD();
  }

  const alpha =
    engine.status === 'playing'
      ? Math.min(1, moveAccumulator.value / engine.moveInterval)
      : 1;

  scene3d.render(engine, alpha, dt, elapsed);
}

updateHUD();
requestAnimationFrame(animate);
