'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('velo', {
  start: id => ipcRenderer.invoke('start', id),
  liste: () => ipcRenderer.invoke('liste'),
  ordner: () => ipcRenderer.invoke('ordner'),
  ordnerWaehlen: () => ipcRenderer.invoke('ordner-waehlen'),
  oeffnen: p => ipcRenderer.invoke('oeffnen', p),
  zeigen: p => ipcRenderer.invoke('zeigen', p),
  sprecher: () => ipcRenderer.invoke('sprecher'),
  sprecherSpeichern: d => ipcRenderer.invoke('sprecher-speichern', d),
  fortschritt: cb => ipcRenderer.on('fortschritt', (_e, m) => cb(m))
});
