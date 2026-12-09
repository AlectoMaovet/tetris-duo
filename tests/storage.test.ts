import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/game/constants";
import { DuoEngine } from "../src/game/engine";
import { emptyRecords, updateRecords } from "../src/lib/records";
import { clearAllRuns, clearRun, loadLastRun, loadRecords, loadRun, loadTermsAcceptance, saveRecords, saveRun, saveTermsAcceptance } from "../src/lib/storage";
import type { Mode } from "../src/game/types";

async function withLocalStorage(run: () => Promise<void>) {
  const values = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value)
    }
  });
  try {
    await run();
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  }
}

function savedRun(mode: Mode, score: number, savedAt: number) {
  const engine = new DuoEngine(DEFAULT_SETTINGS);
  engine.start(mode, 100);
  engine.stats.score = score;
  engine.update(1100);
  return { ...engine.serializeRun(), savedAt };
}

test("terms acceptance is required once and survives a reload", async () => {
  await withLocalStorage(async () => {
    assert.equal(await loadTermsAcceptance(), false);
    await saveTermsAcceptance();
    assert.equal(await loadTermsAcceptance(), true);
  });
});

test("offline records and an unfinished run survive a reload", async () => {
  await withLocalStorage(async () => {
    let records = updateRecords(emptyRecords(), { ...new DuoEngine(DEFAULT_SETTINGS).snapshot(), mode: "zen", phase: "playing", score: 1200, lines: 9 });
    records = updateRecords(records, { ...new DuoEngine(DEFAULT_SETTINGS).snapshot(), mode: "marathon", phase: "playing", score: 800, lines: 7 });
    await saveRecords(records);
    await saveRun(savedRun("marathon", 950, 200));

    const restoredRecords = await loadRecords();
    const restoredRun = await loadRun("marathon");
    assert.equal(restoredRecords.modes.zen.bestScore, 1200);
    assert.equal(restoredRecords.modes.marathon.bestScore, 800);
    assert.equal(restoredRun?.stats.score, 950);
    const restoredEngine = new DuoEngine(DEFAULT_SETTINGS);
    assert(restoredRun && restoredEngine.restoreRun(restoredRun, 2000));
    assert.equal(restoredEngine.phase, "paused");
    restoredEngine.resume(5000);
    restoredEngine.update(6000);
    assert.equal(restoredEngine.stats.score, 950);
    assert.equal(restoredEngine.stats.elapsed, 2000);
    await clearRun("marathon");
    assert.equal(await loadRun("marathon"), null);
  });
});

test("each mode keeps an independent run and clearing one leaves the others", async () => {
  await withLocalStorage(async () => {
    await saveRun(savedRun("zen", 1200, 100));
    await saveRun(savedRun("marathon", 800, 300));
    await saveRun(savedRun("ultra", 1500, 200));
    assert.equal((await loadRun("zen"))?.stats.score, 1200);
    assert.equal((await loadRun("marathon"))?.stats.score, 800);
    assert.equal((await loadRun("ultra"))?.stats.score, 1500);
    assert.equal((await loadLastRun())?.mode, "marathon");

    await clearRun("marathon");
    assert.equal(await loadRun("marathon"), null);
    assert.equal((await loadRun("zen"))?.stats.score, 1200);
    assert.equal((await loadLastRun())?.mode, "ultra");
    await clearAllRuns();
    assert.equal(await loadLastRun(), null);
  });
});

test("the previous single-slot run migrates into its mode", async () => {
  await withLocalStorage(async () => {
    const legacy = savedRun("sprint", 700, 100);
    localStorage.setItem("tetris-duo-active-run-v1", JSON.stringify(legacy));
    assert.equal((await loadRun("sprint"))?.stats.score, 700);
    assert.equal(localStorage.getItem("tetris-duo-active-run-v1"), "null");
    assert.equal((await loadRun("sprint"))?.stats.score, 700);
    assert.equal(await loadRun("zen"), null);
  });
});
