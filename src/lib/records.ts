import { MODES } from "../game/constants";
import type { EngineSnapshot, Mode, ModeRecord, StoredRecords } from "../game/types";

type LegacyRecords = Omit<Partial<StoredRecords>, "modes"> & { modes?: Partial<Record<Mode | "progressive", ModeRecord>> };

const numberOrZero = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
const sprintTime = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

export function emptyRecords(): StoredRecords {
  return {
    bestScore: 0,
    sprintBest: null,
    modes: Object.fromEntries(MODES.map((mode) => [mode, { bestScore: 0, bestLines: 0, sprintBest: null }])) as Record<Mode, ModeRecord>
  };
}

export function normalizeRecords(value: unknown): StoredRecords {
  const source = value && typeof value === "object" ? value as LegacyRecords : {};
  const records = emptyRecords();
  for (const mode of MODES) {
    const candidate = source.modes?.[mode] ?? (mode === "marathon" ? source.modes?.progressive : undefined);
    if (!candidate) continue;
    records.modes[mode] = {
      bestScore: numberOrZero(candidate.bestScore),
      bestLines: numberOrZero(candidate.bestLines),
      sprintBest: sprintTime(candidate.sprintBest)
    };
  }
  if (!source.modes) {
    records.modes.marathon.bestScore = numberOrZero(source.bestScore);
    records.modes.sprint.sprintBest = sprintTime(source.sprintBest);
  }
  records.bestScore = Math.max(numberOrZero(source.bestScore), ...MODES.map((mode) => records.modes[mode].bestScore));
  const sprintBests = [sprintTime(source.sprintBest), ...MODES.map((mode) => records.modes[mode].sprintBest)].filter((value): value is number => value !== null);
  records.sprintBest = sprintBests.length ? Math.min(...sprintBests) : null;
  return records;
}

export function updateRecords(value: StoredRecords, snapshot: EngineSnapshot): StoredRecords {
  const records = normalizeRecords(value);
  const previous = records.modes[snapshot.mode];
  const isBest = snapshot.score > previous.bestScore || (snapshot.score === previous.bestScore && previous.bestLines === 0);
  const sprintBest = snapshot.mode === "sprint" && snapshot.phase === "victory"
    ? Math.min(previous.sprintBest ?? Number.POSITIVE_INFINITY, snapshot.elapsed)
    : previous.sprintBest;
  records.modes[snapshot.mode] = {
    bestScore: Math.max(previous.bestScore, snapshot.score),
    bestLines: isBest ? snapshot.lines : previous.bestLines,
    sprintBest: sprintBest ?? null
  };
  return normalizeRecords(records);
}

export function mergeRecords(left: StoredRecords, right: StoredRecords): StoredRecords {
  const a = normalizeRecords(left);
  const b = normalizeRecords(right);
  const merged = emptyRecords();
  for (const mode of MODES) {
    const first = a.modes[mode];
    const second = b.modes[mode];
    const best = second.bestScore > first.bestScore || (second.bestScore === first.bestScore && second.bestLines > first.bestLines) ? second : first;
    const times = [first.sprintBest, second.sprintBest].filter((value): value is number => value !== null);
    merged.modes[mode] = { ...best, sprintBest: times.length ? Math.min(...times) : null };
  }
  return normalizeRecords({
    bestScore: Math.max(a.bestScore, b.bestScore),
    sprintBest: a.sprintBest === null ? b.sprintBest : b.sprintBest === null ? a.sprintBest : Math.min(a.sprintBest, b.sprintBest),
    modes: merged.modes
  });
}
