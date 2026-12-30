const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('cs', {
  desk: (action, data) => ipcRenderer.invoke('desk', action, data),
  sessions: (fn) => ipcRenderer.on('sessions', (_, sessions) => fn(sessions)),
})
