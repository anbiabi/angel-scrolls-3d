import test from 'node:test';
import assert from 'node:assert/strict';

import { BIBLE_BOOKS } from '../src/data/bibleBooks.js';
import { BOOK_TRANSLATIONS, getLocalizedBookName } from '../src/data/i18nBooks.js';
import { AngelGameEngine, BOOK_TIMER_SECONDS, DIRECTIONS } from '../src/game/gameEngine.js';
import {
  canUsePlayerUnderEmail,
  isEmailVerified,
  loadLeaderboard,
  recordPlayerRun,
  requestEmailVerificationCode,
  setSheetUrl,
  verifyEmailCode,
} from '../src/storage/leaderboard.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('BIBLE_BOOKS contains all 66 canonical books from Genesis to Revelation', () => {
  assert.equal(BIBLE_BOOKS.length, 66);
  assert.equal(BIBLE_BOOKS[0].name, 'Genesis');
  assert.equal(BIBLE_BOOKS[0].order, 1);
  assert.equal(BIBLE_BOOKS[38].name, 'Malachi');
  assert.equal(BIBLE_BOOKS[39].name, 'Matthew');
  assert.equal(BIBLE_BOOKS[65].name, 'Revelation');
  assert.equal(BIBLE_BOOKS[65].order, 66);
});

test('eating the right book advances order and resets the 24-second timer', () => {
  const engine = new AngelGameEngine({ gridSize: 18, rng: () => 0.5 });
  engine.start();

  // Place Genesis right in front of the angel head
  const head = engine.snake[0];
  engine.booksOnBoard = [
    { book: BIBLE_BOOKS[0], x: head.x + 1, z: head.z, isTarget: true },
  ];
  engine.timeLeft = 4.0;

  const events = engine.step();
  assert.equal(engine.status, 'playing');
  assert.equal(engine.gatheredCount, 1);
  assert.equal(engine.expectedBook.name, 'Exodus');
  assert.equal(engine.timeLeft, BOOK_TIMER_SECONDS);
  assert.equal(BOOK_TIMER_SECONDS, 24.0);
  assert.equal(events.some((e) => e.type === 'book_eaten'), true);
});

test('eating a book in the wrong order triggers immediate game over', () => {
  const engine = new AngelGameEngine({ gridSize: 18, rng: () => 0.5 });
  engine.start();

  const head = engine.snake[0];
  // Put Exodus (#2) in front when Genesis (#1) is expected
  engine.booksOnBoard = [
    { book: BIBLE_BOOKS[1], x: head.x + 1, z: head.z, isTarget: false },
  ];

  const events = engine.step();
  assert.equal(engine.status, 'gameover');
  assert.equal(events[0].type, 'gameover');
  assert.equal(events[0].reason, 'wrong_order');
});

test('24-second timer expiry triggers game over', () => {
  const engine = new AngelGameEngine({ gridSize: 18, rng: () => 0.5 });
  engine.start();
  const acc = { value: 0 };

  // Advance 24.05 seconds without eating
  const events = engine.update(24.05, acc);
  assert.equal(engine.status, 'gameover');
  assert.equal(events.some((e) => e.type === 'gameover' && e.reason === 'timeout'), true);
});

test('walls are permeable and wrap the angel to the opposite side', () => {
  const engine = new AngelGameEngine({ gridSize: 18, rng: () => 0.5 });
  engine.start();
  engine.booksOnBoard = [];
  engine.snake = [
    { x: 17, z: 5 },
    { x: 16, z: 5 },
    { x: 15, z: 5 },
  ];
  engine.direction = DIRECTIONS.RIGHT;

  const events = engine.step();
  assert.equal(engine.status, 'playing');
  assert.deepEqual(engine.snake[0], { x: 0, z: 5 });
  assert.equal(events.length, 0);
});

test('board spawns target book plus 2 unique randomized decoys spaced apart', () => {
  const engine = new AngelGameEngine({ gridSize: 18, rng: () => 0.37 });
  engine.start();

  assert.equal(engine.booksOnBoard.length, 3);
  const orders = engine.booksOnBoard.map((b) => b.book.order);
  // Target book (#1 Genesis) must be present and all 3 must be distinct
  assert.equal(orders.includes(1), true);
  assert.equal(new Set(orders).size, 3);
  assert.equal(engine.booksOnBoard.filter((b) => b.isTarget).length, 1);

  // Every pair of books must be separated by at least 2 tiles (Chebyshev distance)
  for (let i = 0; i < engine.booksOnBoard.length; i += 1) {
    for (let j = i + 1; j < engine.booksOnBoard.length; j += 1) {
      const a = engine.booksOnBoard[i];
      const b = engine.booksOnBoard[j];
      const dist = Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
      assert.ok(dist >= 2, `Expected books to be spaced >= 2 apart, got ${dist}`);
    }
  }

  // Near #66 Revelation, still spawns 3 books containing Revelation + 2 decoys
  engine.nextBookIndex = 65;
  engine.spawnBooks();
  assert.equal(engine.booksOnBoard.length, 3);
  assert.equal(engine.booksOnBoard.some((b) => b.book.name === 'Revelation' && b.isTarget), true);
  assert.equal(new Set(engine.booksOnBoard.map((b) => b.book.order)).size, 3);
});

test('gathering #66 Revelation triggers victory', () => {
  const engine = new AngelGameEngine({ gridSize: 18, rng: () => 0.5 });
  engine.start();
  engine.nextBookIndex = 65; // Revelation

  const head = engine.snake[0];
  engine.direction = DIRECTIONS.RIGHT;
  engine.booksOnBoard = [
    { book: BIBLE_BOOKS[65], x: head.x + 1, z: head.z, isTarget: true },
  ];

  const events = engine.step();
  assert.equal(engine.status, 'victory');
  assert.equal(engine.gatheredCount, 66);
  assert.equal(events.some((e) => e.type === 'victory'), true);
});

test('leaderboard keeps highest score per player and ranks completed players first', () => {
  const store = createMemoryStorage();

  recordPlayerRun({ playerName: 'Hannah', score: 900, booksGathered: 8, completed: false }, store);
  // Lower subsequent score should NOT overwrite Hannah's 900
  const second = recordPlayerRun(
    { playerName: 'hannah', score: 350, booksGathered: 3, completed: false },
    store
  );
  assert.equal(second.playerRecord.highScore, 900);
  assert.equal(second.playerRecord.bestBooks, 8);
  assert.equal(second.isNewHighScore, false);

  // David completes all 66 books
  recordPlayerRun(
    { playerName: 'David', score: 12500, booksGathered: 66, completed: true, elapsedSeconds: 185 },
    store
  );

  const board = loadLeaderboard(store);
  assert.equal(board.length, 2);
  assert.equal(board[0].name, 'David');
  assert.equal(board[0].completed, true);
  assert.equal(board[1].name, 'hannah');
  assert.equal(board[1].highScore, 900);
});

test('all 5 supported languages have 66 Bible book translations', () => {
  for (const lang of ['ko', 'fr', 'zh', 'es']) {
    assert.equal(BOOK_TRANSLATIONS[lang].length, 66);
  }
  assert.equal(getLocalizedBookName(1, 'ko'), '창세기');
  assert.equal(getLocalizedBookName(66, 'ko'), '요한계시록');
  assert.equal(getLocalizedBookName(1, 'fr'), 'Genèse');
  assert.equal(getLocalizedBookName(1, 'zh'), '创世记');
  assert.equal(getLocalizedBookName(1, 'es'), 'Génesis');
});

test('email registration allows at most 2 players per email', () => {
  const store = createMemoryStorage();
  const email = 'family@example.com';

  recordPlayerRun({ email, playerName: 'Noah', score: 400, booksGathered: 3 }, store);
  recordPlayerRun({ email, playerName: 'Ruth', score: 600, booksGathered: 5 }, store);

  // Existing player under the same email is allowed
  assert.equal(canUsePlayerUnderEmail(email, 'Noah', store).allowed, true);

  // 3rd new player under the same email is rejected
  const third = canUsePlayerUnderEmail(email, 'Esther', store);
  assert.equal(third.allowed, false);

  const rejected = recordPlayerRun(
    { email, playerName: 'Esther', score: 999, booksGathered: 9 },
    store
  );
  assert.ok(rejected.error);
  assert.equal(loadLeaderboard(store).length, 2);
});

test('first-time email verification protocol requires valid 6-digit code and remembers verified email', async () => {
  const store = createMemoryStorage();
  setSheetUrl('https://script.google.com/macros/s/fake-id/exec', store);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, opts) => {
    const body = JSON.parse(opts.body);
    if (body.action === 'send_code') {
      return { json: async () => ({ ok: true, sent: true }) };
    }
    if (body.action === 'verify_code') {
      return {
        json: async () =>
          body.code === '123456'
            ? { ok: true, verified: true }
            : { ok: false, error: 'Incorrect verification code.' },
      };
    }
    return { json: async () => ({ ok: false }) };
  };

  try {
    const email = 'pilgrim@example.com';
    assert.equal(isEmailVerified(email, store), false);

    const sendRes = await requestEmailVerificationCode(email, store);
    assert.equal(sendRes.ok, true);

    const badVerify = await verifyEmailCode(email, '000000', store);
    assert.equal(badVerify.ok, false);
    assert.equal(isEmailVerified(email, store), false);

    const goodVerify = await verifyEmailCode(email, '123456', store);
    assert.equal(goodVerify.ok, true);
    assert.equal(isEmailVerified(email, store), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('pause freezes timer and movement until resume is called', () => {
  const engine = new AngelGameEngine({ gridSize: 18, rng: () => 0.5 });
  engine.start();
  const acc = { value: 0 };
  const initialHead = { ...engine.snake[0] };

  engine.pause();
  assert.equal(engine.status, 'paused');

  const pausedEvents = engine.update(10.0, acc);
  assert.equal(pausedEvents.length, 0);
  assert.equal(engine.timeLeft, BOOK_TIMER_SECONDS);
  assert.deepEqual(engine.snake[0], initialHead);

  engine.resume();
  assert.equal(engine.status, 'playing');
  engine.update(0.3, acc);
  assert.ok(engine.timeLeft < BOOK_TIMER_SECONDS);
});
