const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('cs', {
  input: (text) => {
    for (let i = 0; i < text.length; i += 65536) ipcRenderer.send('input', text.slice(i, i + 65536))
  },
  size: (cols, rows) => ipcRenderer.send('size', cols, rows),
  output: (fn) => ipcRenderer.on('output', (_, s) => fn(s)),
})
