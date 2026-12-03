const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("petdeskHost", {
  isDesktop: true,
  getDisplayMode: () => ipcRenderer.invoke("get-display-mode"),
  getScreenCount: () => ipcRenderer.invoke("get-screen-count"),
  getLaunchAtLogin: () => ipcRenderer.invoke("get-launch-at-login"),
  setLaunchAtLogin: (v) => ipcRenderer.invoke("set-launch-at-login", v),
  setDisplayMode: (mode) => ipcRenderer.invoke("set-display-mode", mode),
  setInteractive: (hit) => ipcRenderer.send("set-interactive", hit),
  spawnOne: () => ipcRenderer.send("spawn-one"),
  onSpawnOne: (cb) => ipcRenderer.on("spawn-one", () => cb()),
  clearDesk: () => ipcRenderer.send("clear-desk"),
  onClearDesk: (cb) => ipcRenderer.on("clear-desk", () => cb()),
  deskAction: (action) => ipcRenderer.send("desk-action", action),
  onDeskAction: (cb) => ipcRenderer.on("desk-action", (_e, a) => cb(a)),
  openApp: () => ipcRenderer.send("open-app"),
  quit: () => ipcRenderer.send("quit"),
  onDisplayMode: (cb) => ipcRenderer.on("display-mode", (_e, mode) => cb(mode)),
});
