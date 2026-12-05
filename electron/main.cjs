const { app, BrowserWindow, ipcMain, Menu, nativeImage, protocol, screen, session, Tray } = require('electron')
const { access, readFile } = require('node:fs/promises')
const path = require('node:path')
const { dataDirectory, prepareDataDirectory } = require('./connection.mjs')
const { TaskRuntime } = require('./runtime.mjs')
const { startService } = require('./service.mjs')
const { petURL, serveAsset, trustedFrame } = require('./renderer.cjs')
const { size, readPosition, restorePosition, savePosition } = require('./placement.cjs')
const outfits = require('./outfits.json')
const outfitIds = Object.keys(outfits).sort()

app.enableSandbox()
protocol.registerSchemesAsPrivileged([{ scheme: 'agentmoon', privileges: { standard: true, secure: true, supportFetchAPI: true } }])
const dataDir = dataDirectory()
const dist = path.resolve(__dirname, '../dist')
let pet, tray, menu, runtime, service, startup
const companions = []
let selectedCharacter, selectedOutfit
let saveTimer, cursorTimer, petPosition
let ignoreMouse = false
let closing = false
let cleaned = false
let exitCode = 0

function showPet() {
  if (!pet || pet.isDestroyed() || closing) return
  if (pet.isMinimized()) pet.restore()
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

function sendToPet(channel, value) {
  if (!closing && pet && !pet.isDestroyed() && pet.webContents.getURL().split('#')[0] === petURL) {
    pet.webContents.send(channel, value)
    return true
  }
  return false
}

function setCharacter(id, outfit) {
  if (!companions.some(companion => companion.id === id)) return
  const hasWardrobe = id === 'xingye' || id === 'wangshu'
  const nextOutfit = hasWardrobe ? (outfitIds.includes(outfit) ? outfit : '01') : undefined
  if (id === selectedCharacter && nextOutfit === selectedOutfit) return
  selectedCharacter = id
  selectedOutfit = nextOutfit
  updateMenu()
}

function bindIPC() {
  function authorized(event) {
    return !closing && trustedFrame(event, pet, petURL)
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
  for (const [channel, length, call] of [
    ['moon:open-menu', 0, () => menu.popup({ window: pet })], ['moon:set-character', 2, setCharacter],
    ['moon:hide-pet', 0, () => pet.hide()], ['moon:show-pet', 0, showPet],
    ['moon:move-pet', 2, movePet], ['moon:ignore-mouse', 1, setIgnoreMouse],
  ]) {
    ipcMain.on(channel, (event, ...args) => {
      if (args.length === length && authorized(event)) call(...args)
    })
  }
  runtime.subscribe(state => {
    sendToPet('moon:state', state)
    updateMenu(state)
  })
}

function updateMenu(state = runtime.getState()) {
  if (closing || !menu) return
  const waiting = state.phase === 'waiting' && state.source === 'demo'
  menu.getMenuItemById('start-demo').enabled = state.phase !== 'working' && state.phase !== 'waiting'
  menu.getMenuItemById('decide-rename').enabled = waiting
  menu.getMenuItemById('decide-skip').enabled = waiting
  menu.getMenuItemById('show-pet').enabled = !pet.isVisible()
  menu.getMenuItemById('hide-pet').enabled = pet.isVisible()
  for (const { id } of companions) {
    const item = menu.getMenuItemById(`character-${id}`)
    item.enabled = selectedCharacter !== undefined
    if (id === selectedCharacter) item.checked = true
  }
  menu.getMenuItemById('wardrobe').enabled = selectedOutfit !== undefined
  if (selectedOutfit) menu.getMenuItemById(`outfit-${selectedOutfit}`).checked = true
  // Linux tray implementations need the menu reattached after item changes.
  if (process.platform === 'linux') tray?.setContextMenu(menu)
}

function demoAction(run) {
  return () => {
    if (closing) return
    run().catch(error => {
      if (!closing) console.warn(`Demo action failed: ${error.message}`)
    })
  }
}

function createTray() {
  menu = Menu.buildFromTemplate([
    { label: '切换伙伴', submenu: companions.map(({ id, name }) => ({
      id: `character-${id}`, label: name, type: 'radio', click: () => sendToPet('moon:character', id),
    })) },
    { id: 'wardrobe', label: '换装', submenu: outfitIds.map(outfit => ({
      id: `outfit-${outfit}`, label: `${outfit} · ${outfits[outfit]}`, type: 'radio',
      click: () => sendToPet('moon:outfit', { character: selectedCharacter, outfit }),
    })) },
    { id: 'show-pet', label: '显示桌宠', click: showPet },
    { id: 'hide-pet', label: '隐藏桌宠', click: () => pet.hide() },
    { type: 'separator' },
    { id: 'start-demo', label: '开始图片整理演示', click: demoAction(() => runtime.demoStart()) },
    { id: 'decide-rename', label: '重命名并保留两张图片', click: demoAction(() => runtime.demoDecide('rename')) },
    { id: 'decide-skip', label: '跳过重复图片', click: demoAction(() => runtime.demoDecide('skip')) },
    { type: 'separator' },
    { id: 'quit', label: '退出 AgentMoon', click: () => app.quit() },
  ])
  updateMenu()
  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, 'tray.png')).resize({ width: 22, height: 22 })
    tray = new Tray(icon)
    tray.setToolTip('AgentMoon · 桌宠')
    tray.setContextMenu(menu)
    tray.on('click', showPet)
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
  const catalog = JSON.parse(await readFile(path.join(dist, 'characters', 'index.json'), 'utf8'))
  const ids = new Set()
  for (const entry of catalog) {
    if (typeof entry?.id !== 'string' || !entry.id.trim() || ids.has(entry.id) ||
        typeof entry.name !== 'string' || !entry.name.trim()) continue
    ids.add(entry.id)
    companions.push({ id: entry.id, name: entry.name })
  }
  if (!companions.length) throw new Error('No bundled companions found.')
  runtime = new TaskRuntime({ dataDir })
  service = await startService(runtime, dataDir, {
    pet: () => Boolean(selectedCharacter && pet && !pet.isDestroyed() &&
      !pet.webContents.isLoadingMainFrame() && sendToPet('moon:pet')),
  })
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
  petPosition = restorePosition(screen, readPosition(dataDir))
  pet = new BrowserWindow({
    title: 'AgentMoon · Companion', ...size, ...petPosition,
    show: false, transparent: true, backgroundColor: '#00000000',
    frame: false, hasShadow: false, alwaysOnTop: true, skipTaskbar: true, resizable: false,
    fullscreenable: false, maximizable: false, webPreferences,
  })
  if (process.platform !== 'darwin') pet.setMenu(null)
  pet.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  pet.on('show', () => updateMenu())
  pet.on('hide', () => { clearInterval(cursorTimer); updateMenu() })
  pet.on('move', () => { clearTimeout(saveTimer); saveTimer = setTimeout(persistPosition, 250) })
  function adjustForDisplays() {
    if (closing || pet.isDestroyed()) return
    petPosition = restorePosition(screen, petPosition)
    pet.setPosition(petPosition.x, petPosition.y, false)
  }
  screen.on('display-removed', adjustForDisplays)
  screen.on('display-metrics-changed', adjustForDisplays)
  const web = pet.webContents
  web.setWindowOpenHandler(() => ({ action: 'deny' }))
  web.on('will-navigate', event => event.preventDefault())
  web.on('will-frame-navigate', event => event.preventDefault())
  web.on('will-attach-webview', event => event.preventDefault())
  web.on('did-start-navigation', details => {
    if (details.isMainFrame && !details.isSameDocument) {
      selectedCharacter = undefined
      selectedOutfit = undefined
      updateMenu()
    }
  })
  web.on('render-process-gone', (_event, details) => {
    if (!closing) { console.error(`AgentMoon renderer exited: ${details.reason}`); exitCode = 1; app.quit() }
  })
  pet.on('close', event => {
    if (closing) return
    event.preventDefault()
    if (tray) pet.hide()
    else app.quit()
  })
  bindIPC()
  createTray()
  await pet.loadURL(petURL)
  showPet()
}

function ownInstance() {
  prepareDataDirectory(dataDir)
  app.setPath('userData', dataDir)
  if (!app.requestSingleInstanceLock()) { app.quit(); return }
  app.on('second-instance', showPet)
  app.on('activate', showPet)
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
