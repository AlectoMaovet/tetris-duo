const duoApi = globalThis.browser ?? globalThis.chrome;
const duoFrame = document.getElementById("game");
const focusGame = () => duoFrame.focus();
duoFrame.addEventListener("load", focusGame);
setTimeout(focusGame, 80);
window.addEventListener("message", (event) => {
  if (event.source !== duoFrame.contentWindow) return;
  if (event.data?.type === "DUO_SET_SIDEBARS") document.documentElement.classList.toggle("show-sidebars", Boolean(event.data.open));
  if (["DUO_OPEN_TAB", "DUO_OPEN_WINDOW"].includes(event.data?.type)) duoApi.runtime.sendMessage({ type: event.data.type });
});
