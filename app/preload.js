const { contextBridge, ipcRenderer } = require('electron');
const FROM_MAIN = ['settings', 'windows', 'state', 'cursor', 'call', 'area', 'remind', 'unremind'];
contextBridge.exposeInMainWorld('desk', {
  on: (name, f) => FROM_MAIN.includes(name) && ipcRenderer.on(name, (_, v) => f(v)),
  // The pets
  ready: () => ipcRenderer.send('ready'),
  shape: (hit, draw) => ipcRenderer.send('shape', hit, draw),
  menu: (what, id) => ipcRenderer.send('menu', what, id),
  answer: (id, how) => ipcRenderer.send('answer', id, how),
  moveSticker: (id, v) => ipcRenderer.send('sticker', id, v),
  // The settings window
  info: () => ipcRenderer.invoke('info'),
  change: (v) => ipcRenderer.invoke('change', v),
  add: (what) => ipcRenderer.invoke('add', what),
  remove: (what, id) => ipcRenderer.invoke('remove', what, id),
  addReminder: (v) => ipcRenderer.invoke('addReminder', v),
  tryReminder: (v) => ipcRenderer.invoke('tryReminder', v),
  credits: () => ipcRenderer.invoke('credits'),
  quiet: (on) => ipcRenderer.invoke('quiet', on),
});
