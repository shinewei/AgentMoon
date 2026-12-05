import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, lstat, mkdir, mkdtemp, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const samples = fileURLToPath(new URL('./samples/', import.meta.url))
const active = phase => phase === 'working' || phase === 'waiting'

export class RuntimeError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function validateEvent(event) {
  if (!event || typeof event !== 'object' || Array.isArray(event) ||
      Object.keys(event).some(key => !['taskId', 'phase', 'message', 'artifacts'].includes(key))) {
    throw new RuntimeError(400, 'Expected taskId, phase, message and optional artifacts.')
  }
  const { taskId, phase, message, artifacts } = event
  if (typeof taskId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(taskId)) {
    throw new RuntimeError(400, 'Invalid taskId (1–80 letters, digits, hyphens, underscores or dots).')
  }
  if (!['working', 'waiting', 'completed', 'failed'].includes(phase)) {
    throw new RuntimeError(400, 'Invalid event phase.')
  }
  const text = (value, max) => typeof value === 'string' && value.trim().length > 0 &&
    value.length <= max && !/[\u0000-\u001f\u007f]/u.test(value)
  if (!text(message, 300)) throw new RuntimeError(400, 'A message of 1–300 printable characters is required.')
  if (artifacts !== undefined && (!Array.isArray(artifacts) || artifacts.length > 16 ||
      artifacts.some(item => !text(item, 1024)))) {
    throw new RuntimeError(400, 'Expected up to 16 artifact labels of 1–1024 printable characters.')
  }
  return { taskId, phase, message: message.trim(), ...(artifacts && { artifacts: [...artifacts] }) }
}

/** All writes target a private per-run directory. Exclusive copies preserve every existing image. */
async function moveExclusive(source, destination) {
  await copyFile(source, destination, constants.COPYFILE_EXCL)
  await unlink(source)
}

export class TaskRuntime {
  #state = { phase: 'idle', message: 'Ready when you are.' }
  #listeners = new Set()
  #finishedExternal = new Set()
  #controller = new AbortController()
  #pending
  #demo

  constructor({ dataDir, stepDelayMs = 600 }) {
    this.dataDir = dataDir
    this.stepDelayMs = stepDelayMs
  }

  getState() { return structuredClone(this.#state) }

  subscribe(fn) {
    this.#listeners.add(fn)
    return () => this.#listeners.delete(fn)
  }

  #update(state) {
    this.#state = state
    for (const listener of this.#listeners) listener(this.getState())
    return this.getState()
  }

  #ensureOpen() {
    if (this.#controller.signal.aborted) throw new RuntimeError(503, 'AgentMoon is shutting down.')
  }

  applyEvent(input) {
    this.#ensureOpen()
    const event = validateEvent(input)
    const current = this.#state
    if (active(current.phase)) {
      if (current.source !== 'external' || current.taskId !== event.taskId) {
        throw new RuntimeError(409, 'Another task is active.')
      }
    } else if (event.phase !== 'working' || this.#finishedExternal.has(event.taskId)) {
      throw new RuntimeError(409, 'Start a new task with a fresh taskId and phase working.')
    }
    if (!active(event.phase)) this.#finishedExternal.add(event.taskId)
    return this.#update({ source: 'external', ...event })
  }

  #work(action) {
    // Delay execution one microtask so simultaneous callers see the reservation first.
    const operation = Promise.resolve().then(action).catch(error => {
      if (!this.#controller.signal.aborted) {
        this.#update({ ...this.#state, phase: 'failed', message: `Image organization failed: ${error.code || 'file operation failed'}.` })
      }
      throw error
    }).finally(() => {
      if (this.#pending === operation) this.#pending = undefined
    })
    this.#pending = operation
    return operation
  }

  async #pause() {
    if (this.stepDelayMs) await delay(this.stepDelayMs, undefined, { signal: this.#controller.signal })
    this.#ensureOpen()
  }

  async demoStart() {
    this.#ensureOpen()
    if (active(this.#state.phase)) throw new RuntimeError(409, 'Another task is active.')
    const taskId = `demo-${randomUUID()}`
    this.#update({ phase: 'working', source: 'demo', taskId, message: 'Organizing two sample images by file type…' })
    return this.#work(async () => {
      this.#ensureOpen()
      const runs = join(this.dataDir, 'demo-runs')
      await mkdir(runs, { recursive: true, mode: 0o700 })
      const run = await mkdtemp(join(runs, 'images-'))
      const inbox = join(run, 'Inbox')
      const folder = join(run, 'Organized', 'PNG')
      await mkdir(inbox)
      await mkdir(folder, { recursive: true })
      const existing = join(folder, 'moonrise.png')
      for (const [name, target] of [
        ['moonrise.png', join(inbox, 'moonrise.png')],
        ['blue-hour.png', join(inbox, 'blue-hour.png')],
        ['moonrise-original.png', existing],
      ]) {
        this.#ensureOpen()
        await copyFile(join(samples, name), target, constants.COPYFILE_EXCL)
      }
      const first = join(folder, 'blue-hour.png')
      await moveExclusive(join(inbox, 'blue-hour.png'), first)
      const incoming = join(inbox, 'moonrise.png')
      try {
        await moveExclusive(incoming, existing)
      } catch (error) {
        if (error.code !== 'EEXIST') throw error
        this.#demo = { incoming, folder, first }
        await this.#pause()
        return this.#update({ ...this.#state, phase: 'waiting', message: 'moonrise.png already exists. Skip the incoming image or keep both with a new name?', artifacts: [first] })
      }
      // The file may have been removed by the user between setup and the exclusive move.
      this.#ensureOpen()
      return this.#update({ ...this.#state, phase: 'completed', message: 'Organized both sample images.', artifacts: [first, existing] })
    })
  }

  async demoDecide(choice) {
    this.#ensureOpen()
    if (!['skip', 'rename'].includes(choice)) throw new RuntimeError(400, 'Choose skip or rename.')
    if (this.#state.source !== 'demo' || this.#state.phase !== 'waiting' || !this.#demo) {
      throw new RuntimeError(409, 'No demo is waiting for a decision.')
    }
    const { incoming, folder, first } = this.#demo
    this.#demo = undefined
    this.#update({ ...this.#state, phase: 'working', message: choice === 'skip' ? 'Leaving the incoming image in Inbox…' : 'Finding an available name for moonrise.png…' })
    return this.#work(async () => {
      await this.#pause()
      const artifacts = [first]
      let message = 'Organized one image. Left moonrise.png in Inbox.'
      if (choice === 'rename') {
        for (let number = 2; ; number++) {
          this.#ensureOpen()
          const name = `moonrise (${number}).png`
          const destination = join(folder, name)
          try {
            await moveExclusive(incoming, destination)
          } catch (error) {
            if (error.code === 'EEXIST') continue
            throw error
          }
          artifacts.push(destination)
          message = `Organized both images. Kept the incoming image as ${name}.`
          break
        }
      } else {
        await lstat(incoming)
      }
      this.#ensureOpen()
      return this.#update({ ...this.#state, phase: 'completed', message, artifacts })
    })
  }

  async close() {
    this.#controller.abort()
    if (active(this.#state.phase)) {
      this.#update({ ...this.#state, phase: 'failed', message: 'AgentMoon closed before the task finished.' })
    }
    await this.#pending?.catch(() => {})
    this.#demo = undefined
    this.#listeners.clear()
  }
}
