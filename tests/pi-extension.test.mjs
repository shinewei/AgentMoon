import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { TaskRuntime } from '../electron/runtime.mjs'
import { startService } from '../electron/service.mjs'
import { registerAgentMoon } from '../integrations/pi-agentmoon/index.js'
import { createTaskStarter, windowsExecutable } from '../integrations/pi-agentmoon/desktop.js'

function piClient(startTask) {
  const handlers = new Map()
  registerAgentMoon({ on: (name, handler) => handlers.set(name, handler) }, startTask)
  return (type, fields = {}) => handlers.get(type)?.({ type, ...fields })
}

async function fixture(t) {
  const parent = await realpath(tmpdir())
  const directory = await mkdtemp(join(parent, 'pi-agentmoon-'))
  const runtime = new TaskRuntime({ dataDir: directory })
  const states = []
  runtime.subscribe(state => states.push(state))
  let service
  const open = async () => { service = await startService(runtime, directory) }
  t.after(async () => {
    await service?.close()
    await runtime.close()
    assert.equal(dirname(await realpath(directory)), parent)
    assert.ok(basename(directory).startsWith('pi-agentmoon-'))
    await rm(directory, { recursive: true, force: true })
  })
  const lockPath = process.platform === 'win32' ? `\\\\.\\pipe\\pi-agentmoon-test-${randomUUID()}` : join(directory, 'lock')
  const client = options => piClient(createTaskStarter({ directory, executable: null, lockPath, ...options }))
  return { directory, runtime, states, open, client }
}

function settle(emit, outcome = 'completed') {
  emit('agent_before_settle', { outcome })
  emit('agent_settled', { aborted: outcome === 'aborted' })
}

// Event fixtures include private fields so that accidentally forwarding any Pi payload is observable.
test('streamed tools, failed tools and automatic continuation form one private task', async t => {
  const { client, states, open } = await fixture(t)
  await open()
  const emit = client()
  const secret = 'private-prompt-tool-argument-or-provider-key'
  emit('input', { text: secret })
  emit('ui_prompt_start', { title: secret })
  emit('agent_start')
  for (let i = 0; i < 2; i++) {
    emit('message_update', { assistantMessageEvent: { delta: secret } })
    emit('tool_execution_start', { args: { file: secret } })
    emit('tool_execution_update', { partialResult: secret })
    emit('tool_execution_end', { result: secret, isError: true })
    emit('turn_end', { message: { content: secret } })
  }
  emit('agent_end', { messages: [{ role: 'assistant', errorMessage: secret }] })
  emit('agent_before_settle', { outcome: 'error' })
  emit('agent_start')
  emit('ui_prompt_start', { kind: 'confirm', title: secret })
  emit('ui_prompt_end', { kind: 'confirm', title: secret })
  settle(emit)
  await emit('session_shutdown')
  assert.deepEqual(states.map(s => s.phase), ['working', 'waiting', 'working', 'completed'])
  assert.equal(new Set(states.map(s => s.taskId)).size, 1)
  assert.match(states[0].taskId, /^pi-[\da-f-]{36}$/)
  assert.ok(!JSON.stringify(states).includes(secret))
  for (const state of states) assert.deepEqual(Object.keys(state).sort(), ['message', 'phase', 'source', 'taskId'])
})

test('success, model error, Escape, cancelled outcome and shutdown close fresh IDs exactly once', async t => {
  const { client, states, open } = await fixture(t)
  await open()
  const emit = client()
  for (const outcome of ['completed', 'error', 'aborted']) {
    emit('agent_start')
    settle(emit, outcome)
  }
  emit('agent_start')
  emit('agent_before_settle', { outcome: 'aborted' })
  emit('agent_settled', { aborted: false })
  emit('agent_start')
  emit('agent_settled', { aborted: true })
  emit('agent_start')
  emit('ui_prompt_start')
  await Promise.all([emit('session_shutdown'), emit('session_shutdown')])
  const finals = states.filter(s => s.phase === 'completed' || s.phase === 'failed')
  assert.deepEqual(finals.map(s => s.phase), ['completed', 'failed', 'failed', 'failed', 'failed', 'failed'])
  assert.match(finals[1].message, /error/)
  for (const state of finals.slice(2, 5)) assert.match(state.message, /cancelled/)
  assert.match(finals.at(-1).message, /closed/)
  assert.equal(new Set(finals.map(s => s.taskId)).size, 6)
})

test('offline discovery is silent and the next task discovers a newly started pet', async t => {
  const { client, states, open } = await fixture(t)
  const emit = client()
  emit('agent_start')
  settle(emit)
  await emit('session_shutdown')
  assert.deepEqual(states, [])
  await open()
  emit('agent_start')
  settle(emit)
  await emit('session_shutdown')
  assert.deepEqual(states.map(s => s.phase), ['working', 'completed'])
})

test('an overlapping Pi session cannot advance or claim the owner’s task', async t => {
  const { client, states, open, runtime } = await fixture(t)
  await open()
  const first = client(), second = client()
  const started = new Promise(resolve => runtime.subscribe(resolve))
  first('agent_start')
  await started
  second('agent_start')
  second('ui_prompt_start')
  await second('session_shutdown')
  settle(first)
  await first('session_shutdown')
  assert.deepEqual(states.map(s => s.phase), ['working', 'completed'])
  assert.equal(states[0].taskId, states[1].taskId)
})

test('a missing acknowledgement times out off the event path and still closes the task', { timeout: 5000 }, async t => {
  const { directory, client } = await fixture(t)
  const phases = []
  const server = createServer(async (request, response) => {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    phases.push(JSON.parse(Buffer.concat(chunks)).phase)
    if (phases.length > 1) response.end('{}')
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => { server.closeAllConnections(); server.close() })
  await writeFile(join(directory, 'connection.json'), JSON.stringify({ port: server.address().port, token: 'a'.repeat(64) }))
  const emit = client()
  assert.equal(emit('agent_start'), undefined)
  settle(emit)
  await emit('session_shutdown')
  assert.deepEqual(phases, ['working', 'completed'])
})

test('only an explicit fully qualified Windows AgentMoon executable enables launch', () => {
  const path = 'C:\\Program Files\\AgentMoon\\AgentMoon.exe'
  assert.equal(windowsExecutable('win32', path), path)
  assert.equal(windowsExecutable('linux', path), undefined)
  for (const invalid of [undefined, '', 'AgentMoon.exe', '\\AgentMoon.exe', 'C:AgentMoon.exe', 'C:\\other.exe', `${path} --flag`]) {
    assert.equal(windowsExecutable('win32', invalid), undefined)
  }
})

test('simultaneous cold starts launch once and flush a fast task on shutdown', async t => {
  const { client, states, open } = await fixture(t)
  let launches = 0
  const options = { executable: 'C:\\pet\\AgentMoon.exe', launch: async () => {
    launches++
    await delay(120)
    await open()
  } }
  const first = client(options), second = client(options)
  for (const emit of [first, second]) {
    emit('agent_start')
    settle(emit)
  }
  await Promise.all([first('session_shutdown'), second('session_shutdown')])
  assert.equal(launches, 1)
  assert.ok(states.length >= 2)
  for (let i = 0; i < states.length; i += 2) {
    assert.deepEqual(states.slice(i, i + 2).map(s => s.phase), ['working', 'completed'])
    assert.equal(states[i].taskId, states[i + 1].taskId)
  }
})

test('an unavailable executable or readiness timeout does not break Pi or repeatedly launch', async t => {
  const { client, states } = await fixture(t)
  for (const failure of ['spawn', 'readiness']) {
    let launches = 0
    const emit = client({ executable: 'C:\\pet\\AgentMoon.exe', readyMs: 100, launch: async () => {
      launches++
      if (failure === 'spawn') throw new Error('missing executable')
    } })
    for (let i = 0; i < 2; i++) {
      emit('agent_start')
      settle(emit)
    }
    await emit('session_shutdown')
    assert.equal(launches, 1)
  }
  assert.deepEqual(states, [])
})
