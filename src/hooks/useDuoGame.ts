import { useCallback, useEffect, useRef, useState } from "react";
import { AudioDirector } from "../game/audio";
import { DEFAULT_SETTINGS } from "../game/constants";
import { DuoEngine } from "../game/engine";
import { InputController } from "../game/input";
import type { EngineSnapshot, GameEvent, Mode, Settings, StoredRecords } from "../game/types";
import { emptyRecords, mergeRecords, updateRecords } from "../lib/records";
import { clearAllRuns, clearRun, loadLastRun, loadRecords, loadRun, loadSettings, saveRecords, saveRun, saveSettings } from "../lib/storage";

type Callout = { id: number; text: string; detail?: string; hand?: "left" | "right" };

export function useDuoGame(inputEnabled: boolean) {
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [mode, setModeState] = useState<Mode>("marathon");
  const [ready, setReady] = useState(false);
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() => ({
    phase: "title", mode: "marathon", score: 0, lines: 0, level: 1, elapsed: 0,
    randomSides: false, leftLocks: 0, rightLocks: 0, syncs: 0
  }));
  const [records, setRecords] = useState<StoredRecords>(emptyRecords);
  const [pressed, setPressed] = useState<Set<string>>(new Set());
  const [callout, setCallout] = useState<Callout | null>(null);
  const [recoil, setRecoil] = useState(0);
  const [aura, setAura] = useState(0);
  const engineRef = useRef<DuoEngine | null>(null);
  const audioRef = useRef<AudioDirector | null>(null);
  const inputRef = useRef<InputController | null>(null);
  const settingsRef = useRef(settings);
  const modeRef = useRef(mode);
  const recordsRef = useRef(records);
  const hasUserIntent = useRef(false);
  const runLoadGeneration = useRef(0);
  const calloutId = useRef(0);

  if (!engineRef.current) engineRef.current = new DuoEngine(DEFAULT_SETTINGS);
  if (!audioRef.current) audioRef.current = new AudioDirector(DEFAULT_SETTINGS);
  const engine = engineRef.current;

  const commitRecords = useCallback((next: StoredRecords) => {
    recordsRef.current = next;
    setRecords(next);
    void saveRecords(next);
  }, []);

  const savePlayerData = useCallback(() => {
    const current = engine.snapshot();
    if (current.phase !== "playing" && current.phase !== "paused") return;
    void saveRun(engine.serializeRun());
    if (current.score > recordsRef.current.modes[current.mode].bestScore) {
      commitRecords(updateRecords(recordsRef.current, current));
    }
  }, [commitRecords, engine]);

  const start = useCallback(() => {
    hasUserIntent.current = true;
    runLoadGeneration.current += 1;
    savePlayerData();
    audioRef.current?.unlock();
    inputRef.current?.clear();
    void clearRun(modeRef.current);
    engine.start(modeRef.current, performance.now());
    setSnapshot(engine.snapshot());
  }, [engine, savePlayerData]);

  const pause = useCallback(() => {
    if (engine.phase === "playing") engine.pause(performance.now());
    else if (engine.phase === "paused") engine.resume(performance.now());
    inputRef.current?.clear();
    savePlayerData();
    setSnapshot(engine.snapshot());
  }, [engine, savePlayerData]);

  const autoPause = useCallback(() => {
    if (engine.phase === "playing") engine.pause(performance.now());
    inputRef.current?.clear();
    savePlayerData();
    setSnapshot(engine.snapshot());
  }, [engine, savePlayerData]);

  const setMode = useCallback((nextMode: Mode) => {
    if (nextMode === modeRef.current) return;
    hasUserIntent.current = true;
    const generation = ++runLoadGeneration.current;
    savePlayerData();
    modeRef.current = nextMode;
    setModeState(nextMode);
    engine.setMode(nextMode, performance.now());
    setSnapshot(engine.snapshot());
    void loadRun(nextMode).then((saved) => {
      if (generation !== runLoadGeneration.current || modeRef.current !== nextMode || !saved) return;
      if (engine.restoreRun(saved, performance.now())) {
        modeRef.current = engine.mode;
        setModeState(engine.mode);
      }
      setSnapshot(engine.snapshot());
    });
  }, [engine, savePlayerData]);

  const setSettings = useCallback((next: Settings) => {
    hasUserIntent.current = true;
    if (next.boardWidth !== settingsRef.current.boardWidth) {
      runLoadGeneration.current += 1;
      void clearAllRuns();
    }
    settingsRef.current = next;
    setSettingsState(next);
    engine.updateSettings(next, performance.now());
    audioRef.current?.setSettings(next);
    void saveSettings(next);
    setSnapshot(engine.snapshot());
  }, [engine]);

  useEffect(() => {
    void loadSettings().then(async (loaded) => {
      if (hasUserIntent.current) {
        setReady(true);
        return;
      }
      settingsRef.current = loaded;
      setSettingsState(loaded);
      engine.updateSettings(loaded, performance.now());
      audioRef.current?.setSettings(loaded);
      const saved = await loadLastRun();
      if (!hasUserIntent.current && saved && engine.restoreRun(saved, performance.now())) {
        modeRef.current = engine.mode;
        setModeState(engine.mode);
      }
      setSnapshot(engine.snapshot());
      setReady(true);
    }).catch(() => setReady(true));
  }, [engine]);

  useEffect(() => {
    let active = true;
    void loadRecords().then((loaded) => {
      if (active) commitRecords(mergeRecords(loaded, recordsRef.current));
    });
    return () => { active = false; };
  }, [commitRecords]);

  useEffect(() => {
    window.addEventListener("pagehide", savePlayerData);
    return () => window.removeEventListener("pagehide", savePlayerData);
  }, [savePlayerData]);

  useEffect(() => {
    const input = new InputController(engine, () => settingsRef.current, {
      start,
      pause,
      changed: setPressed
    });
    inputRef.current = input;
    const keydown = (event: KeyboardEvent) => {
      if (!inputEnabled || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, select, textarea")) return;
      audioRef.current?.unlock();
      if (input.press(event.code, performance.now())) event.preventDefault();
    };
    const keyup = (event: KeyboardEvent) => input.release(event.code);
    const clear = () => input.clear();
    const visibility = () => {
      if (document.hidden) autoPause();
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", visibility);
      input.clear();
    };
  }, [autoPause, engine, inputEnabled, pause, start]);

  useEffect(() => {
    let animation = 0;
    let lastSnapshot = 0;
    let lastSave = 0;
    const processEvent = (event: GameEvent) => {
      audioRef.current?.play(event);
      if (event.text) setCallout({ id: ++calloutId.current, text: event.text, detail: event.detail, hand: event.hand });
      if (event.type === "clear" || event.type === "hardDrop") setAura((value) => value + 1);
      if (event.type === "clear" && (event.lines ?? 0) > 0 && settingsRef.current.recoil) setRecoil((value) => value + 1);
      if (event.type === "gameOver" || event.type === "victory") {
        void clearRun(engine.mode);
        commitRecords(updateRecords(recordsRef.current, engine.snapshot()));
        savePlayerData();
      }
    };
    const frame = (now: number) => {
      inputRef.current?.update(now);
      engine.update(now);
      if (engine.phase !== "title") engine.drainEvents().forEach(processEvent);
      else engine.drainEvents();
      if (now - lastSnapshot > 80) {
        setSnapshot(engine.snapshot());
        lastSnapshot = now;
      }
      if (now - lastSave > 500) {
        savePlayerData();
        lastSave = now;
      }
      animation = requestAnimationFrame(frame);
    };
    animation = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animation);
  }, [commitRecords, engine, savePlayerData]);

  const virtualPress = useCallback((code: string) => {
    if (!inputEnabled) return;
    audioRef.current?.unlock();
    inputRef.current?.press(code, performance.now());
  }, [inputEnabled]);
  const virtualRelease = useCallback((code: string) => inputRef.current?.release(code), []);

  return {
    engine,
    settings,
    setSettings,
    mode,
    setMode,
    ready,
    snapshot,
    records,
    pressed,
    callout,
    recoil,
    aura,
    start,
    pause,
    autoPause,
    virtualPress,
    virtualRelease
  };
}
