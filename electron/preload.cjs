const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  loadHistory: () => ipcRenderer.invoke('history:load'),
  saveHistory: (items) => ipcRenderer.invoke('history:save', items),
  downloadAndInstallUpdate: (url, filename) =>
    ipcRenderer.invoke('updater:downloadAndInstall', url, filename),
  onUpdateProgress: (cb) => {
    const handler = (_evt, payload) => cb(payload);
    ipcRenderer.on('updater:progress', handler);
    return () => ipcRenderer.removeListener('updater:progress', handler);
  },
});
