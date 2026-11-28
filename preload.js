const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('artnetNative', {
  send: (ip, data) => ipcRenderer.send('artnet-send', ip, data)
});
contextBridge.exposeInMainWorld('vjNative', {
  effectsDir: () => ipcRenderer.invoke('fx-dir'),
  openEffectsFolder: () => ipcRenderer.invoke('fx-open'),
  listEffects: () => ipcRenderer.invoke('fx-list'),
  saveEffect: (file, code) => ipcRenderer.invoke('fx-save', file, code),
  deleteEffect: file => ipcRenderer.invoke('fx-delete', file),
  getLicenseText: () => ipcRenderer.invoke('license-text')
});
