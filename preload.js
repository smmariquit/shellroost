const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('cs', {
  desk: (action, data) => ipcRenderer.invoke('desk', action, data),
  input: (s) => ipcRenderer.send('input', s),
  size: (c, r) => ipcRenderer.send('size', c, r),
  output: (fn) => ipcRenderer.on('output', (_, s) => fn(s)),
})
