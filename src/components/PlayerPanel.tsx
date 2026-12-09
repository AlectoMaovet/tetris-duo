import { Archive, ArrowDownToLine, RotateCcw, RotateCw } from "lucide-react";
import type { HandState } from "../game/types";
import { Keycap } from "./Keycap";
import { PiecePreview } from "./PiecePreview";

export function PlayerPanel({ state, pressed, onPress, onRelease }: {
  state: HandState;
  pressed: Set<string>;
  onPress: (code: string) => void;
  onRelease: (code: string) => void;
}) {
  const hand = state.hand;
  const key = (code: string, label: string, wide = false) => (
    <Keycap key={code} code={code} label={label} hand={hand} pressed={pressed.has(code)} onPress={onPress} onRelease={onRelease} wide={wide} />
  );
  return (
    <aside className={`glass-panel relative overflow-hidden p-4 ${hand === "left" ? "border-t-emerald-300/25" : "border-t-rose-400/25"}`}>
      <div className="absolute inset-x-8 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,var(--${hand}),transparent)`, boxShadow: `0 0 16px rgba(var(--${hand}-rgb),.4)` }} />
      <div className="player-heading mb-4 flex items-start justify-between">
        <div>
          <div className="micro-label mb-1">{hand === "left" ? "LEFT HAND" : "RIGHT HAND"}</div>
          <h2 className="font-display text-[17px] font-bold tracking-[1px]" style={{ color: `var(--${hand})` }}>
            {hand.toUpperCase()} <span className="ml-1 text-[9px] text-white/30">{hand === "left" ? "/ WASD" : "/ ARROWS"}</span>
          </h2>
        </div>
        <span className="rounded border border-white/10 px-1.5 py-1 font-mono text-[7px] tracking-[1px] text-white/35">{state.locks.toString().padStart(2, "0")} LOCK</span>
      </div>

      <section className="border-b border-white/[0.07] pb-3">
        <div className="micro-label mb-1 flex justify-between"><span>NEXT QUEUE</span><span>03</span></div>
        <div className="flex items-center justify-between gap-1">
          {state.queue.slice(0, 3).map((type, index) => (
            <div key={`${type}-${index}`} className={index === 0 ? "flex-1 rounded-lg border border-white/[0.06] bg-black/15" : "flex-1 opacity-45"}>
              <PiecePreview type={type} hand={hand} small={index > 0} />
            </div>
          ))}
        </div>
      </section>

      <section className="border-b border-white/[0.07] py-3">
        <div className="micro-label mb-1 flex items-center gap-1.5"><Archive size={10} /> HOLD SLOT</div>
        <div className="rounded-lg border border-dashed border-white/[0.08] bg-black/10">
          <PiecePreview type={state.hold} hand={hand} small monochrome={!state.canHold} />
        </div>
      </section>

      <section className="panel-controls pt-3">
        <div className="micro-label mb-3">LIVE CONTROL DECK</div>
        {hand === "left" ? (
          <>
            <div className="mb-1.5 flex justify-center">{key("KeyW", "W")}</div>
            <div className="mb-3 flex justify-center gap-1.5">{key("KeyA", "A")}{key("KeyS", "S")}{key("KeyD", "D")}</div>
            <div className="grid grid-cols-3 gap-1.5">
              <ControlLabel icon={<RotateCcw size={9} />} label="CCW">{key("KeyQ", "Q")}</ControlLabel>
              <ControlLabel icon={<RotateCw size={9} />} label="CW">{key("KeyW", "W")}</ControlLabel>
              <ControlLabel icon={<Archive size={9} />} label="HOLD">{key("KeyE", "E")}</ControlLabel>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-mono text-[6px] tracking-[1px] text-white/25"><ArrowDownToLine size={9} /> HARD DROP</span>
              {key("Space", "SPACE", true)}
            </div>
          </>
        ) : (
          <>
            <div className="mb-1.5 flex justify-center">{key("ArrowUp", "↑")}</div>
            <div className="mb-3 flex justify-center gap-1.5">{key("ArrowLeft", "←")}{key("ArrowDown", "↓")}{key("ArrowRight", "→")}</div>
            <div className="grid grid-cols-3 gap-1.5">
              <ControlLabel icon={<RotateCcw size={9} />} label="CCW">{key("Slash", "/")}</ControlLabel>
              <ControlLabel icon={<RotateCw size={9} />} label="CW">{key("ArrowUp", "↑")}</ControlLabel>
              <ControlLabel icon={<Archive size={9} />} label="HOLD">{key("Backslash", "\\")}</ControlLabel>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-mono text-[6px] tracking-[1px] text-white/25"><ArrowDownToLine size={9} /> HARD DROP</span>
              {key("Enter", "ENTER", true)}
            </div>
          </>
        )}
      </section>
    </aside>
  );
}

function ControlLabel({ children, icon, label }: { children: React.ReactNode; icon: React.ReactNode; label: string }) {
  return <div className="flex flex-col items-center gap-1"><span className="flex items-center gap-1 font-mono text-[6px] tracking-[.8px] text-white/25">{icon}{label}</span>{children}</div>;
}
