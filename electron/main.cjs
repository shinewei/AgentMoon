const { app, BrowserWindow, ipcMain, Menu, nativeImage, protocol, screen, session, Tray } = require('electron')
const { access } = require('node:fs/promises')
const path = require('node:path')
const { dataDirectory, prepareDataDirectory } = require('./connection.mjs')
const { TaskRuntime } = require('./runtime.mjs')
const { startService } = require('./service.mjs')
const { panelURL, petURL, serveAsset, trustedFrame } = require('./renderer.cjs')
const { size, readPosition, restorePosition, savePosition } = require('./placement.cjs')

app.enableSandbox()
protocol.registerSchemesAsPrivileged([{ scheme: 'agentmoon', privileges: { standard: true, secure: true, supportFetchAPI: true } }])
const dataDir = dataDirectory()
const dist = path.resolve(__dirname, '../dist')
let panel, pet, tray, runtime, service, startup
let saveTimer, cursorTimer, petPosition
let ignoreMouse = false
let closing = false
let cleaned = false
let exitCode = 0

function showPanel() {
  if (!panel || panel.isDestroyed() || closing) return
  if (panel.isMinimized()) panel.restore()
  panel.show()
  panel.focus()
}

function showPet() {
  if (!pet || pet.isDestroyed() || closing) return
  pet.showInactive()
  setIgnoreMouse(ignoreMouse)
}

function setIgnoreMouse(ignore) {
  if (typeof ignore !== 'boolean') return
  ignoreMouse = ignore
  clearInterval(cursorTimer)
  pet.setIgnoreMouseEvents(ignore, { forward: true })
  // X11 does not forward native mouse moves through a click-through window.
  if (process.platform !== 'linux' || !ignore || !pet.isVisible()) return
  let last = ''
  cursorTimer = setInterval(() => {
    const point = screen.getCursorScreenPoint()
    const bounds = pet.getContentBounds()
    const x = point.x - bounds.x, y = point.y - bounds.y
    if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) { last = ''; return }
    const key = `${x},${y}`
    if (last === key) return
    last = key
    const zoom = pet.webContents.getZoomFactor()
    pet.webContents.send('moon:pointer', x / zoom, y / zoom)
  }, 50)
}

function visiblePosition(bounds) {
  // Some window managers expose a temporary offscreen coordinate while mapping or hiding a window.
  return screen.getAllDisplays().some(({ workArea: area }) => bounds.x + bounds.width > area.x &&
    bounds.x < area.x + area.width && bounds.y + bounds.height > area.y && bounds.y < area.y + area.height)
}

function persistPosition() {
  clearTimeout(saveTimer)
  if (!pet || pet.isDestroyed()) return
  const bounds = pet.getBounds()
  if (visiblePosition(bounds)) petPosition = { x: bounds.x, y: bounds.y }
  try { savePosition(dataDir, petPosition) } catch (error) { console.warn(`Cannot save pet position: ${error.message}`) }
}

function movePet(dx, dy) {
  if (![dx, dy].every(value => Number.isFinite(value) && Math.abs(value) <= 4096)) return
  const bounds = { ...size, ...petPosition }
  let x = bounds.x + Math.round(dx)
  let y = bounds.y + Math.round(dy)
  const { workArea } = screen.getDisplayNearestPoint({ x: x + Math.round(bounds.width / 2), y: y + Math.round(bounds.height / 2) })
  // Keep a usable portion on screen while allowing drags between adjacent displays.
  x = Math.min(workArea.x + workArea.width - 80, Math.max(workArea.x - bounds.width + 80, x))
  y = Math.min(workArea.y + workArea.height - 80, Math.max(workArea.y - bounds.height + 80, y))
  petPosition = { x, y }
  pet.setPosition(x, y, false)
}

function bindIPC() {
  function authorized(event, petOnly = false) {
    return !closing && (trustedFrame(event, pet, petURL) || (!petOnly && trustedFrame(event, panel, panelURL)))
  }
  for (const [channel, length, call] of [
    ['moon:get-state', 0, () => runtime.getState()],
    ['moon:demo-start', 0, () => runtime.demoStart()],
    ['moon:demo-decide', 1, choice => runtime.demoDecide(choice)],
  ]) {
    ipcMain.handle(channel, (event, ...args) => {
      if (!authorized(event) || args.length !== length) throw new Error('Rejected IPC request.')
      return call(...args)
    })
  }
  for (const [channel, length, petOnly, call] of [
    ['moon:open-panel', 0, false, showPanel], ['moon:hide-pet', 0, false, () => pet.hide()],
    ['moon:show-pet', 0, false, showPet], ['moon:move-pet', 2, true, movePet],
    ['moon:ignore-mouse', 1, true, setIgnoreMouse],
  ]) {
    ipcMain.on(channel, (event, ...args) => {
      if (args.length === length && authorized(event, petOnly)) call(...args)
    })
  }
  runtime.subscribe(state => {
    for (const [window, url] of [[pet, petURL], [panel, panelURL]]) {
      if (window && !window.isDestroyed() && window.webContents.getURL().split('#')[0] === url) {
        window.webContents.send('moon:state', state)
      }
    }
  })
}

function createTray() {
  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, 'tray.png')).resize({ width: 22, height: 22 })
    tray = new Tray(icon)
    tray.setToolTip('AgentMoon · Companion studio')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open control panel', click: showPanel }, { label: 'Show companion', click: showPet },
      { label: 'Hide companion', click: () => pet.hide() }, { type: 'separator' },
      { label: 'Quit AgentMoon', click: () => app.quit() },
    ]))
    tray.on('click', showPanel)
  } catch (error) {
    tray?.destroy()
    tray = undefined
    console.warn(`System tray unavailable: ${error.message}`)
  }
}

async function launch() {
  await app.whenReady()
  if (closing) return
  await access(path.join(dist, 'index.html')).catch(() => { throw new Error('Build the frontend with npm run build before launching AgentMoon.') })
  runtime = new TaskRuntime({ dataDir })
  service = await startService(runtime, dataDir)
  if (closing) return
  const ui = session.fromPartition('persist:agentmoon-studio')
  ui.protocol.handle('agentmoon', request => serveAsset(dist, request))
  ui.setPermissionCheckHandler(() => false)
  ui.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  ui.on('will-download', event => event.preventDefault())
  const webPreferences = {
    preload: path.join(__dirname, 'preload.cjs'), session: ui, sandbox: true, contextIsolation: true,
    nodeIntegration: false, webSecurity: true, webviewTag: false, navigateOnDragDrop: false,
  }
  const area = screen.getPrimaryDisplay().workArea
  panel = new BrowserWindow({
    title: 'AgentMoon · Companion studio', width: Math.min(1160, area.width), height: Math.min(800, area.height),
    minWidth: Math.min(720, area.width), minHeight: Math.min(540, area.height), show: false,
    autoHideMenuBar: true, backgroundColor: '#101019', webPreferences,
  })
  petPosition = restorePosition(screen, readPosition(dataDir))
  pet = new BrowserWindow({
    title: 'AgentMoon · Companion', ...size, ...petPosition,
    show: false, transparent: true, backgroundColor: '#00000000',
    frame: false, hasShadow: false, alwaysOnTop: true, skipTaskbar: true, resizable: false,
    fullscreenable: false, maximizable: false, webPreferences,
  })
  pet.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  pet.on('hide', () => clearInterval(cursorTimer))
  pet.on('move', () => { clearTimeout(saveTimer); saveTimer = setTimeout(persistPosition, 250) })
  function adjustForDisplays() {
    if (closing || pet.isDestroyed()) return
    petPosition = restorePosition(screen, petPosition)
    pet.setPosition(petPosition.x, petPosition.y, false)
  }
  screen.on('display-removed', adjustForDisplays)
  screen.on('display-metrics-changed', adjustForDisplays)
  for (const window of [panel, pet]) {
    const web = window.webContents
    web.setWindowOpenHandler(() => ({ action: 'deny' }))
    web.on('will-navigate', event => event.preventDefault())
    web.on('will-frame-navigate', event => event.preventDefault())
    web.on('will-attach-webview', event => event.preventDefault())
    web.on('render-process-gone', (_event, details) => {
      if (!closing) { console.error(`AgentMoon renderer exited: ${details.reason}`); exitCode = 1; app.quit() }
    })
  }
  panel.on('close', event => {
    if (closing) return
    event.preventDefault()
    if (tray) panel.hide()
    else app.quit()
  })
  pet.on('close', event => {
    if (closing) return
    event.preventDefault()
    pet.hide()
    if (!tray) showPanel()
  })
  bindIPC()
  createTray()
  await Promise.all([panel.loadURL(panelURL), pet.loadURL(petURL)])
  if (!closing) { showPet(); showPanel() }
}

function ownInstance() {
  prepareDataDirectory(dataDir)
  app.setPath('userData', dataDir)
  if (!app.requestSingleInstanceLock()) { app.quit(); return }
  app.on('second-instance', showPanel)
  app.on('activate', showPanel)
  app.on('before-quit', event => {
    if (cleaned) return
    event.preventDefault()
    if (closing) return
    closing = true
    void (async () => {
      await startup?.catch(() => {})
      clearInterval(cursorTimer)
      persistPosition()
      const results = await Promise.allSettled([runtime?.close(), service?.close()])
      for (const result of results) if (result.status === 'rejected') { console.error(result.reason); exitCode = 1 }
      tray?.destroy()
      cleaned = true
      if (exitCode) app.exit(exitCode)
      else app.quit()
    })()
  })
  process.on('SIGTERM', () => app.quit())
  process.on('SIGINT', () => app.quit())
  startup = launch()
  startup.catch(error => { console.error(error.message); exitCode = 1; app.quit() })
}

try { ownInstance() } catch (error) { console.error(error.message); app.exit(1) }
