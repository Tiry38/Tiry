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
  version: () => ipcRenderer.invoke('version'), neustart: () => ipcRenderer.invoke('neustart'), beiUpdate: f => ipcRenderer.on('update', (_, t) => f(t)),
  sprecherSpeichern: d => ipcRenderer.invoke('sprecher-speichern', d),
  stimmeProbe: n => ipcRenderer.invoke('stimme-probe', n),
  fortschritt: cb => ipcRenderer.on('fortschritt', (_e, m) => cb(m))
});
