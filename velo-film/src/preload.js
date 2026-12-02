'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('velo', {
  start: id => ipcRenderer.invoke('start', id),
  liste: () => ipcRenderer.invoke('liste'),
  ordner: () => ipcRenderer.invoke('ordner'),
  ordnerWaehlen: () => ipcRenderer.invoke('ordner-waehlen'),
  oeffnen: p => ipcRenderer.invoke('oeffnen', p),
  zeigen: p => ipcRenderer.invoke('zeigen', p),
  fortschritt: cb => ipcRenderer.on('fortschritt', (_e, m) => cb(m))
});
