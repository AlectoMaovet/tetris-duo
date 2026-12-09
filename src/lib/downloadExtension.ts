import { createStoreZip, type ZipEntry } from "./storeZip";

const sharedFiles = [
  "manifest.json",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "game.html",
  "game.css",
  "game.js",
  "favicon.svg",
  "_locales/en/messages.json"
];

const nativeFiles: [string, string][] = [
  ["native/README.md", "README.md"],
  ["native/build-safari-xcode.sh", "build-safari-xcode.sh"],
  ["native/SafariWebExtensionHandler.swift", "TetrisDuoExtension/SafariWebExtensionHandler.swift"],
  ["native/Info.plist", "TetrisDuoExtension/Info.plist"],
  ["native/extension.entitlements", "TetrisDuoExtension/Tetris Duo Extension.entitlements"],
  ["native/ViewController.swift", "CompanionApp/ViewController.swift"],
  ["native/app.entitlements", "CompanionApp/Tetris Duo.entitlements"]
];

export async function downloadExtension(kind: "chrome" | "safari") {
  const host = globalThis as typeof globalThis & {
    browser?: { runtime?: { getURL: (path: string) => string } };
    chrome?: { runtime?: { getURL: (path: string) => string } };
  };
  const getURL = host.browser?.runtime?.getURL ?? host.chrome?.runtime?.getURL;
  if (!getURL) throw new Error("Extension downloads are available from the installed extension or web hub.");
  const read = async (path: string) => {
    const response = await fetch(getURL(path));
    if (!response.ok) throw new Error(`Missing packaged asset: ${path}`);
    return new Uint8Array(await response.arrayBuffer());
  };
  const css = new TextDecoder().decode(await read("game.css"));
  const fonts = [...new Set(Array.from(css.matchAll(/url\(assets\/([^)]+\.(?:woff2?|ttf))\)/g), (match) => match[1]))];
  const iconSizes = kind === "chrome" ? [16, 32, 48, 128] : [16, 32, 48, 64, 96, 128, 256, 512];
  const paths = [...sharedFiles, ...iconSizes.map((size) => `icons/icon${size}.png`), ...fonts.map((font) => `assets/${font}`)];
  if (kind === "chrome") paths.push("README.md");
  const prefix = "TetrisDuoExtension/Resources/";
  const entries: ZipEntry[] = await Promise.all(paths.map(async (path) => ({
    name: kind === "safari" ? `${prefix}${path}` : path,
    data: await read(path)
  })));
  if (kind === "safari") {
    entries.push(...await Promise.all(nativeFiles.map(async ([source, target]) => ({ name: target, data: await read(source) }))));
  }
  const bytes = createStoreZip(entries);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `tetris-duo-${kind}-extension.zip`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
