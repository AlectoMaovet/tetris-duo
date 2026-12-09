import { useState } from "react";
import { Check, ChevronDown, Copy, Download, ExternalLink, Package, X } from "lucide-react";
import packageJson from "../../package.json";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { downloadExtension } from "../lib/downloadExtension";

type BrowserTab = "chrome" | "safari";

const manifests = {
  chrome: `{
  "manifest_version": 3,
  "name": "TETRIS DUO",
  "version": "${packageJson.version}",
  "action": { "default_popup": "popup.html" },
  "background": { "service_worker": "background.js", "type": "module" },
  "permissions": ["storage"],
  "offline_enabled": true
}`,
  safari: `xcrun safari-web-extension-converter \\
  ./TetrisDuoExtension/Resources \\
  --project-location ./XcodeProject \\
  --app-name "Tetris Duo" \\
  --bundle-identifier com.tetrisduo.safari \\
  --swift --force --no-prompt`
};

export function ExtensionHub({ onClose }: { onClose: () => void }) {
  const dialogRef = useDialogFocus();
  const [tab, setTab] = useState<BrowserTab>("chrome");
  const [copied, setCopied] = useState(false);
  const [simulator, setSimulator] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const chrome = tab === "chrome";
  const zip = `tetris-duo-${tab}-extension.zip`;
  const simulatorUrl = import.meta.env.DEV
    ? "index.html?view=popup"
    : ["http:", "https:"].includes(window.location.protocol)
      ? "chrome/game.html?view=popup"
      : window.location.protocol === "file:"
        ? "?view=popup"
        : "game.html?view=popup";
  const steps = chrome ? [
    "Open chrome://extensions in Chrome.",
    "Enable Developer mode in the top-right corner.",
    "Choose Load unpacked and select the extracted chrome folder.",
    "Click TETRIS DUO in the toolbar. Alt+Shift+D opens the full arena."
  ] : [
    "Extract the package and open extensions/safari in Terminal.",
    "Run ./build-safari-xcode.sh, then open the generated Xcode project.",
    "Press ⌘R. For local unsigned builds, allow unsigned extensions in Safari's Developer menu.",
    "Open Safari Settings → Extensions and enable TETRIS DUO."
  ];

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  const openArena = (windowed: boolean) => {
    if (new URLSearchParams(window.location.search).get("view") === "popup") {
      window.parent.postMessage({ type: windowed ? "DUO_OPEN_WINDOW" : "DUO_OPEN_TAB" }, "*");
    } else if (windowed) {
      window.open(window.location.href, "_blank", "width=980,height=780");
    } else {
      window.open(window.location.href, "_blank");
    }
  };

  const download = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (["http:", "https:"].includes(window.location.protocol)) return;
    event.preventDefault();
    if (downloading) return;
    setDownloading(true);
    setDownloadError("");
    try {
      await downloadExtension(tab);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "Download failed. Use the web hub instead.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Chrome and Safari extension hub">
      <div ref={dialogRef} className="modal-panel max-w-[680px] p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div><div className="micro-label mb-1">OFFLINE DEPLOYMENT</div><h2 className="flex items-center gap-2 font-display text-xl font-bold"><Package size={19} className="text-emerald-300" /> EXTENSION HUB</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close extension hub"><X size={16} /></button>
        </div>
        <div className="mb-5 grid grid-cols-2 rounded-lg border border-white/10 p-1">
          {(["chrome", "safari"] as BrowserTab[]).map((item) => <button key={item} type="button" onClick={() => setTab(item)} className={`rounded-md py-2.5 font-display text-[11px] font-bold tracking-[1px] ${tab === item ? "bg-white/10 text-white" : "text-white/30"}`}>{item.toUpperCase()}</button>)}
        </div>
        <div className="mb-5 flex flex-wrap gap-1.5">
          {["MANIFEST V3", "LOCAL SAVE", "STRICT CSP", "REAL PNG ICONS", "STORAGE API"].map((badge) => <span key={badge} className="rounded border border-white/[0.08] bg-white/[0.025] px-2 py-1 font-mono text-[7px] text-white/45">{badge}</span>)}
        </div>
        <a href={`extensions/${zip}`} download={zip} onClick={download} aria-busy={downloading} className="primary-button mb-5 w-full"><Download size={15} /> {downloading ? "PACKAGING…" : `DOWNLOAD ${tab.toUpperCase()} ZIP`}</a>
        {downloadError && <p role="alert" className="mb-4 text-[11px] text-rose-300">{downloadError}</p>}
        <div className="mb-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => openArena(false)} className="rounded-md border border-white/10 py-2.5 font-mono text-[7px] tracking-[.8px] text-white/45 hover:bg-white/[0.05] hover:text-white"><ExternalLink className="mr-1 inline" size={11} /> OPEN FULL TAB</button>
          <button type="button" onClick={() => openArena(true)} className="rounded-md border border-white/10 py-2.5 font-mono text-[7px] tracking-[.8px] text-white/45 hover:bg-white/[0.05] hover:text-white"><ExternalLink className="mr-1 inline" size={11} /> 980 × 780 WINDOW</button>
        </div>
        <section className="mb-5 rounded-lg border border-white/[0.07] bg-black/15 p-4">
          <div className="micro-label mb-3">INSTALLATION / {chrome ? "CHROME" : "MACOS · IOS SOURCE"}</div>
          <ol className="space-y-3">
            {steps.map((step, index) => <li key={step} className="flex gap-3 text-[11px] leading-relaxed text-white/45"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-white/10 font-mono text-[7px] text-emerald-300">{index + 1}</span>{step}</li>)}
          </ol>
        </section>
        <details className="mb-4 rounded-lg border border-white/[0.07] bg-black/15 p-3">
          <summary className="flex cursor-pointer list-none items-center justify-between font-mono text-[8px] tracking-[1px] text-white/40">{chrome ? "MANIFEST INSPECTOR" : "SAFARI BUILD SCRIPT"}<ChevronDown size={13} /></summary>
          <pre className="mt-3 overflow-auto rounded bg-black/40 p-3 font-mono text-[8px] leading-relaxed text-white/40">{manifests[tab]}</pre>
          <button type="button" onClick={() => void copy(manifests[tab])} className="mt-2 flex items-center gap-1.5 font-mono text-[7px] text-white/35 hover:text-white">{copied ? <Check size={11} /> : <Copy size={11} />} {copied ? "COPIED" : "COPY SOURCE"}</button>
        </details>
        <button type="button" onClick={() => setSimulator(!simulator)} className="w-full rounded-md border border-dashed border-white/10 py-2.5 font-mono text-[7px] tracking-[1px] text-white/30 hover:text-white">{simulator ? "CLOSE POPUP SIMULATOR" : "SIMULATE 740 × 600 TOOLBAR POPUP"}</button>
        {simulator && <div className="mt-4 max-w-full overflow-auto rounded-lg border border-white/10 bg-black p-2"><iframe title="TETRIS DUO toolbar popup simulator" src={simulatorUrl} width="740" height="600" className="max-w-none border-0" /></div>}
      </div>
    </div>
  );
}
