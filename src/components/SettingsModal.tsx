import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { DEFAULT_SETTINGS, PALETTES } from "../game/constants";
import type { Settings } from "../game/types";
import { useDialogFocus } from "../hooks/useDialogFocus";

export function SettingsModal({ settings, onChange, onClose }: { settings: Settings; onChange: (settings: Settings) => void; onClose: () => void }) {
  const dialogRef = useDialogFocus();
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => onChange({ ...settings, [key]: value });
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Arena settings">
      <div ref={dialogRef} className="modal-panel max-w-[560px] p-5 sm:p-7">
        <div className="mb-6 flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div><div className="micro-label mb-1">SYSTEM CONFIGURATION</div><h2 className="flex items-center gap-2 font-display text-xl font-bold"><SlidersHorizontal size={18} className="text-emerald-300" /> ARENA SETTINGS</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close settings"><X size={16} /></button>
        </div>

        <SettingsSection label="DUAL PALETTE">
          <div className="grid grid-cols-3 gap-2">
            {(["emerald", "lime", "accessible"] as const).map((palette) => (
              <button key={palette} type="button" onClick={() => update("palette", palette)} className={`rounded-lg border p-3 text-left transition ${settings.palette === palette ? "border-white/30 bg-white/[0.07]" : "border-white/[0.07] hover:bg-white/[0.035]"}`}>
                <div className="mb-2 flex gap-1"><span className="h-2 w-5 rounded-full" style={{ background: PALETTES[palette].left }} /><span className="h-2 w-5 rounded-full" style={{ background: PALETTES[palette].right }} /></div>
                <div className="font-mono text-[7px] tracking-[.8px] text-white/50">{palette === "emerald" ? "EMERALD / CRIMSON" : palette === "lime" ? "LIME / INFRARED" : "CYAN / AMBER"}</div>
              </button>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection label="SPACEBAR ACTION">
          <select aria-label="Spacebar action" className="w-full rounded-lg border border-white/10 bg-[#11161d] px-3 py-2.5 font-mono text-[9px] text-white/70" value={settings.spaceAction} onChange={(event) => update("spaceAction", event.target.value as Settings["spaceAction"])}>
            <option value="left">LEFT HAND HARD DROP</option><option value="both">SIMULTANEOUS DUO DROP</option><option value="off">OFF</option>
          </select>
        </SettingsSection>

        <div className="grid gap-5 sm:grid-cols-2">
          <RangeSetting label="DAS" value={settings.das} min={60} max={250} step={5} unit="ms" onChange={(value) => update("das", value)} />
          <RangeSetting label="ARR" value={settings.arr} min={0} max={100} step={1} unit="ms" onChange={(value) => update("arr", value)} />
        </div>
        <RangeSetting label="SFX VOLUME" value={Math.round(settings.sfxVolume * 100)} min={0} max={100} step={1} unit="%" onChange={(value) => update("sfxVolume", value / 100)} />

        <div className="my-5 grid grid-cols-2 gap-x-5 gap-y-3 border-y border-white/[0.07] py-4 sm:grid-cols-3">
          <Toggle label="GHOST PIECE" checked={settings.ghost} onChange={(value) => update("ghost", value)} />
          <Toggle label="GUIDE RAILS" checked={settings.guides} onChange={(value) => update("guides", value)} />
          <Toggle label="SHAPE EMBLEMS" checked={settings.emblems} onChange={(value) => update("emblems", value)} />
          <Toggle label="BOARD RECOIL" checked={settings.recoil} onChange={(value) => update("recoil", value)} />
          <Toggle label="AMBIENT BGM" checked={settings.bgm} onChange={(value) => update("bgm", value)} />
          <Toggle label="MUTE ALL" checked={settings.muted} onChange={(value) => update("muted", value)} />
        </div>

        <div className="flex items-center justify-between">
          <button type="button" onClick={() => onChange({ ...DEFAULT_SETTINGS })} className="flex items-center gap-2 font-mono text-[8px] tracking-[1px] text-white/30 hover:text-white"><RotateCcw size={12} /> RESET DEFAULTS</button>
          <button type="button" onClick={onClose} className="rounded-md border border-white/15 bg-white/[0.06] px-5 py-2.5 font-display text-[10px] font-bold tracking-[1px]">APPLY & CLOSE</button>
        </div>
      </div>
    </div>
  );
}

function SettingsSection({ label, children }: { label: string; children: React.ReactNode }) {
  return <section className="mb-5"><div className="micro-label mb-2">{label}</div>{children}</section>;
}

function RangeSetting({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (value: number) => void }) {
  return <SettingsSection label={`${label} · ${value}${unit}`}><input aria-label={label} className="range-input w-full" type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></SettingsSection>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex cursor-pointer items-center justify-between gap-2 font-mono text-[7px] tracking-[.7px] text-white/40"><span>{label}</span><input type="checkbox" className="range-input h-3.5 w-3.5" checked={checked} onChange={(event) => onChange(event.target.checked)} /></label>;
}
