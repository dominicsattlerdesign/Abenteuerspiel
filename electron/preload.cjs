// Schmale Brücke vom Spiel zum PC-Programm (nur diese drei Dinge, kein Dateizugriff)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kaladronienDesktop', {
  desktop: true,
  quit: () => ipcRenderer.invoke('kaladronien:quit'),
  fullscreen: (on) => ipcRenderer.invoke('kaladronien:fullscreen', on),
});
