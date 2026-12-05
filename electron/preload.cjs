const { contextBridge, ipcRenderer } = require('electron')

function subscribe(channel, fn) {
  if (typeof fn !== 'function') throw new TypeError('Expected a listener.')
  const listener = (_event, value) => fn(value)
  ipcRenderer.on(channel, listener)
  return () => { ipcRenderer.removeListener(channel, listener) }
}

if (process.isMainFrame) {
  ipcRenderer.on('moon:pointer', (_event, clientX, clientY) => {
    window.dispatchEvent(new MouseEvent('mousemove', { clientX, clientY }))
  })
  contextBridge.exposeInMainWorld('agentmoon', {
    demoStart: () => ipcRenderer.invoke('moon:demo-start'),
    demoDecide: choice => ipcRenderer.invoke('moon:demo-decide', choice),
    getState: () => ipcRenderer.invoke('moon:get-state'),
    onState: fn => subscribe('moon:state', fn),
    onCharacter: fn => subscribe('moon:character', fn),
    setCharacter: (id, outfit) => { ipcRenderer.send('moon:set-character', id, outfit) },
    onOutfit: fn => subscribe('moon:outfit', fn),
    onPet: fn => subscribe('moon:pet', fn),
    openMenu: () => { ipcRenderer.send('moon:open-menu') },
    hidePet: () => { ipcRenderer.send('moon:hide-pet') },
    showPet: () => { ipcRenderer.send('moon:show-pet') },
    movePet: (dx, dy) => { ipcRenderer.send('moon:move-pet', dx, dy) },
    setIgnoreMouse: ignore => { ipcRenderer.send('moon:ignore-mouse', ignore) },
  })
}
