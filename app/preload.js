const { contextBridge, ipcRenderer, webFrame } = require('electron');
// 1.4.3: when the window is minimized, the pictures it decoded are let go (they are decoded again when it comes back)
document.addEventListener('visibilitychange', () => { if (document.hidden) { try { webFrame.clearCache(); } catch {} } });

const call = async (ch, ...a) => { const r = await ipcRenderer.invoke(ch, ...a); if (!r.ok) throw new Error(r.error); return r.data; };
const on = (ch, fn) => { const f = (_e, d) => fn(d); ipcRenderer.on(ch, f); return () => ipcRenderer.removeListener(ch, f); };

contextBridge.exposeInMainWorld('smrh', {
  call, on,
  win: (act) => ipcRenderer.send('win', act),
  drag: (file) => ipcRenderer.send('drag:file', file)
});
