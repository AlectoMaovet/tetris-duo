import { CRYSTALLIZE_MS, HIDDEN_ROWS, LOCK_DELAY, PALETTES, PIECE_EMBLEMS, VISIBLE_ROWS, matrixFor } from "./constants";
import type { DuoEngine } from "./engine";
import type { ActivePiece, Hand } from "./types";

type RGB = [number, number, number];
const CELL = 40;
const WHITE: RGB = [238, 241, 243];
const mix = (a: RGB, b: RGB, amount: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * amount),
  Math.round(a[1] + (b[1] - a[1]) * amount),
  Math.round(a[2] + (b[2] - a[2]) * amount)
];
const rgb = (color: RGB, alpha = 1) => `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;

export class GameRenderer {
  private context: CanvasRenderingContext2D;
  private tileCache = new Map<string, HTMLCanvasElement>();

  constructor(private canvas: HTMLCanvasElement, private engine: DuoEngine) {
    this.context = canvas.getContext("2d")!;
  }

  private handRGB(hand: Hand): RGB {
    const palette = PALETTES[this.engine.settings.palette];
    return [...(hand === "left" ? palette.leftRgb : palette.rightRgb)] as RGB;
  }

  private rounded(x: number, y: number, size: number, radius: number) {
    const context = this.context;
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + size, y, x + size, y + size, radius);
    context.arcTo(x + size, y + size, x, y + size, radius);
    context.arcTo(x, y + size, x, y, radius);
    context.arcTo(x, y, x + size, y, radius);
    context.closePath();
  }

  private tile(x: number, y: number, color: RGB, active: boolean, emblem = "", rim = 0) {
    if (rim > 0) {
      this.paintTile(x, y, color, active, emblem, rim);
      return;
    }
    const key = `${color.join(",")}:${active}:${emblem}:${this.engine.settings.emblems}`;
    let sprite = this.tileCache.get(key);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = CELL;
      sprite.height = CELL;
      const boardContext = this.context;
      this.context = sprite.getContext("2d")!;
      this.paintTile(0, 0, color, active, emblem);
      this.context = boardContext;
      this.tileCache.set(key, sprite);
    }
    this.context.drawImage(sprite, x, y);
  }

  private paintTile(x: number, y: number, color: RGB, active: boolean, emblem = "", rim = 0) {
    const context = this.context;
    const gap = 2;
    const size = CELL - gap * 2;
    const light = active ? mix(color, WHITE, 0.5) : mix(color, WHITE, 0.28);
    const dark = active ? mix(color, [0, 0, 0], 0.48) : mix(color, [0, 0, 0], 0.52);
    context.save();
    if (active) {
      context.shadowColor = rgb(color, 0.45);
      context.shadowBlur = 13;
    }
    const gradient = context.createLinearGradient(x, y, x + CELL, y + CELL);
    gradient.addColorStop(0, rgb(light));
    gradient.addColorStop(0.18, rgb(color));
    gradient.addColorStop(0.7, rgb(mix(color, dark, 0.25)));
    gradient.addColorStop(1, rgb(dark));
    this.rounded(x + gap, y + gap, size, 5);
    context.fillStyle = gradient;
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = `rgba(255,255,255,${active ? 0.28 : 0.2})`;
    context.lineWidth = 0.8;
    context.stroke();
    this.rounded(x + 5, y + 5, CELL - 10, 3);
    context.strokeStyle = "rgba(255,255,255,.08)";
    context.stroke();
    context.beginPath();
    context.moveTo(x + 8, y + 6);
    context.lineTo(x + CELL - 8, y + 6);
    context.strokeStyle = "rgba(255,255,255,.38)";
    context.lineWidth = 1;
    context.stroke();
    if (rim > 0) {
      this.rounded(x + 1, y + 1, CELL - 2, 5);
      context.strokeStyle = `rgba(255,255,255,${rim})`;
      context.lineWidth = 2;
      context.stroke();
    }
    if (emblem && this.engine.settings.emblems) {
      context.fillStyle = active ? "rgba(0,0,0,.22)" : "rgba(0,0,0,.25)";
      context.font = "11px 'SFMono-Regular', monospace";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(emblem, x + CELL / 2, y + CELL / 2 + 1);
    }
    context.restore();
  }

  private drawGhost(piece: ActivePiece, ghostY: number) {
    const context = this.context;
    const color = this.handRGB(piece.hand);
    const matrix = matrixFor(piece.type, piece.rotation);
    context.save();
    context.strokeStyle = rgb(color, 0.42);
    context.lineWidth = 1.4;
    matrix.forEach((row, localY) => row.forEach((value, localX) => {
      if (!value) return;
      const x = (piece.x + localX) * CELL;
      const y = (ghostY + localY - HIDDEN_ROWS) * CELL;
      if (y < 0) return;
      const length = 8;
      const pad = 5;
      context.beginPath();
      context.moveTo(x + pad + length, y + pad); context.lineTo(x + pad, y + pad); context.lineTo(x + pad, y + pad + length);
      context.moveTo(x + CELL - pad - length, y + pad); context.lineTo(x + CELL - pad, y + pad); context.lineTo(x + CELL - pad, y + pad + length);
      context.moveTo(x + pad, y + CELL - pad - length); context.lineTo(x + pad, y + CELL - pad); context.lineTo(x + pad + length, y + CELL - pad);
      context.moveTo(x + CELL - pad - length, y + CELL - pad); context.lineTo(x + CELL - pad, y + CELL - pad); context.lineTo(x + CELL - pad, y + CELL - pad - length);
      context.stroke();
    }));
    context.restore();
  }

  private drawGuides(piece: ActivePiece) {
    const cells = this.engine.cells(piece);
    const columns = [...new Set(cells.map((cell) => cell.x))];
    const color = this.handRGB(piece.hand);
    const context = this.context;
    context.save();
    for (const column of columns) {
      const gradient = context.createLinearGradient(0, 0, 0, this.canvas.height);
      gradient.addColorStop(0, rgb(color, 0.02));
      gradient.addColorStop(1, rgb(color, 0.13));
      context.fillStyle = gradient;
      context.fillRect(column * CELL + CELL / 2 - 0.5, 0, 1, this.canvas.height);
    }
    context.restore();
  }

  private drawLockBar(piece: ActivePiece, now: number) {
    if (piece.lockStarted === null) return;
    const progress = Math.min(1, (now - piece.lockStarted) / LOCK_DELAY);
    const cells = this.engine.cells(piece);
    const minX = Math.min(...cells.map((cell) => cell.x)) * CELL;
    const maxY = (Math.max(...cells.map((cell) => cell.y)) - HIDDEN_ROWS + 1) * CELL;
    const width = Math.max(...cells.map((cell) => cell.x)) * CELL + CELL - minX;
    const color = this.handRGB(piece.hand);
    this.context.fillStyle = "rgba(255,255,255,.09)";
    this.context.fillRect(minX, maxY + 4, width, 2);
    this.context.fillStyle = rgb(color, 0.8);
    this.context.fillRect(minX, maxY + 4, width * (1 - progress), 2);
  }

  private drawClearEffects(now: number) {
    const context = this.context;
    for (const effect of this.engine.clearEffects) {
      const progress = (now - effect.startedAt) / 340;
      for (const row of effect.rows) {
        const y = (row - HIDDEN_ROWS) * CELL;
        if (y < 0) continue;
        const alpha = Math.max(0, 1 - progress);
        const beam = context.createLinearGradient(0, y, 0, y + CELL);
        beam.addColorStop(0, "rgba(255,255,255,0)");
        beam.addColorStop(0.45, `rgba(255,255,255,${alpha * 0.85})`);
        beam.addColorStop(0.55, `rgba(255,255,255,${alpha})`);
        beam.addColorStop(1, "rgba(255,255,255,0)");
        context.fillStyle = beam;
        context.fillRect(0, y, this.canvas.width, CELL);
        for (let shard = 0; shard < this.engine.width * 3; shard += 1) {
          const seed = Math.sin(shard * 91.17 + row * 7.31) * 43758.5453;
          const random = seed - Math.floor(seed);
          const originX = (shard / (this.engine.width * 3)) * this.canvas.width;
          const direction = originX < this.canvas.width / 2 ? -1 : 1;
          const x = originX + direction * progress * (25 + random * 80);
          const shardY = y + CELL / 2 + (random - 0.5) * progress * 110 + progress * progress * 40;
          const gray = Math.round(135 + random * 110);
          context.save();
          context.globalAlpha = alpha;
          context.fillStyle = `rgb(${gray},${gray},${gray})`;
          context.translate(x, shardY);
          context.rotate(progress * (random - 0.5) * 8);
          context.fillRect(-2, -2, 3 + random * 5, 3 + random * 5);
          context.restore();
        }
      }
    }
  }

  draw(now: number) {
    const width = this.engine.width * CELL;
    const height = VISIBLE_ROWS * CELL;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const context = this.context;
    context.clearRect(0, 0, width, height);
    const background = context.createRadialGradient(width / 2, height * 0.35, 20, width / 2, height / 2, height * 0.7);
    background.addColorStop(0, "#11171d");
    background.addColorStop(1, "#080c11");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "rgba(190,205,215,.055)";
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 0; x <= this.engine.width; x += 1) {
      context.moveTo(x * CELL + 0.5, 0); context.lineTo(x * CELL + 0.5, height);
    }
    for (let y = 0; y <= VISIBLE_ROWS; y += 1) {
      context.moveTo(0, y * CELL + 0.5); context.lineTo(width, y * CELL + 0.5);
    }
    context.stroke();

    for (let y = HIDDEN_ROWS; y < this.engine.rows; y += 1) {
      for (let x = 0; x < this.engine.width; x += 1) {
        const cell = this.engine.board[y][x];
        if (!cell) continue;
        const age = now - cell.lockedAt;
        const crystallizing = age < CRYSTALLIZE_MS;
        const origin = crystallizing ? this.handRGB(cell.hand) : ([132, 137, 142] as RGB);
        const drain = crystallizing ? age / CRYSTALLIZE_MS : 1;
        let color = mix(origin, [132, 137, 142], drain);
        const snap = crystallizing ? Math.max(0, 1 - age / 75) * 0.72 : 0;
        color = mix(color, WHITE, snap);
        this.tile(x * CELL, (y - HIDDEN_ROWS) * CELL, color, false, "", crystallizing ? 1 - drain : 0);
      }
    }

    for (const hand of ["left", "right"] as Hand[]) {
      const piece = this.engine.hands[hand].active;
      if (!piece) continue;
      if (this.engine.settings.guides) this.drawGuides(piece);
      if (this.engine.settings.ghost) this.drawGhost(piece, this.engine.ghostY(hand));
    }
    for (const hand of ["left", "right"] as Hand[]) {
      const piece = this.engine.hands[hand].active;
      if (!piece) continue;
      const color = this.handRGB(hand);
      for (const cell of this.engine.cells(piece)) {
        if (cell.y < HIDDEN_ROWS) continue;
        this.tile(cell.x * CELL, (cell.y - HIDDEN_ROWS) * CELL, color, true, PIECE_EMBLEMS[piece.type]);
      }
      this.drawLockBar(piece, now);
    }
    this.drawClearEffects(now);
  }
}
