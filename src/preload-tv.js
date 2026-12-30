const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hometv', {
  dire: async (c, a) => { const r = await ipcRenderer.invoke('tv', c, a); if (r.e) throw new Error(r.e); return r.v; },
  ecouter: f => ipcRenderer.on('tv', (_, m) => f(m))
});
