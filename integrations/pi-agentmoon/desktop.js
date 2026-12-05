import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { request } from 'node:http'
import { createServer } from 'node:net'
import { homedir } from 'node:os'
import { join, resolve, win32 } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const timeoutMs = 750
const offline = Symbol('desktop offline')

export function postEvent({ port, token }, event) {
  const body = JSON.stringify(event)
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: '127.0.0.1', port, path: '/v1/events', method: 'POST', agent: false,
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${token}`, 'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    }, response => {
      // The service applies the event before writing its status. No response data is needed.
      response.destroy()
      resolve(response.statusCode)
    })
    req.once('error', reject)
    req.end(body)
  })
}

async function tryStart(directory, event) {
  let connection
  try {
    const text = await readFile(join(directory, 'connection.json'), {
      encoding: 'utf8', signal: AbortSignal.timeout(timeoutMs),
    })
    connection = JSON.parse(text)
    if (!Number.isInteger(connection?.port) || connection.port < 1 || connection.port > 65535 ||
        typeof connection.token !== 'string' || !/^[0-9a-f]{64}$/.test(connection.token)) return
    // A conflicting run stays unreported even if the other client finishes first.
    if (await postEvent(connection, event) === 200) return connection
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ECONNREFUSED') return offline
    // A lost POST acknowledgement can mean working was accepted. Still close that ID.
    if (error.code === 'ABORT_ERR' || error.code === 'ECONNRESET') return connection
  }
}

export function windowsExecutable(platform, value) {
  if (platform === 'win32' && value && win32.isAbsolute(value) && win32.parse(value).root.length > 1 &&
      win32.basename(value).toLowerCase() === 'agentmoon.exe') return value
}

// The child needs its Windows profile and desktop settings, never the Pi provider environment.
function launchDesktop(executable, directory) {
  const env = { AGENTMOON_DATA_DIR: directory }
  for (const key of ['SystemRoot', 'WINDIR', 'SystemDrive', 'TEMP', 'TMP', 'USERPROFILE',
    'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA', 'USERNAME', 'USERDOMAIN']) {
    if (process.env[key]) env[key] = process.env[key]
  }
  return new Promise((resolveLaunch, reject) => {
    const child = spawn(executable, [], {
      cwd: win32.dirname(executable), env, detached: true, shell: false, stdio: 'ignore', windowsHide: true,
    })
    child.once('error', reject)
    child.once('spawn', () => { child.unref(); resolveLaunch() })
  })
}

// Windows releases the named pipe on exit, including if Pi dies during launch.
async function acquireLaunchLock(path) {
  const lock = createServer(socket => socket.destroy())
  return new Promise((resolveLock, reject) => {
    lock.once('error', error => error.code === 'EADDRINUSE' ? resolveLock(undefined) : reject(error))
    lock.listen(path, () => resolveLock(lock))
  })
}

export function createTaskStarter({
  directory = resolve(process.env.AGENTMOON_DATA_DIR || join(homedir(), '.agentmoon')),
  executable = windowsExecutable(process.platform, process.env.AGENTMOON_EXECUTABLE),
  launch = launchDesktop,
  lockPath = `\\\\.\\pipe\\pi-agentmoon-${createHash('sha256').update(directory.toLowerCase()).digest('hex')}`,
  readyMs = 4000,
} = {}) {
  let attemptedLaunch = false
  return async event => {
    let connection = await tryStart(directory, event)
    if (connection !== offline) return connection
    if (!executable || attemptedLaunch) return
    attemptedLaunch = true
    const lock = await acquireLaunchLock(lockPath)
    try {
      if (lock) {
        // Another Pi may have launched the pet between discovery and lock acquisition.
        connection = await tryStart(directory, event)
        if (connection !== offline) return connection
        await launch(executable, directory)
      }
      const deadline = Date.now() + readyMs
      do {
        await delay(100)
        connection = await tryStart(directory, event)
        if (connection !== offline) return connection
      } while (Date.now() < deadline)
    } finally {
      lock?.close()
    }
  }
}
