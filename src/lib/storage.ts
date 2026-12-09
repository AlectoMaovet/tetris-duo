import { DEFAULT_SETTINGS, MODES } from "../game/constants";
import type { Mode, SavedRun, Settings, StoredRecords } from "../game/types";
import { mergeRecords, normalizeRecords } from "./records";

const SETTINGS_KEY = "tetris-duo-settings-v2";
const TERMS_KEY = "tetris-duo-terms-v1";
const LEGACY_RECORDS_KEY = "tetris-duo-records-v2";
const LEGACY_RUN_KEY = "tetris-duo-active-run-v1";
const runKey = (mode: Mode) => `tetris-duo-active-run-v2-${mode}`;
const recordsKey = (owner: string) => `tetris-duo-records-v3-${owner}`;

type StorageArea = {
  get: (keys: string[]) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
};

function extensionStorage(): StorageArea | null {
  const host = globalThis as typeof globalThis & {
    browser?: { storage?: { local?: StorageArea } };
    chrome?: { storage?: { local?: StorageArea } };
  };
  const area = host.browser?.storage?.local ?? host.chrome?.storage?.local;
  if (!area) return null;
  if (host.browser?.storage?.local) return area;
  return {
    get: (keys) => new Promise((resolve, reject) => {
      area.get(keys).then(resolve, reject);
    }),
    set: (items) => area.set(items)
  };
}

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const value = localStorage.getItem(key);
    if (value !== null) {
      const parsed = JSON.parse(value);
      return parsed === null ? fallback : { ...fallback, ...parsed };
    }
  } catch {
    // Extension storage is the fallback when localStorage is unavailable.
  }
  try {
    const area = extensionStorage();
    if (!area) return fallback;
    const values = await area.get([key]);
    return values[key] ? { ...fallback, ...(values[key] as object) } : fallback;
  } catch {
    return fallback;
  }
}

async function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return;
  } catch {
    // Try the extension store below.
  }
  try {
    await extensionStorage()?.set({ [key]: value });
  } catch {
    // Private browsing can deny both stores; gameplay remains available.
  }
}

export const loadSettings = async (): Promise<Settings> => ({
  ...(await read<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS)),
  boardWidth: 10
});
export const saveSettings = (settings: Settings) => write(SETTINGS_KEY, settings);
export const loadTermsAcceptance = async () => (await read(TERMS_KEY, { accepted: false })).accepted;
export const saveTermsAcceptance = () => write(TERMS_KEY, { accepted: true });
export async function loadRecords(owner = "guest"): Promise<StoredRecords> {
  const [legacy, stored] = await Promise.all([
    read<StoredRecords | null>(LEGACY_RECORDS_KEY, null),
    read<StoredRecords | null>(recordsKey(owner), null)
  ]);
  return stored ? mergeRecords(normalizeRecords(legacy), stored) : normalizeRecords(legacy);
}
export const saveRecords = (records: StoredRecords, owner = "guest") => write(recordsKey(owner), normalizeRecords(records));

export async function loadRun(mode: Mode): Promise<SavedRun | null> {
  const stored = await read<SavedRun | null>(runKey(mode), null);
  if (stored) return stored;
  const legacy = await read<SavedRun | null>(LEGACY_RUN_KEY, null);
  const legacyMode = (legacy?.mode as string | undefined) === "progressive" ? "marathon" : legacy?.mode;
  if (!legacy || legacyMode !== mode) return null;
  await write(runKey(mode), legacy);
  await write(LEGACY_RUN_KEY, null);
  return legacy;
}

export async function loadLastRun(): Promise<SavedRun | null> {
  const runs = (await Promise.all(MODES.map((mode) => loadRun(mode)))).filter((run): run is SavedRun => run !== null);
  return runs.sort((left, right) => right.savedAt - left.savedAt)[0] ?? null;
}

export const saveRun = (run: SavedRun) => write(runKey(run.mode), run);
export const clearRun = (mode: Mode) => write(runKey(mode), null);
export const clearAllRuns = () => Promise.all([...MODES.map((mode) => clearRun(mode)), write(LEGACY_RUN_KEY, null)]);
