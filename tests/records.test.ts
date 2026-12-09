import test from "node:test";
import assert from "node:assert/strict";
import type { EngineSnapshot } from "../src/game/types";
import { emptyRecords, mergeRecords, normalizeRecords, updateRecords } from "../src/lib/records";

const snapshot = (changes: Partial<EngineSnapshot> = {}): EngineSnapshot => ({
  phase: "playing",
  mode: "marathon",
  score: 0,
  lines: 0,
  level: 1,
  elapsed: 1000,
  randomSides: false,
  leftLocks: 0,
  rightLocks: 0,
  syncs: 0,
  ...changes
});

test("legacy records migrate without losing global or per-mode bests", () => {
  const records = normalizeRecords({ bestScore: 12000, sprintBest: 54321 });
  assert.equal(records.bestScore, 12000);
  assert.equal(records.sprintBest, 54321);
  assert.equal(records.modes.marathon.bestScore, 12000);
  assert.equal(records.modes.sprint.sprintBest, 54321);
  assert.equal(normalizeRecords({ modes: emptyRecords().modes }).sprintBest, null);
});

test("legacy mode records migrate to Marathon", () => {
  const records = normalizeRecords({ modes: { progressive: { bestScore: 900, bestLines: 12, sprintBest: null } } });
  assert.equal(records.modes.marathon.bestScore, 900);
  assert.equal(records.modes.marathon.bestLines, 12);
});

test("high scores are retained independently for every mode", () => {
  let records = updateRecords(emptyRecords(), snapshot({ mode: "zen", score: 1200, lines: 9 }));
  records = updateRecords(records, snapshot({ mode: "marathon", score: 800, lines: 7 }));
  records = updateRecords(records, snapshot({ mode: "ultra", phase: "victory", score: 1500, lines: 12 }));
  assert.equal(records.modes.zen.bestScore, 1200);
  assert.equal(records.modes.marathon.bestScore, 800);
  assert.equal(records.modes.ultra.bestScore, 1500);
  assert.equal(normalizeRecords(records).modes.zen.bestScore, 1200);
  records = updateRecords(records, snapshot({ mode: "zen", score: 500, lines: 3 }));
  assert.equal(records.modes.zen.bestScore, 1200);
});

test("only completed Sprint runs set the fastest time", () => {
  const unfinished = updateRecords(emptyRecords(), snapshot({ mode: "sprint", score: 500, elapsed: 30000 }));
  assert.equal(unfinished.modes.sprint.sprintBest, null);
  const finished = updateRecords(unfinished, snapshot({ mode: "sprint", phase: "victory", lines: 40, score: 1000, elapsed: 42000 }));
  assert.equal(finished.modes.sprint.sprintBest, 42000);
  const slower = updateRecords(finished, snapshot({ mode: "sprint", phase: "victory", lines: 40, score: 1100, elapsed: 45000 }));
  assert.equal(slower.modes.sprint.sprintBest, 42000);
});

test("offline merges never lower scores or worsen Sprint records", () => {
  const local = updateRecords(emptyRecords(), snapshot({ mode: "sprint", phase: "victory", score: 900, lines: 40, elapsed: 50000 }));
  const stored = updateRecords(emptyRecords(), snapshot({ mode: "sprint", phase: "victory", score: 1200, lines: 40, elapsed: 46000 }));
  const merged = mergeRecords(local, stored);
  assert.equal(merged.modes.sprint.bestScore, 1200);
  assert.equal(merged.modes.sprint.sprintBest, 46000);
  assert.equal(mergeRecords(stored, local).modes.sprint.bestScore, 1200);
});
