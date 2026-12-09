import {
  HIDDEN_ROWS,
  I_KICKS,
  JLSTZ_KICKS,
  LINES_PER_LEVEL,
  LOCK_DELAY,
  MAX_LOCK_RESETS,
  SPRINT_LINES,
  SYNC_WINDOW,
  ULTRA_DURATION,
  VISIBLE_ROWS,
  gravityFor,
  matrixFor
} from "./constants";
import type {
  ActivePiece,
  ClearEffect,
  EngineSnapshot,
  GameEvent,
  Hand,
  HandState,
  LockedCell,
  Mode,
  Phase,
  PieceType,
  Rotation,
  SavedRun,
  Settings,
  Stats
} from "./types";

type Collision = "board" | "piece" | null;
type Cell = LockedCell | null;

const otherHand = (hand: Hand): Hand => hand === "left" ? "right" : "left";
const clampRotation = (rotation: number): Rotation => ((rotation + 4) % 4) as Rotation;

export class DuoEngine {
  settings: Settings;
  mode: Mode = "marathon";
  phase: Phase = "title";
  board: Cell[][] = [];
  hands: Record<Hand, HandState>;
  stats: Stats = this.freshStats(0);
  events: GameEvent[] = [];
  clearEffects: ClearEffect[] = [];
  randomSides = false;
  teamSyncs = 0;
  pausedAt = 0;
  private pieceId = 0;
  private cellId = 0;

  constructor(settings: Settings) {
    this.settings = { ...settings };
    this.hands = { left: this.freshHand("left"), right: this.freshHand("right") };
    this.resetModel("title", 0);
  }

  private freshStats(startedAt: number): Stats {
    return { score: 0, lines: 0, level: 1, combo: -1, backToBack: false, startedAt, elapsed: 0, sprintFinishedAt: null };
  }

  private freshHand(hand: Hand): HandState {
    return {
      hand,
      bag: [],
      queue: [],
      active: null,
      hold: null,
      canHold: true,
      locks: 0,
      syncs: 0,
      lastLockAt: -Infinity,
      aiNextAt: 0,
      aiTargetX: 0,
      aiTargetRotation: 0
    };
  }

  get rows() {
    return HIDDEN_ROWS + VISIBLE_ROWS;
  }

  get width() {
    return this.settings.boardWidth;
  }

  snapshot(): EngineSnapshot {
    return {
      phase: this.phase,
      mode: this.mode,
      score: this.stats.score,
      lines: this.stats.lines,
      level: this.stats.level,
      elapsed: this.stats.elapsed,
      randomSides: this.randomSides,
      leftLocks: this.hands.left.locks,
      rightLocks: this.hands.right.locks,
      syncs: this.teamSyncs
    };
  }

  serializeRun(): SavedRun {
    const cloneHand = (hand: HandState): HandState => ({
      ...hand,
      bag: [...hand.bag],
      queue: [...hand.queue],
      active: hand.active ? { ...hand.active } : null
    });
    return {
      version: 1,
      savedAt: Date.now(),
      mode: this.mode,
      boardWidth: this.width,
      stats: { ...this.stats },
      board: this.board.map((row) => row.map((cell) => cell ? { ...cell } : null)),
      hands: { left: cloneHand(this.hands.left), right: cloneHand(this.hands.right) },
      randomSides: this.randomSides,
      teamSyncs: this.teamSyncs
    };
  }

  restoreRun(run: SavedRun, now: number) {
    const mode = (run.mode as string) === "progressive" ? "marathon" : run.mode;
    const validModes: Mode[] = ["marathon", "sprint", "ultra", "constant", "simple", "zen"];
    if (run.version !== 1 || run.boardWidth !== this.width || !validModes.includes(mode)) return false;
    if (!Array.isArray(run.board) || run.board.length !== this.rows || run.board.some((row) => !Array.isArray(row) || row.length !== this.width)) return false;
    if (!run.stats || ![run.stats.score, run.stats.lines, run.stats.level, run.stats.elapsed].every(Number.isFinite)) return false;
    if (!run.hands?.left || !run.hands?.right) return false;
    const pieceTypes: PieceType[] = ["I", "J", "L", "O", "S", "T", "Z"];
    const validActive = (piece: ActivePiece | null) => !piece || (pieceTypes.includes(piece.type) && [0, 1, 2, 3].includes(piece.rotation) && Number.isFinite(piece.x) && Number.isFinite(piece.y));
    if (!validActive(run.hands.left.active) || !validActive(run.hands.right.active)) return false;
    if (Object.values(run.hands).some((hand) => hand.hold && !pieceTypes.includes(hand.hold))) return false;
    const restoreHand = (saved: HandState, hand: Hand): HandState => ({
      ...saved,
      hand,
      bag: Array.isArray(saved.bag) ? saved.bag.filter((type) => pieceTypes.includes(type)) : [],
      queue: Array.isArray(saved.queue) ? saved.queue.filter((type) => pieceTypes.includes(type)) : [],
      active: saved.active && pieceTypes.includes(saved.active.type) ? {
        ...saved.active,
        hand,
        lastGravity: now,
        lockStarted: null
      } : null,
      lastLockAt: Number.isFinite(saved.lastLockAt) ? saved.lastLockAt : -Infinity
    });
    this.mode = mode;
    this.stats = { ...run.stats, startedAt: now - run.stats.elapsed };
    this.board = run.board.map((row) => row.map((cell) => cell ? { ...cell, lockedAt: now - 260 } : null));
    this.hands = { left: restoreHand(run.hands.left, "left"), right: restoreHand(run.hands.right, "right") };
    this.randomSides = Boolean(run.randomSides);
    this.teamSyncs = Number.isFinite(run.teamSyncs) ? run.teamSyncs : 0;
    this.phase = "paused";
    this.pausedAt = now;
    this.clearEffects = [];
    this.events = [];
    return true;
  }

  private resetModel(phase: Phase, now: number) {
    this.phase = phase;
    this.board = Array.from({ length: this.rows }, () => Array<Cell>(this.width).fill(null));
    this.hands = { left: this.freshHand("left"), right: this.freshHand("right") };
    this.stats = this.freshStats(now);
    this.randomSides = false;
    this.teamSyncs = 0;
    this.clearEffects = [];
    this.events = [];
    this.pausedAt = 0;
    for (const hand of ["left", "right"] as Hand[]) {
      this.fillQueue(this.hands[hand]);
      this.spawnPiece(this.hands[hand], now);
    }
  }

  start(mode: Mode, now: number) {
    this.mode = mode;
    this.resetModel("playing", now);
  }

  demo(now: number) {
    this.resetModel("title", now);
  }

  setMode(mode: Mode, now: number) {
    this.mode = mode;
    this.demo(now);
  }

  updateSettings(settings: Settings, now: number) {
    const widthChanged = settings.boardWidth !== this.settings.boardWidth;
    this.settings = { ...settings };
    if (widthChanged) this.demo(now);
  }

  pause(now: number) {
    if (this.phase !== "playing") return;
    this.phase = "paused";
    this.pausedAt = now;
  }

  resume(now: number) {
    if (this.phase !== "paused") return;
    const duration = now - this.pausedAt;
    this.phase = "playing";
    this.stats.startedAt += duration;
    for (const hand of Object.values(this.hands)) {
      hand.lastLockAt += duration;
      if (hand.active) {
        hand.active.lastGravity = now;
        if (hand.active.lockStarted !== null) hand.active.lockStarted += duration;
      }
    }
  }

  private fillQueue(hand: HandState) {
    while (hand.queue.length < 5) {
      if (hand.bag.length === 0) {
        hand.bag = ["I", "J", "L", "O", "S", "T", "Z"];
        for (let index = hand.bag.length - 1; index > 0; index -= 1) {
          const target = Math.floor(Math.random() * (index + 1));
          [hand.bag[index], hand.bag[target]] = [hand.bag[target], hand.bag[index]];
        }
      }
      hand.queue.push(hand.bag.pop()!);
    }
  }

  private spawnPiece(hand: HandState, now: number, heldType?: PieceType) {
    this.fillQueue(hand);
    const type = heldType ?? hand.queue.shift()!;
    this.fillQueue(hand);
    const side = hand.hand;
    const matrix = matrixFor(type, 0);
    const half = this.width / 2;
    const halfStart = side === "left" ? 0 : half;
    const fixedX = halfStart + Math.floor((half - matrix[0].length) / 2);
    const x = this.randomSides ? Math.floor(Math.random() * (this.width - matrix[0].length + 1)) : fixedX;
    const base: ActivePiece = {
      id: ++this.pieceId,
      hand: hand.hand,
      side,
      type,
      rotation: 0,
      x,
      y: HIDDEN_ROWS - 1,
      lastGravity: now,
      lockStarted: null,
      lockResets: 0,
      lastAction: "spawn",
      rotationKick: 0
    };
    let spawned = false;
    for (let offset = 0; offset < HIDDEN_ROWS; offset += 1) {
      const candidate = { ...base, y: HIDDEN_ROWS - 1 - offset };
      if (!this.collision(candidate)) {
        hand.active = candidate;
        spawned = true;
        break;
      }
    }
    if (!spawned) {
      hand.active = null;
      if (this.phase === "playing") this.finish("over", now, hand.hand);
      return false;
    }
    hand.canHold = true;
    hand.aiNextAt = now + 180;
    this.chooseAITarget(hand);
    return true;
  }

  cells(piece: ActivePiece, rotation = piece.rotation) {
    const matrix = matrixFor(piece.type, rotation);
    const result: { x: number; y: number }[] = [];
    matrix.forEach((row, y) => row.forEach((value, x) => {
      if (value) result.push({ x: piece.x + x, y: piece.y + y });
    }));
    return result;
  }

  private boardBounds() {
    return { min: 0, max: this.width - 1 };
  }

  collision(piece: ActivePiece, dx = 0, dy = 0, rotation = piece.rotation): Collision {
    const bounds = this.boardBounds();
    const other = this.hands[otherHand(piece.hand)].active;
    const otherCells = other && other.id !== piece.id ? new Set(this.cells(other).map((cell) => `${cell.x},${cell.y}`)) : new Set<string>();
    const matrix = matrixFor(piece.type, rotation);
    for (let y = 0; y < matrix.length; y += 1) {
      for (let x = 0; x < matrix[y].length; x += 1) {
        if (!matrix[y][x]) continue;
        const boardX = piece.x + x + dx;
        const boardY = piece.y + y + dy;
        if (boardX < bounds.min || boardX > bounds.max || boardY < 0 || boardY >= this.rows) return "board";
        if (this.board[boardY][boardX]) return "board";
        if (otherCells.has(`${boardX},${boardY}`)) return "piece";
      }
    }
    return null;
  }

  ghostY(hand: Hand) {
    const piece = this.hands[hand].active;
    if (!piece) return 0;
    let y = piece.y;
    while (!this.collision(piece, 0, y - piece.y + 1)) y += 1;
    return y;
  }

  private resetLock(piece: ActivePiece, now: number) {
    if (this.collision(piece, 0, 1) === "board") {
      if (piece.lockStarted !== null && piece.lockResets < MAX_LOCK_RESETS) {
        piece.lockResets += 1;
        piece.lockStarted = now;
      }
    } else {
      piece.lockStarted = null;
    }
  }

  move(hand: Hand, direction: -1 | 1, now: number, quiet = false) {
    if (!this.canControl() || !this.hands[hand].active) return false;
    const piece = this.hands[hand].active!;
    if (this.collision(piece, direction, 0)) return false;
    piece.x += direction;
    piece.lastAction = "move";
    this.resetLock(piece, now);
    if (!quiet) this.emit("move", hand, now);
    return true;
  }

  rotate(hand: Hand, direction: 1 | -1, now: number) {
    if (!this.canControl() || !this.hands[hand].active) return false;
    const piece = this.hands[hand].active!;
    if (piece.type === "O") return true;
    const rotation = clampRotation(piece.rotation + direction);
    const table = piece.type === "I" ? I_KICKS : JLSTZ_KICKS;
    const tests = table[`${piece.rotation}>${rotation}`] ?? [[0, 0]];
    for (let index = 0; index < tests.length; index += 1) {
      const [dx, dy] = tests[index];
      if (!this.collision(piece, dx, dy, rotation)) {
        piece.rotation = rotation;
        piece.x += dx;
        piece.y += dy;
        piece.lastAction = "rotate";
        piece.rotationKick = index;
        this.resetLock(piece, now);
        this.emit("rotate", hand, now);
        return true;
      }
    }
    return false;
  }

  softDrop(hand: Hand, now: number) {
    if (!this.canControl() || !this.hands[hand].active) return false;
    const piece = this.hands[hand].active!;
    if (this.collision(piece, 0, 1)) {
      if (this.collision(piece, 0, 1) === "board" && piece.lockStarted === null) piece.lockStarted = now;
      return false;
    }
    piece.y += 1;
    piece.lastGravity = now;
    piece.lockStarted = null;
    piece.lastAction = "drop";
    this.stats.score += 1;
    this.emit("softDrop", hand, now);
    return true;
  }

  hardDrop(hand: Hand, now: number) {
    if (!this.canControl() || !this.hands[hand].active) return false;
    const piece = this.hands[hand].active!;
    let distance = 0;
    while (!this.collision(piece, 0, 1)) {
      piece.y += 1;
      distance += 1;
    }
    this.stats.score += distance * 2;
    piece.lastAction = "drop";
    this.emit("hardDrop", hand, now);
    if (this.collision(piece, 0, 1) === "piece") {
      piece.lastGravity = now;
      piece.lockStarted = null;
      this.emit("clink", hand, now);
      return false;
    }
    this.lockPiece(this.hands[hand], now);
    return true;
  }

  hold(hand: Hand, now: number) {
    if (!this.canControl()) return false;
    const state = this.hands[hand];
    if (!state.active || !state.canHold) return false;
    const current = state.active.type;
    const swapped = state.hold;
    state.hold = current;
    state.active = null;
    const spawned = this.spawnPiece(state, now, swapped ?? undefined);
    state.canHold = false;
    this.emit("hold", hand, now);
    return spawned;
  }

  private canControl() {
    return this.phase === "playing" || this.phase === "title";
  }

  private isTSpin(piece: ActivePiece) {
    if (piece.type !== "T" || piece.lastAction !== "rotate") return false;
    const centerX = piece.x + 1;
    const centerY = piece.y + 1;
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    let occupied = 0;
    for (const [dx, dy] of corners) {
      const x = centerX + dx;
      const y = centerY + dy;
      const bounds = this.boardBounds();
      if (x < bounds.min || x > bounds.max || y < 0 || y >= this.rows || this.board[y][x]) occupied += 1;
    }
    return occupied >= 3;
  }

  private lockPiece(hand: HandState, now: number) {
    const piece = hand.active;
    if (!piece) return;
    const tSpin = this.isTSpin(piece);
    const cells = this.cells(piece);
    if (cells.some((cell) => cell.y < HIDDEN_ROWS)) {
      this.finish("over", now, hand.hand);
      return;
    }
    for (const cell of cells) this.board[cell.y][cell.x] = { id: ++this.cellId, hand: hand.hand, lockedAt: now };
    hand.active = null;
    hand.locks += 1;
    hand.lastLockAt = now;
    const synced = now - this.hands[otherHand(hand.hand)].lastLockAt <= SYNC_WINDOW;
    if (synced) {
      this.teamSyncs += 1;
      hand.syncs += 1;
    }
    this.emit("lock", hand, now);

    const clearedRows: number[] = [];
    this.board.forEach((row, y) => {
      if (row.every(Boolean)) clearedRows.push(y);
    });
    const count = clearedRows.length;
    if (count) {
      this.clearEffects.push({ rows: clearedRows, startedAt: now });
      this.board = this.board.filter((_, y) => !clearedRows.includes(y));
      this.board.unshift(...Array.from({ length: count }, () => Array<Cell>(this.width).fill(null)));
      this.reseatOther(hand.hand, clearedRows, now);
    }

    const normalScores = [0, 100, 300, 500, 800];
    const tSpinScores = [400, 800, 1200, 1600, 1600];
    const difficult = count === 4 || tSpin;
    let points = (tSpin ? tSpinScores[count] : normalScores[count]) * this.stats.level;
    if (difficult && this.stats.backToBack) points = Math.floor(points * 1.5);
    if (count) {
      this.stats.combo += 1;
      if (this.stats.combo > 0) points += 50 * this.stats.combo * this.stats.level;
      this.stats.backToBack = difficult;
    } else {
      this.stats.combo = -1;
    }
    if (count && this.board.every((row) => row.every((cell) => cell === null))) {
      points += [0, 1000, 2000, 3000, 4000][count] * this.stats.level;
    }
    if (synced) points += 250 * this.stats.level;
    this.stats.score += points;
    this.stats.lines += count;
    const previousLevel = this.stats.level;
    this.stats.level = Math.floor(this.stats.lines / LINES_PER_LEVEL) + 1;

    const names = ["", "SINGLE", "DOUBLE", "TRIPLE", "TETRIS"];
    let text = synced && count === 4 ? "SYNC TETRIS" : tSpin ? "T-SPIN" : names[count];
    if (synced && count !== 4) text = count ? `SYNC ${names[count]}` : "DUO SYNC";
    if (count && this.board.every((row) => row.every((cell) => cell === null))) text = "PERFECT CLEAR";
    if (count || synced || tSpin) this.emit("clear", hand, now, text, `${points.toLocaleString()} PTS`, count, points);
    if (synced) this.emit("sync", hand, now);
    if (this.stats.level > previousLevel) {
      this.emit("level", hand, now, `LEVEL ${this.stats.level}`, this.mode === "marathon" ? "LANES ACCELERATE" : "LEVEL UP");
      const threshold = ["marathon", "sprint", "ultra"].includes(this.mode) ? 3 : this.mode === "constant" ? 5 : Infinity;
      if (!this.randomSides && this.stats.level >= threshold) {
        this.randomSides = true;
        this.emit("randomSides", hand, now, "SPAWN SIDES RANDOM", "BOTH HANDS MAY SHARE A SIDE");
      }
    }

    if (this.mode === "sprint" && this.stats.lines >= SPRINT_LINES) {
      this.stats.sprintFinishedAt = now;
      this.stats.elapsed = now - this.stats.startedAt;
      this.finish("victory", now);
      return;
    }
    if (!this.spawnPiece(hand, now) && this.phase === "title") this.demo(now);
  }

  private reseatOther(lockingHand: Hand, clearedRows: number[], now: number) {
    const other = this.hands[otherHand(lockingHand)].active;
    if (!other) return;
    const lowest = Math.max(...this.cells(other).map((cell) => cell.y));
    const shift = clearedRows.filter((row) => row > lowest).length;
    other.y = Math.min(this.rows - 1, other.y + shift);
    let attempts = 0;
    while (this.collision(other) && attempts < this.rows) {
      other.y -= 1;
      attempts += 1;
    }
    if (this.collision(other)) {
      this.finish("over", now, other.hand);
      return;
    }
    other.lockStarted = null;
  }

  private finish(phase: "over" | "victory", now: number, _hand?: Hand) {
    if (this.phase === "title") {
      this.demo(now);
      return;
    }
    if (phase === "over" && this.mode === "zen") {
      const stats = this.stats;
      const randomSides = this.randomSides;
      const teamSyncs = this.teamSyncs;
      this.resetModel("playing", now);
      this.stats = stats;
      this.teamSyncs = teamSyncs;
      if (randomSides) {
        this.randomSides = true;
        for (const hand of Object.values(this.hands)) this.spawnPiece(hand, now);
      }
      this.emit("level", undefined, now, "ZEN RESET", "BOARD CLEARED");
      return;
    }
    this.phase = phase;
    this.stats.elapsed = now - this.stats.startedAt;
    this.emit(phase === "over" ? "gameOver" : "victory", undefined, now, phase === "over" ? "GRIDLOCK" : this.mode === "ultra" ? "3 MINUTES COMPLETE" : "40 LINES COMPLETE");
  }

  private updateHand(hand: HandState, now: number) {
    const piece = hand.active;
    if (!piece) return;
    const collision = this.collision(piece, 0, 1);
    if (collision === "piece") {
      piece.lockStarted = null;
      piece.lastGravity = now;
      return;
    }
    if (collision === "board") {
      if (piece.lockStarted === null) piece.lockStarted = now;
      if (now - piece.lockStarted >= LOCK_DELAY) this.lockPiece(hand, now);
      return;
    }
    piece.lockStarted = null;
    if (now - piece.lastGravity >= gravityFor(this.stats.level, this.mode)) {
      piece.y += 1;
      piece.lastGravity = now;
    }
  }

  update(now: number) {
    if (this.phase !== "playing" && this.phase !== "title") return;
    if (this.phase === "playing") {
      this.stats.elapsed = now - this.stats.startedAt;
      if (this.mode === "ultra" && this.stats.elapsed >= ULTRA_DURATION) {
        this.finish("victory", this.stats.startedAt + ULTRA_DURATION);
        return;
      }
    }
    this.clearEffects = this.clearEffects.filter((effect) => now - effect.startedAt < 340);
    for (const hand of Object.values(this.hands)) {
      if (this.phase === "title") this.updateAI(hand, now);
      this.updateHand(hand, now);
    }
  }

  private chooseAITarget(hand: HandState) {
    const piece = hand.active;
    if (!piece) return;
    let bestScore = -Infinity;
    let bestX = piece.x;
    let bestRotation: Rotation = piece.rotation;
    const bounds = this.boardBounds();
    for (let rotation = 0; rotation < 4; rotation += 1) {
      for (let x = bounds.min - 3; x <= bounds.max + 1; x += 1) {
        const candidate = { ...piece, x, rotation: rotation as Rotation };
        if (this.collision(candidate)) continue;
        while (!this.collision(candidate, 0, 1)) candidate.y += 1;
        const simulated = this.board.map((row) => row.map(Boolean));
        for (const cell of this.cells(candidate)) {
          if (cell.y >= 0 && cell.y < this.rows) simulated[cell.y][cell.x] = true;
        }
        const heights = Array(this.width).fill(0);
        let holes = 0;
        let clears = 0;
        for (let y = 0; y < this.rows; y += 1) {
          if (simulated[y].every(Boolean)) clears += 1;
          for (let xIndex = 0; xIndex < this.width; xIndex += 1) {
            if (simulated[y][xIndex] && !heights[xIndex]) heights[xIndex] = this.rows - y;
            if (heights[xIndex] && !simulated[y][xIndex]) holes += 1;
          }
        }
        const bumpiness = heights.slice(1).reduce((sum, height, index) => sum + Math.abs(height - heights[index]), 0);
        const aggregate = heights.reduce((sum, height) => sum + height, 0);
        const value = clears * 14 - holes * 8 - bumpiness * 0.45 - aggregate * 0.3 + Math.random() * 0.2;
        if (value > bestScore) {
          bestScore = value;
          bestX = x;
          bestRotation = rotation as Rotation;
        }
      }
    }
    hand.aiTargetX = bestX;
    hand.aiTargetRotation = bestRotation;
  }

  private updateAI(hand: HandState, now: number) {
    const piece = hand.active;
    if (!piece || now < hand.aiNextAt) return;
    hand.aiNextAt = now + 90;
    if (piece.rotation !== hand.aiTargetRotation) {
      this.rotate(hand.hand, 1, now);
      return;
    }
    if (piece.x < hand.aiTargetX) {
      this.move(hand.hand, 1, now, true);
      return;
    }
    if (piece.x > hand.aiTargetX) {
      this.move(hand.hand, -1, now, true);
      return;
    }
    this.hardDrop(hand.hand, now);
  }

  private emit(type: GameEvent["type"], hand: Hand | HandState | undefined, now: number, text?: string, detail?: string, lines?: number, score?: number) {
    const resolvedHand = typeof hand === "string" ? hand : hand?.hand;
    this.events.push({ type, hand: resolvedHand, text, detail, lines, score, at: now });
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }
}
