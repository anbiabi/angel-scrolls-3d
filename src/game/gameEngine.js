import { BIBLE_BOOKS, MILESTONE_REWARDS } from '../data/bibleBooks.js';

export const GRID_SIZE = 18;
export const BOOK_TIMER_SECONDS = 30.0;
export const BASE_MOVE_INTERVAL = 0.28; // seconds per grid step (~3.6 tiles/sec)
export const MIN_MOVE_INTERVAL = 0.19;

export const DIRECTIONS = {
  UP: { x: 0, z: -1 },
  DOWN: { x: 0, z: 1 },
  LEFT: { x: -1, z: 0 },
  RIGHT: { x: 1, z: 0 },
};

function isOpposite(a, b) {
  return a.x === -b.x && a.z === -b.z;
}

function chebyshev(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
}

function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Pure game engine for Angel Scrolls 3D.
 * Manages grid movement, turn queuing, 6-second book timer,
 * canonical book ordering, decoy spawning, scoring, and milestones.
 */
export class AngelGameEngine {
  constructor({ gridSize = GRID_SIZE, rng = Math.random } = {}) {
    this.gridSize = gridSize;
    this.rng = rng;
    this.reset();
  }

  reset() {
    const mid = Math.floor(this.gridSize / 2);
    this.snake = [
      { x: mid, z: mid },
      { x: mid - 1, z: mid },
      { x: mid - 2, z: mid },
    ];
    this.prevSnake = this.snake.map((seg) => ({ ...seg }));
    this.direction = DIRECTIONS.RIGHT;
    this.turnQueue = [];

    this.nextBookIndex = 0; // 0..65 (0 => Genesis)
    this.score = 0;
    this.streak = 0;
    this.timeLeft = BOOK_TIMER_SECONDS;
    this.totalElapsed = 0;

    this.status = 'idle'; // 'idle' | 'playing' | 'gameover' | 'victory'
    this.endReason = '';
    this.lastEvent = null;

    this.booksOnBoard = [];
    this.spawnBooks();
  }

  start() {
    this.reset();
    this.status = 'playing';
  }

  pause() {
    if (this.status === 'playing') {
      this.status = 'paused';
    }
  }

  resume() {
    if (this.status === 'paused') {
      this.status = 'playing';
    }
  }

  get moveInterval() {
    // Gentle speed ramp as player gathers more books
    const progress = this.nextBookIndex / BIBLE_BOOKS.length;
    return Math.max(
      MIN_MOVE_INTERVAL,
      BASE_MOVE_INTERVAL - progress * (BASE_MOVE_INTERVAL - MIN_MOVE_INTERVAL) * 0.75
    );
  }

  get expectedBook() {
    return BIBLE_BOOKS[this.nextBookIndex] || null;
  }

  get gatheredCount() {
    return this.nextBookIndex;
  }

  queueDirection(dir) {
    if (this.status !== 'playing') return;
    const lastPlanned =
      this.turnQueue.length > 0
        ? this.turnQueue[this.turnQueue.length - 1]
        : this.direction;

    if (dir === lastPlanned || (dir.x === lastPlanned.x && dir.z === lastPlanned.z)) {
      return;
    }
    if (isOpposite(dir, lastPlanned)) {
      return;
    }
    if (this.turnQueue.length < 2) {
      this.turnQueue.push(dir);
    }
  }

  /**
   * Advance game state by dt seconds.
   * Returns an array of events emitted during this frame.
   */
  update(dt, moveAccumulatorRef) {
    const events = [];
    if (this.status !== 'playing') return events;

    this.totalElapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    if (this.timeLeft <= 0) {
      const expected = this.expectedBook;
      this.status = 'gameover';
      this.endReason = `${BOOK_TIMER_SECONDS}-second timer expired before gathering #${expected.order} ${expected.name}!`;
      events.push({ type: 'gameover', reason: 'timeout', message: this.endReason });
      return events;
    }

    moveAccumulatorRef.value += dt;
    const interval = this.moveInterval;
    let steps = 0;

    while (moveAccumulatorRef.value >= interval && this.status === 'playing' && steps < 4) {
      moveAccumulatorRef.value -= interval;
      const stepEvents = this.step();
      events.push(...stepEvents);
      steps += 1;
    }

    return events;
  }

  step() {
    const events = [];
    if (this.status !== 'playing') return events;

    if (this.turnQueue.length > 0) {
      this.direction = this.turnQueue.shift();
    }

    this.prevSnake = this.snake.map((seg) => ({ ...seg }));

    const head = this.snake[0];
    // Permeable walls: wrap around to the opposite side
    const nextHead = {
      x: (head.x + this.direction.x + this.gridSize) % this.gridSize,
      z: (head.z + this.direction.z + this.gridSize) % this.gridSize,
    };

    const hitBookIndex = this.booksOnBoard.findIndex(
      (b) => b.x === nextHead.x && b.z === nextHead.z
    );
    const willGrow =
      hitBookIndex !== -1 &&
      this.booksOnBoard[hitBookIndex].book.order === this.expectedBook.order;

    // Self collision (ignore tail tip if not growing)
    const bodyToCheck = willGrow ? this.snake : this.snake.slice(0, -1);
    if (bodyToCheck.some((seg) => seg.x === nextHead.x && seg.z === nextHead.z)) {
      this.status = 'gameover';
      this.endReason = 'Crossed your own angelic light trail!';
      events.push({ type: 'gameover', reason: 'self', message: this.endReason });
      return events;
    }

    this.snake.unshift(nextHead);
    if (!willGrow) {
      this.snake.pop();
    }

    if (hitBookIndex !== -1) {
      const eaten = this.booksOnBoard[hitBookIndex].book;
      const expected = this.expectedBook;

      if (eaten.order !== expected.order) {
        this.status = 'gameover';
        this.endReason = `Wrong order! Gathered #${eaten.order} ${eaten.name} instead of #${expected.order} ${expected.name}.`;
        events.push({
          type: 'gameover',
          reason: 'wrong_order',
          eaten,
          expected,
          message: this.endReason,
        });
        return events;
      }

      // Correct book!
      this.streak += 1;
      const speedBonus = Math.round(this.timeLeft * 25);
      const bookPoints = 100 + speedBonus;
      let milestone = MILESTONE_REWARDS[eaten.order] || null;
      const milestoneBonus = milestone ? milestone.bonus : 0;

      this.score += bookPoints + milestoneBonus;
      this.nextBookIndex += 1;
      this.timeLeft = BOOK_TIMER_SECONDS;

      events.push({
        type: 'book_eaten',
        book: eaten,
        points: bookPoints,
        speedBonus,
        milestone,
        position: { ...nextHead },
      });

      if (this.nextBookIndex >= BIBLE_BOOKS.length) {
        this.status = 'victory';
        this.booksOnBoard = [];
        this.endReason = 'All 66 Books gathered from Genesis to Revelation!';
        events.push({ type: 'victory', score: this.score, elapsed: this.totalElapsed });
        return events;
      }

      this.spawnBooks();
    }

    return events;
  }

  spawnBooks() {
    const expected = this.expectedBook;
    if (!expected) {
      this.booksOnBoard = [];
      return;
    }

    const occupied = new Set(this.snake.map((s) => `${s.x},${s.z}`));
    const head = this.snake[0];

    const freeCells = [];
    for (let x = 0; x < this.gridSize; x++) {
      for (let z = 0; z < this.gridSize; z++) {
        if (!occupied.has(`${x},${z}`)) {
          const dist = Math.abs(x - head.x) + Math.abs(z - head.z);
          freeCells.push({ x, z, dist });
        }
      }
    }

    // Prefer cells at least 3 tiles away from head so books don't spawn right in front of the angel
    const safeCells = freeCells.filter((c) => c.dist >= 3);
    const pool = shuffle(safeCells.length >= 6 ? safeCells : freeCells, this.rng);

    const DECOY_COUNT = 2;
    const chosenCells = [];
    for (let count = 0; count < DECOY_COUNT + 1; count += 1) {
      const cell = pool.find(
        (candidate) =>
          !chosenCells.some((c) => c.x === candidate.x && c.z === candidate.z) &&
          chosenCells.every((c) => chebyshev(c, candidate) >= 2)
      );
      if (!cell) break;
      chosenCells.push(cell);
    }

    if (chosenCells.length === 0) {
      this.booksOnBoard = [];
      return;
    }

    // Build randomized decoy list: prefer nearby canonical books + random books from the rest
    const priority = [];
    const seen = new Set([this.nextBookIndex]);
    const addIndex = (idx) => {
      if (idx < 0 || idx >= BIBLE_BOOKS.length || seen.has(idx)) return;
      seen.add(idx);
      priority.push(idx);
    };

    for (let offset = 1; offset <= 4; offset += 1) addIndex(this.nextBookIndex + offset);
    for (let offset = 1; offset <= 3; offset += 1) addIndex(this.nextBookIndex - offset);

    const rest = [];
    for (let idx = 0; idx < BIBLE_BOOKS.length; idx += 1) {
      if (!seen.has(idx)) rest.push(idx);
    }
    for (const idx of shuffle(rest, this.rng)) {
      if (priority.length >= 8) break;
      addIndex(idx);
    }

    const decoyIndices = shuffle(priority, this.rng).slice(0, DECOY_COUNT);
    const pickupIndices = [this.nextBookIndex, ...decoyIndices].slice(0, chosenCells.length);
    const spawned = pickupIndices.map((idx, pos) => ({
      book: BIBLE_BOOKS[idx],
      x: chosenCells[pos].x,
      z: chosenCells[pos].z,
      isTarget: idx === this.nextBookIndex,
    }));

    this.booksOnBoard = shuffle(spawned, this.rng);
  }
}
