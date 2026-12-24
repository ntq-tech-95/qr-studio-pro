const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  loadHistory: () => ipcRenderer.invoke('history:load'),
  saveHistory: (items) => ipcRenderer.invoke('history:save', items),
});
