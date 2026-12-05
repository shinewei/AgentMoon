const { contextBridge, ipcRenderer } = require('electron')

if (process.isMainFrame) {
  ipcRenderer.on('moon:pointer', (_event, clientX, clientY) => {
    window.dispatchEvent(new MouseEvent('mousemove', { clientX, clientY }))
  })
  contextBridge.exposeInMainWorld('agentmoon', {
    demoStart: () => ipcRenderer.invoke('moon:demo-start'),
    demoDecide: choice => ipcRenderer.invoke('moon:demo-decide', choice),
    getState: () => ipcRenderer.invoke('moon:get-state'),
    onState(fn) {
      if (typeof fn !== 'function') throw new TypeError('Expected a state listener.')
      const listener = (_event, state) => fn(state)
      ipcRenderer.on('moon:state', listener)
      return () => { ipcRenderer.removeListener('moon:state', listener) }
    },
    openPanel: () => { ipcRenderer.send('moon:open-panel') },
    hidePet: () => { ipcRenderer.send('moon:hide-pet') },
    showPet: () => { ipcRenderer.send('moon:show-pet') },
    movePet: (dx, dy) => { ipcRenderer.send('moon:move-pet', dx, dy) },
    setIgnoreMouse: ignore => { ipcRenderer.send('moon:ignore-mouse', ignore) },
  })
}
