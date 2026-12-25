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

    while (moveAccumulatorRef.value >= interval && this.status === 'playing') {
      moveAccumulatorRef.value -= interval;
      const stepEvents = this.step();
      events.push(...stepEvents);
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
    const pool = safeCells.length >= 5 ? safeCells : freeCells;

    const pickCell = (candidates) => {
      const idx = Math.floor(this.rng() * candidates.length);
      return candidates.splice(idx, 1)[0];
    };

    const workingPool = [...pool];
    const spawned = [];

    // Spawn only the next 3 books in canonical order (or fewer near #66 Revelation)
    const countToSpawn = Math.min(3, BIBLE_BOOKS.length - this.nextBookIndex);
    for (let offset = 0; offset < countToSpawn; offset++) {
      if (workingPool.length === 0) break;
      const book = BIBLE_BOOKS[this.nextBookIndex + offset];
      const cell = pickCell(workingPool);
      spawned.push({
        book,
        x: cell.x,
        z: cell.z,
        isTarget: offset === 0,
      });
    }

    this.booksOnBoard = spawned;
  }
}
