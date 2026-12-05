import { randomUUID } from 'node:crypto'
import { createTaskStarter, postEvent } from './desktop.js'

/** @param {import('@earendil-works/pi-coding-agent').ExtensionAPI} pi */
export default function agentMoon(pi) {
  registerAgentMoon(pi, createTaskStarter())
}

export function registerAgentMoon(pi, startTask) {
  let active
  let pending = Promise.resolve()

  function report(run, phase, message, terminal = false) {
    pending = pending.then(async () => {
      if (!run.connection) return
      const event = { taskId: run.id, phase, message }
      try {
        if (await postEvent(run.connection, event) !== 200) run.connection = undefined
      } catch {
        if (terminal) await postEvent(run.connection, event).catch(() => {})
      }
    })
  }

  pi.on('agent_start', () => {
    // Automatic retries and queued continuations can start several loops before settlement.
    if (active) return
    const run = active = { id: `pi-${randomUUID()}`, outcome: 'error', waiting: false }
    pending = pending.then(async () => {
      const event = { taskId: run.id, phase: 'working', message: 'Pi is working.' }
      run.connection = await startTask(event).catch(() => undefined)
    })
  })

  pi.on('ui_prompt_start', () => {
    if (!active || active.waiting) return
    active.waiting = true
    report(active, 'waiting', 'Pi is waiting for your input.')
  })
  pi.on('ui_prompt_end', () => {
    if (!active?.waiting) return
    active.waiting = false
    report(active, 'working', 'Pi is working.')
  })

  pi.on('agent_before_settle', event => {
    if (active) active.outcome = event.outcome
  })

  function finish(phase, message) {
    if (active) report(active, phase, message, true)
    active = undefined
  }

  pi.on('agent_settled', event => {
    if (event.aborted || active?.outcome === 'aborted') finish('failed', 'Pi was cancelled.')
    else if (active?.outcome === 'completed') finish('completed', 'Pi finished.')
    else finish('failed', 'Pi encountered an error.')
  })
  pi.on('session_shutdown', () => {
    finish('failed', 'Pi closed before the task finished.')
    return pending
  })
}
