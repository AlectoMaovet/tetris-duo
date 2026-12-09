import type { Mode, PieceType, Rotation, Settings } from "./types";

export const VISIBLE_ROWS = 20;
export const HIDDEN_ROWS = 4;
export const LINES_PER_LEVEL = 5;
export const LOCK_DELAY = 560;
export const MAX_LOCK_RESETS = 15;
export const CRYSTALLIZE_MS = 260;
export const SYNC_WINDOW = 650;
export const SPRINT_LINES = 40;
export const ULTRA_DURATION = 180_000;

export const SHAPES: Record<PieceType, number[][]> = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  O: [[1, 1], [1, 1]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]]
};

const rotateCW = (matrix: number[][]) => matrix[0].map((_, x) => matrix.map((row) => row[x]).reverse());

export const ROTATIONS = Object.fromEntries(
  Object.entries(SHAPES).map(([type, matrix]) => {
    const rotations = [matrix];
    for (let index = 0; index < 3; index += 1) rotations.push(rotateCW(rotations[rotations.length - 1]));
    return [type, rotations];
  })
) as Record<PieceType, number[][][]>;

const kicks = (entries: Record<string, [number, number][]>) => entries;

export const JLSTZ_KICKS = kicks({
  "0>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "1>0": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "1>2": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "2>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "2>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  "3>2": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "3>0": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "0>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
});

export const I_KICKS = kicks({
  "0>1": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "1>0": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "1>2": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  "2>1": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "2>3": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "3>2": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "3>0": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "0>3": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
});

export const DEFAULT_SETTINGS: Settings = {
  palette: "emerald",
  boardWidth: 10,
  das: 135,
  arr: 32,
  ghost: true,
  guides: true,
  emblems: true,
  recoil: true,
  spaceAction: "left",
  sfxVolume: 0.65,
  muted: false,
  bgm: false
};

export const PALETTES = {
  emerald: { left: "#35e7a1", right: "#ff4967", leftRgb: [53, 231, 161], rightRgb: [255, 73, 103] },
  lime: { left: "#b7f34a", right: "#ff3d2e", leftRgb: [183, 243, 74], rightRgb: [255, 61, 46] },
  accessible: { left: "#32d5ed", right: "#ffb638", leftRgb: [50, 213, 237], rightRgb: [255, 182, 56] }
} as const;

export const MODES = ["marathon", "sprint", "ultra", "constant", "simple", "zen"] as const;

export const MODE_LABELS = {
  marathon: "MARATHON",
  sprint: "40L SPRINT",
  ultra: "ULTRA",
  constant: "CONSTANT SPEED",
  simple: "SIMPLE",
  zen: "ZEN"
} as const;

export const MODE_OVERVIEWS: Record<Mode, { description: string; rules: [string, string, string] }> = {
  marathon: {
    description: "An endless score chase: clear lines with both hands and survive before the grid reaches the top. Speed rises every 5 lines, and pieces can spawn on either side from level 3.",
    rules: ["Survive and score", "Faster every 5 lines", "Random sides from level 3"]
  },
  sprint: {
    description: "40L Sprint is a 40-line sprint: clear 40 lines as quickly as possible and beat your personal-best time. Fall speed stays fixed, with random spawn sides from level 3.",
    rules: ["Clear 40 lines", "Fixed fall speed", "Random sides from level 3"]
  },
  ultra: {
    description: "Ultra is a three-minute score sprint: earn as many points as possible before time runs out. Fall speed stays fixed, with random spawn sides from level 3.",
    rules: ["Highest score in 3:00", "Fixed fall speed", "Random sides from level 3"]
  },
  constant: {
    description: "An endless score chase at one fixed fall speed. Survive as long as possible while the pace stays steady; from level 5, pieces can spawn on either side.",
    rules: ["Survive and score", "Fixed fall speed", "Random sides from level 5"]
  },
  simple: {
    description: "A predictable endless mode for learning both control schemes. Each hand always keeps its own spawn side, and the fall speed stays fixed while you chase a high score.",
    rules: ["Survive and score", "Fixed fall speed", "Dedicated spawn sides"]
  },
  zen: {
    description: "A relaxed endless run with no game over. When the stack reaches the top, the board clears but your score and progress carry on; fall speed and spawn sides stay fixed.",
    rules: ["No game over", "Fixed fall speed", "Board resets at the top"]
  }
};

export const PIECE_EMBLEMS: Record<PieceType, string> = {
  I: "Ⅰ",
  J: "Ⅱ",
  L: "Ⅲ",
  O: "◇",
  S: "⌁",
  T: "⊤",
  Z: "ϟ"
};

export function gravityFor(level: number, mode: Mode) {
  if (mode !== "marathon") return 840;
  const progress = Math.min(19, Math.max(0, level - 1)) / 19;
  return 720 * Math.pow(30 / 720, progress);
}

export function matrixFor(type: PieceType, rotation: Rotation) {
  return ROTATIONS[type][rotation];
}
