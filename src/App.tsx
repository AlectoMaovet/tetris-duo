import { useEffect, useState, type CSSProperties } from "react";
import { Package, PanelLeftClose, PanelLeftOpen, Pause, Play, Settings2, Volume2, VolumeX } from "lucide-react";
import { ExtensionHub } from "./components/ExtensionHub";
import { GameCanvas } from "./components/GameCanvas";
import { ReactorBackdrop } from "./components/ReactorBackdrop";
import { PauseOverlay, ResultOverlay, TitleOverlay, formatTime } from "./components/Overlays";
import { PlayerPanel } from "./components/PlayerPanel";
import { SettingsModal } from "./components/SettingsModal";
import { TermsModal } from "./components/TermsModal";
import { MODE_LABELS, PALETTES, ULTRA_DURATION } from "./game/constants";
import type { Mode } from "./game/types";
import { useDuoGame } from "./hooks/useDuoGame";
import { loadTermsAcceptance, saveTermsAcceptance } from "./lib/storage";

function BrandMark() {
  return (
    <svg viewBox="0 0 36 36" className="h-7 w-7" aria-hidden="true">
      <path d="M3 3h12v12H3zM3 18h12v12H3zM18 18h12v12H18z" fill="var(--left)" />
      <path d="M18 3h12v12H18zM18 18h12v12H18z" fill="var(--right)" />
      <path d="M18 18h12v12H18z" fill="url(#silver)" />
      <defs><linearGradient id="silver" x2="1" y2="1"><stop stopColor="#eef0f1" /><stop offset="1" stopColor="#535a61" /></linearGradient></defs>
    </svg>
  );
}

export default function App() {
  const [termsAccepted, setTermsAccepted] = useState<boolean | null>(null);
  const game = useDuoGame(termsAccepted === true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [sidebarsOpen, setSidebarsOpen] = useState(false);
  const isPopup = new URLSearchParams(window.location.search).get("view") === "popup";
  const palette = PALETTES[game.settings.palette];
  const modeRecord = game.records.modes[game.mode];
  const style = {
    "--left": palette.left,
    "--right": palette.right,
    "--left-rgb": palette.leftRgb.join(","),
    "--right-rgb": palette.rightRgb.join(",")
  } as CSSProperties;
  const openSettings = () => {
    game.autoPause();
    setSettingsOpen(true);
  };
  const openHub = () => {
    game.autoPause();
    setHubOpen(true);
  };
  useEffect(() => {
    void loadTermsAcceptance().then(setTermsAccepted);
  }, []);

  useEffect(() => {
    if (!settingsOpen && !hubOpen) return;
    const handleModalKey = (event: KeyboardEvent) => {
      const editing = (event.target as HTMLElement | null)?.matches("input, select, textarea");
      if (event.code === "Escape" || (["KeyP", "KeyR"].includes(event.code) && !editing)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.code === "Escape") {
          setSettingsOpen(false);
          setHubOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleModalKey, true);
    return () => window.removeEventListener("keydown", handleModalKey, true);
  }, [hubOpen, settingsOpen]);

  return (
    <div className={`app relative min-h-screen overflow-hidden bg-[#07090c] ${isPopup ? "is-popup" : ""} ${isPopup && sidebarsOpen ? "show-sidebars" : ""}`} style={style}>
      <ReactorBackdrop pulse={game.aura} palette={game.settings.palette} phase={game.snapshot.phase} />
      {game.aura > 0 && <div key={game.aura} className="overlay-enter pointer-events-none absolute inset-0 z-20 bg-white/[0.018]" />}

      <div className="relative z-10 mx-auto max-w-[1440px] px-3 sm:px-5">
        <header className="topbar flex flex-wrap items-center justify-between gap-x-3 border-b border-white/[0.075]">
          <div className="flex h-[56px] items-center gap-2.5">
            <BrandMark />
            <div>
              <div className="font-display text-[18px] font-medium leading-none">TETRIS <span className="text-rose-300">DUO</span></div>
              <div className="mt-1 font-mono text-[5px] tracking-[2px] text-white/25">DUAL-HAND MONOCHROME</div>
            </div>
          </div>

          <nav aria-label="Game mode" className="order-3 mx-auto grid w-full max-w-[720px] grid-cols-6 gap-1 pb-2">
            {(Object.keys(MODE_LABELS) as Mode[]).map((mode) => (
              <button key={mode} type="button" disabled={!game.ready} aria-pressed={game.mode === mode} onClick={() => game.setMode(mode)} className={`h-11 min-w-0 rounded-md border px-1 font-mono text-[6px] leading-[1.25] tracking-[.4px] transition-colors disabled:pointer-events-none disabled:opacity-25 sm:h-9 sm:text-[7px] ${game.mode === mode ? "border-white/40 bg-white/[0.14] text-white" : "border-white/[0.12] bg-white/[0.035] text-white/60 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"}`}>
                {MODE_LABELS[mode]}
              </button>
            ))}
          </nav>

          <div className="topbar-actions flex h-[56px] items-center gap-1.5">
            {isPopup && <button type="button" className="sidebar-toggle" onClick={() => {
              const open = !sidebarsOpen;
              setSidebarsOpen(open);
              window.parent.postMessage({ type: "DUO_SET_SIDEBARS", open }, "*");
            }} aria-expanded={sidebarsOpen}>{sidebarsOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}<span>{sidebarsOpen ? "Hide" : "Show"} sidebars</span></button>}
            <button type="button" onClick={openHub} className="extension-button mr-1 hidden h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3 font-display text-[8px] font-bold tracking-[.7px] text-white/45 transition hover:bg-white/[0.06] hover:text-white sm:flex"><Package size={13} /> CHROME & SAFARI</button>
            <button type="button" className="icon-button popup-extension" onClick={openHub} aria-label="Chrome and Safari extensions"><Package size={15} /></button>
            <button type="button" className="icon-button" onClick={() => game.setSettings({ ...game.settings, muted: !game.settings.muted })} aria-label={game.settings.muted ? "Unmute" : "Mute"}>{game.settings.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
            <button type="button" className="icon-button" onClick={openSettings} aria-label="Open settings"><Settings2 size={15} /></button>
            <button type="button" className="icon-button" onClick={game.pause} disabled={!["playing", "paused"].includes(game.snapshot.phase)} aria-label={game.snapshot.phase === "paused" ? "Resume" : "Pause"}>{game.snapshot.phase === "paused" ? <Play size={14} /> : <Pause size={14} />}</button>
          </div>
        </header>

        <main className="pb-5 pt-4">
          <h1 className="sr-only">TETRIS DUO — Dual-Hand Monochrome Tetris</h1>
          <div className="status-row mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[7px] tracking-[1px] text-white/45"><span className="status-pulse h-1 w-1 rounded-full bg-emerald-300" /> ONE PLAYER / TWO HANDS</div>
            <div className="font-mono text-[6px] tracking-[1px] text-white/20">{game.snapshot.randomSides ? "SPAWN SIDES / RANDOM" : "SPAWN SIDES / DEDICATED"}</div>
          </div>

          <div className="arena-layout">
            <PlayerPanel state={game.engine.hands.left} pressed={game.pressed} onPress={game.virtualPress} onRelease={game.virtualRelease} />

            <section className="board-column min-w-0">
              <div className="score-strip mb-2 grid grid-cols-4 rounded-lg border border-white/[0.08] bg-white/[0.025] py-2.5">
                <ScoreStat label="SCORE" value={game.snapshot.score.toLocaleString()} accent />
                <ScoreStat label="LINES" value={game.snapshot.lines.toString().padStart(3, "0")} />
                <ScoreStat label="LVL" value={game.snapshot.level.toString().padStart(2, "0")} />
                <ScoreStat label="BEST" value={(game.snapshot.phase === "title" ? modeRecord.bestScore : Math.max(modeRecord.bestScore, game.snapshot.score)).toLocaleString()} />
              </div>
              {game.mode === "sprint" && <div className="mb-2 flex justify-between font-mono text-[7px] tracking-[1px] text-white/35"><span>40L / {game.snapshot.lines} LINES</span><span>{formatTime(game.snapshot.elapsed)}{modeRecord.sprintBest !== null ? ` · PB ${formatTime(modeRecord.sprintBest)}` : ""}</span></div>}
              {game.mode === "ultra" && <div className="mb-2 flex justify-between font-mono text-[7px] tracking-[1px] text-white/35"><span>ULTRA / 3 MINUTES</span><span>{formatTime(Math.max(0, ULTRA_DURATION - game.snapshot.elapsed))} LEFT</span></div>}

              <div key={game.recoil} className={`board-frame board-shadow rounded-[10px] border border-white/[0.14] bg-gradient-to-b from-[#222932] to-[#0e1319] p-[7px] ${game.recoil ? "board-recoil" : ""}`}>
                <div className="flex h-6 items-center justify-between px-1 font-mono text-[5px] tracking-[1.2px] text-white/25"><span>TACTICAL MATRIX / {game.settings.boardWidth} × 20</span><span className="text-white/40">SRS · 7BAG ×2</span></div>
                <div className="board-viewport relative overflow-hidden rounded-[4px] border border-white/[0.08] bg-[#080c11]">
                  <GameCanvas engine={game.engine} />
                  <div className="scan pointer-events-none absolute inset-x-0 top-0 h-[8%] bg-gradient-to-b from-transparent via-white/[0.025] to-transparent" />
                  {game.callout && <div key={game.callout.id} role="status" aria-live="polite" className="callout pointer-events-none absolute inset-x-0 top-[34%] z-10 text-center"><div className="font-display text-[24px] font-bold tracking-[1px] text-white drop-shadow-[0_2px_15px_rgba(255,255,255,.3)]">{game.callout.text}</div>{game.callout.detail && <div className="mt-1 font-mono text-[7px] tracking-[1.5px] text-emerald-300">{game.callout.detail}</div>}</div>}
                  {game.snapshot.phase === "title" && <TitleOverlay mode={game.mode} setMode={game.setMode} start={game.start} />}
                  {game.snapshot.phase === "paused" && <PauseOverlay resume={game.pause} restart={game.start} />}
                  {(game.snapshot.phase === "over" || game.snapshot.phase === "victory") && <ResultOverlay snapshot={game.snapshot} records={game.records} start={game.start} />}
                </div>
                <div className="flex h-6 items-center justify-between px-1 font-mono text-[5px] tracking-[1px] text-white/25"><span><i className="mr-1 inline-block h-1 w-1 rounded-full bg-emerald-300" /> LEFT LINK</span><span>MONOCHROME LOCK</span><span>RIGHT LINK <i className="ml-1 inline-block h-1 w-1 rounded-full bg-rose-400" /></span></div>
              </div>
              <div className="mt-2 flex justify-between font-mono text-[6px] tracking-[.8px] text-white/20"><span>P / ESC · PAUSE</span><span>R · RESTART</span><span className="hidden sm:inline">SYNC WINDOW · 650MS</span></div>
            </section>

            <PlayerPanel state={game.engine.hands.right} pressed={game.pressed} onPress={game.virtualPress} onRelease={game.virtualRelease} />
          </div>
        </main>

        <footer className="hidden h-10 items-center justify-between border-t border-white/[0.06] font-mono text-[5px] tracking-[1.3px] text-white/15 sm:flex"><span>TETRIS DUO / PRECISION IN DUPLICATE</span><span>LOCAL SCORES · SAVED ON THIS DEVICE</span></footer>
      </div>

      {settingsOpen && <SettingsModal settings={game.settings} onChange={game.setSettings} onClose={() => setSettingsOpen(false)} />}
      {hubOpen && <ExtensionHub onClose={() => setHubOpen(false)} />}
      {termsAccepted === false && <TermsModal onAccept={() => {
        setTermsAccepted(true);
        void saveTermsAcceptance();
      }} />}
    </div>
  );
}

function ScoreStat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return <div className="relative text-center"><span className="mb-1 block font-mono text-[5px] tracking-[1.3px] text-white/25">{label}</span><strong className={`font-mono text-[13px] font-medium tabular-nums ${accent ? "text-emerald-300" : "text-white/75"}`}>{value}</strong></div>;
}
