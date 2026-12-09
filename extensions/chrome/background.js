const duoApi = globalThis.browser ?? globalThis.chrome;
const gameUrl = () => duoApi.runtime.getURL("game.html");
function openFullArena() { duoApi.tabs.create({ url: gameUrl() }); }
function openArenaWindow() { duoApi.windows.create({ url: gameUrl(), type: "popup", width: 980, height: 780 }); }
duoApi.runtime.onMessage.addListener((message) => {
  if (message?.type === "DUO_OPEN_TAB") openFullArena();
  if (message?.type === "DUO_OPEN_WINDOW") openArenaWindow();
  return false;
});
duoApi.commands.onCommand.addListener((command) => {
  if (command === "open-full-arena") openFullArena();
});
