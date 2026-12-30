// All the page gets from the program: quit, and full screen. The progress needs no word from the page. The game keeps it in localStorage, as on the
// web, and here it is put there from the file before the game starts, and copied back when it has changed.
const { contextBridge, ipcRenderer } = require('electron');
const MINE = 'frontlinje.',
  now = () => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith(MINE)).sort().map((k) => [k, localStorage.getItem(k)]));
let last = '';
const save = () => {
  const o = now(),
    s = JSON.stringify(o);
  if (s !== last && ipcRenderer.sendSync('save', o)) last = s;
};
const o = ipcRenderer.sendSync('load');
if (o) {
  for (const k of Object.keys(now())) if (!(k in o)) localStorage.removeItem(k);
  for (const k in o) localStorage.setItem(k, o[k]);
  last = JSON.stringify(now());
}
setInterval(save, 2000);
addEventListener('pagehide', save);
addEventListener('beforeunload', save);
contextBridge.exposeInMainWorld('desktop', { quit: () => (save(), ipcRenderer.send('quit')), full: () => ipcRenderer.send('full') });
