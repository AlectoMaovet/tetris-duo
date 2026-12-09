import { ArrowRight, Pause, Play, RotateCcw, Trophy } from "lucide-react";
import { MODE_LABELS, MODE_OVERVIEWS } from "../game/constants";
import type { EngineSnapshot, Mode, StoredRecords } from "../game/types";

export function TitleOverlay({ mode, setMode, start }: { mode: Mode; setMode: (mode: Mode) => void; start: () => void }) {
  const overview = MODE_OVERVIEWS[mode];
  return (
    <Overlay>
      <div className="mb-3 flex items-center justify-center gap-2 font-mono text-[7px] tracking-[1.3px]">
        <span className="rounded border border-emerald-300/30 bg-emerald-300/10 px-2 py-1 text-emerald-300">WASD · LEFT</span>
        <span className="text-white/25">+</span>
        <span className="rounded border border-rose-400/30 bg-rose-400/10 px-2 py-1 text-rose-400">ARROWS · RIGHT</span>
      </div>
      <div className="mb-4 flex flex-wrap justify-center gap-1" aria-label="Choose a game mode">
        {(Object.keys(MODE_LABELS) as Mode[]).map((item) => (
          <button key={item} type="button" aria-pressed={item === mode} onClick={() => setMode(item)} className={`rounded-md border px-2 py-1 font-mono text-[7px] transition-colors ${item === mode ? "border-white/40 bg-white/[0.14] text-white" : "border-white/[0.12] bg-white/[0.025] text-white/60 hover:text-white/85"}`}>
            {MODE_LABELS[item]}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="micro-label mb-2 !text-emerald-300/70">MODE OVERVIEW</div>
        <h2 className="font-display text-[clamp(22px,4vh,30px)] font-bold leading-none tracking-[-1px]">{MODE_LABELS[mode]}</h2>
        <p className="mx-auto my-3 max-w-[290px] text-[10px] leading-relaxed text-white/40">{overview.description}</p>
        <div className="mx-auto mb-4 grid max-w-[320px] grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-2.5">
          {overview.rules.map((rule, index) => (
            <div key={rule} className="px-2">
              <div className="mb-1 font-mono text-[5px] tracking-[1px] text-white/25">{["GOAL", "PACE", "RULE"][index]}</div>
              <div className="text-[8px] leading-snug text-white/65">{rule}</div>
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="primary-button mx-auto whitespace-nowrap px-4 text-[11px]" onClick={start}><Play size={15} fill="currentColor" /> START {MODE_LABELS[mode]} <ArrowRight size={15} /></button>
      <div className="mt-3 font-mono text-[6px] tracking-[1px] text-white/20">TWO TETROMINOES · ONE SHARED GRID</div>
    </Overlay>
  );
}

export function PauseOverlay({ resume, restart }: { resume: () => void; restart: () => void }) {
  return (
    <Overlay>
      <Pause size={24} className="mx-auto mb-4 text-white/35" />
      <div className="micro-label mb-2">SYSTEM SUSPENDED</div>
      <h2 className="font-display text-[32px] font-bold">FLOW HELD.</h2>
      <p className="my-3 text-[10px] text-white/35">The arena is frozen. Your run is safe.</p>
      <button type="button" className="primary-button mx-auto" onClick={resume}><Play size={14} fill="currentColor" /> RESUME</button>
      <button type="button" onClick={restart} className="mx-auto mt-3 flex items-center gap-1.5 font-mono text-[7px] tracking-[1px] text-white/30 hover:text-white"><RotateCcw size={10} /> RESTART RUN</button>
    </Overlay>
  );
}

export function ResultOverlay({ snapshot, records, start }: { snapshot: EngineSnapshot; records: StoredRecords; start: () => void }) {
  const victory = snapshot.phase === "victory";
  const sprint = snapshot.mode === "sprint";
  const ultra = snapshot.mode === "ultra";
  return (
    <Overlay>
      <Trophy size={25} className={`mx-auto mb-3 ${victory ? "text-emerald-300" : "text-white/25"}`} />
      <div className="micro-label mb-2">{victory ? ultra ? "ULTRA COMPLETE" : "SPRINT COMPLETE" : "MATRIX OVERLOAD"}</div>
      <h2 className="font-display text-[31px] font-bold">{victory ? ultra ? "3 MINUTES. DONE." : "40 LINES. CLEARED." : "GRIDLOCK."}</h2>
      <div className="my-5 grid grid-cols-3 gap-2 font-mono">
        <ResultStat label="LEFT LOCKS" value={snapshot.leftLocks.toString().padStart(2, "0")} />
        <ResultStat label="SYNC CLEARS" value={snapshot.syncs.toString().padStart(2, "0")} accent />
        <ResultStat label="RIGHT LOCKS" value={snapshot.rightLocks.toString().padStart(2, "0")} />
      </div>
      <div className="mb-4 font-mono text-[9px] text-white/40">
        {victory && sprint ? `FINAL ${formatTime(snapshot.elapsed)} · BEST ${records.modes[snapshot.mode].sprintBest !== null ? formatTime(records.modes[snapshot.mode].sprintBest!) : "—"}` : `SCORE ${snapshot.score.toLocaleString()} · ${snapshot.lines} LINES`}
      </div>
      <button type="button" className="primary-button mx-auto" onClick={start}><RotateCcw size={14} /> RUN IT BACK</button>
    </Overlay>
  );
}

function ResultStat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return <div className="rounded border border-white/[0.07] bg-black/20 px-1 py-2"><div className={`text-[17px] ${accent ? "text-emerald-300" : ""}`}>{value}</div><div className="mt-1 text-[5px] tracking-[.8px] text-white/25">{label}</div></div>;
}

function Overlay({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 z-20 grid place-items-center bg-[#070b10]/[0.82] p-4 text-center backdrop-blur-[5px]"><div className="overlay-enter w-full min-w-0">{children}</div></div>;
}

export function formatTime(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60000);
  const seconds = Math.floor(milliseconds / 1000) % 60;
  const millis = Math.floor(milliseconds % 1000);
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}.${millis.toString().padStart(3, "0")}`;
}
