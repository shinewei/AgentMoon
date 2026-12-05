import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { TaskRuntime } from '../electron/runtime.mjs'
import { startService } from '../electron/service.mjs'
import renderer from '../electron/renderer.cjs'
import placement from '../electron/placement.cjs'

const execute = promisify(execFile)
const repo = fileURLToPath(new URL('../', import.meta.url))
const sample = name => readFile(join(repo, 'electron/samples', name))
const phaseEvent = (taskId, phase, message = 'Agent progress') => ({ taskId, phase, message })

async function fixture(t, { http = false, stepDelayMs = 0, pet } = {}) {
  const temporary = await realpath(tmpdir())
  const dir = await mkdtemp(join(temporary, 'agentmoon-test-'))
  const runtime = new TaskRuntime({ dataDir: dir, stepDelayMs })
  let service
  t.after(async () => {
    await Promise.all([service?.close(), runtime.close()])
    assert.equal(dirname(await realpath(dir)), temporary)
    assert.ok(basename(dir).startsWith('agentmoon-test-'))
    await rm(dir, { recursive: true, force: true })
  })
  if (!http) return { runtime, dir }
  service = await startService(runtime, dir, { pet })
  const { token, port } = JSON.parse(await readFile(join(dir, 'connection.json'), 'utf8'))
  const call = async (path, { method = 'GET', body, headers = {} } = {}) => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...headers }, body,
    })
    return { status: response.status, body: await response.json() }
  }
  const post = event => call('/v1/events', { method: 'POST', body: JSON.stringify(event) })
  const cli = (script, ...args) => execute(process.execPath, [join(repo, 'scripts', script), ...args], {
    env: { ...process.env, AGENTMOON_DATA_DIR: dir }, cwd: temporary,
  })
  return { runtime, dir, service, port, token, call, post, cli }
}

for (const choice of ['skip', 'rename']) {
  test(`the demo preserves file contents when choosing ${choice}`, async t => {
    const { runtime } = await fixture(t)
    const phases = []
    const unsubscribe = runtime.subscribe(state => phases.push(state.phase))
    const setup = runtime.demoStart()
    await assert.rejects(runtime.demoStart(), { status: 409 })
    assert.throws(() => runtime.applyEvent(phaseEvent('other', 'working')), { status: 409 })
    const waiting = await setup
    assert.equal(waiting.phase, 'waiting')
    const folder = dirname(waiting.artifacts[0])
    const inbox = join(dirname(dirname(folder)), 'Inbox')
    assert.deepEqual(await readFile(join(folder, 'moonrise.png')), await sample('moonrise-original.png'))
    assert.deepEqual(await readFile(join(inbox, 'moonrise.png')), await sample('moonrise.png'))
    await assert.rejects(runtime.demoDecide('overwrite'), { status: 400 })
    const finishing = runtime.demoDecide(choice)
    await assert.rejects(runtime.demoDecide(choice), { status: 409 })
    const result = await finishing
    assert.equal(result.taskId, waiting.taskId)
    assert.equal(result.source, 'demo')
    assert.deepEqual(phases, ['working', 'waiting', 'working', 'completed'])
    assert.deepEqual(await readFile(result.artifacts[0]), await sample('blue-hour.png'))
    assert.deepEqual(await readFile(join(folder, 'moonrise.png')), await sample('moonrise-original.png'))
    if (choice === 'skip') {
      assert.equal(result.artifacts.length, 1)
      assert.deepEqual(await readdir(inbox), ['moonrise.png'])
      assert.deepEqual((await readdir(folder)).sort(), ['blue-hour.png', 'moonrise.png'])
    } else {
      assert.deepEqual(result.artifacts.map(file => basename(file)), ['blue-hour.png', 'moonrise (2).png'])
      assert.deepEqual(await readFile(result.artifacts[1]), await sample('moonrise.png'))
      assert.deepEqual(await readdir(inbox), [])
    }
    result.artifacts.length = 0
    assert.ok(runtime.getState().artifacts.length)
    unsubscribe()
    assert.equal((await runtime.demoStart()).phase, 'waiting')
    assert.equal(phases.length, 4)
  })
}

test('rename retries with the next available name if another copy already exists', async t => {
  const { runtime } = await fixture(t)
  const waiting = await runtime.demoStart()
  const occupied = join(dirname(waiting.artifacts[0]), 'moonrise (2).png')
  await writeFile(occupied, 'already here', { flag: 'wx' })
  const result = await runtime.demoDecide('rename')
  assert.equal(basename(result.artifacts[1]), 'moonrise (3).png')
  assert.equal(await readFile(occupied, 'utf8'), 'already here')
})

test('a missing incoming image causes a failed demo and releases the task slot', async t => {
  const { runtime, dir } = await fixture(t)
  const waiting = await runtime.demoStart()
  const [run] = await readdir(join(dir, 'demo-runs'))
  const incoming = join(dir, 'demo-runs', run, 'Inbox', 'moonrise.png')
  assert.deepEqual(await readFile(incoming), await sample('moonrise.png'))
  await rename(incoming, join(dir, 'removed-by-user.png'))
  await assert.rejects(runtime.demoDecide('rename'), { code: 'ENOENT' })
  assert.equal(runtime.getState().phase, 'failed')
  assert.deepEqual(await readFile(join(dirname(waiting.artifacts[0]), 'moonrise.png')), await sample('moonrise-original.png'))
  assert.equal(runtime.applyEvent(phaseEvent('recovered', 'working')).source, 'external')
})

test('the HTTP interface rejects invalid authorization, origin, routes, bodies and event schemas', async t => {
  const { call, post, dir, port, token } = await fixture(t, { http: true })
  const wrongHost = await new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path: '/v1/state', headers: { host: 'unexpected.invalid', authorization: `Bearer ${token}` } }, response => {
      response.resume()
      resolve(response.statusCode)
    })
    req.on('error', reject)
    req.end()
  })
  assert.equal(wrongHost, 403)
  if (process.platform !== 'win32') assert.equal((await stat(join(dir, 'connection.json'))).mode & 0o777, 0o600)
  for (const [headers, status] of [
    [{ authorization: '' }, 401], [{ authorization: 'Bearer wrong' }, 401],
    [{ origin: 'null' }, 403], [{ origin: 'https://example.invalid' }, 403], [{ 'sec-fetch-site': 'cross-site' }, 403],
  ]) assert.equal((await call('/v1/state', { headers })).status, status)
  assert.equal((await call('/v1/state?token=anything')).status, 404)
  assert.equal((await call('/v1/events')).status, 405)
  for (const [body, headers, status] of [
    ['{}', { 'content-type': 'text/plain' }, 415], ['not json', {}, 400], [' '.repeat(8193), {}, 413],
  ]) assert.equal((await call('/v1/events', { method: 'POST', headers, body })).status, status)
  const valid = phaseEvent('task', 'working')
  for (const input of [null, [], {}, { ...valid, command: 'anything' }, { ...valid, taskId: '../task' },
    { ...valid, phase: 'idle' }, { ...valid, message: '' }, { ...valid, message: 'line\nbreak' },
    { ...valid, artifacts: [17] }, { ...valid, artifacts: Array(17).fill('x') }, { ...valid, message: 'x'.repeat(301) },
  ]) assert.equal((await post(input)).status, 400)
  assert.equal((await call('/v1/state')).body.phase, 'idle')
})

test('an authenticated gesture reaches the pet without consuming or advancing a task', async t => {
  let ready = false, calls = 0
  const { call, post, cli, runtime } = await fixture(t, { http: true, pet: () => { calls++; return ready } })
  const gesture = (payload, headers) => call('/v1/animations', { method: 'POST', body: JSON.stringify(payload), headers })
  assert.equal((await call('/v1/animations')).status, 405)
  for (const invalid of [null, [], {}, { animation: 'working' }, { animation: 'pet', taskId: 'peek' }]) {
    assert.equal((await gesture(invalid)).status, 400)
  }
  assert.equal((await gesture({ animation: 'pet' }, { authorization: '' })).status, 401)
  assert.equal(calls, 0)
  assert.equal((await gesture({ animation: 'pet' })).status, 503)
  ready = true
  await post(phaseEvent('gesture-demo', 'working'))
  const waiting = (await post(phaseEvent('gesture-demo', 'waiting'))).body
  assert.deepEqual(JSON.parse((await cli('agentmoon.mjs', 'animate', 'pet')).stdout), { animation: 'pet' })
  assert.equal(calls, 2)
  assert.deepEqual(runtime.getState(), waiting)
})

test('external callers reserve one task, resume it from waiting, close it and start a fresh task', async t => {
  const { post, runtime, call } = await fixture(t, { http: true })
  assert.equal((await post(phaseEvent('job', 'completed'))).status, 409)
  const attempts = await Promise.all(['job-1', 'job-2'].map(id => post(phaseEvent(id, 'working'))))
  assert.deepEqual(attempts.map(result => result.status).sort(), [200, 409])
  const id = attempts.find(result => result.status === 200).body.taskId
  assert.equal((await post(phaseEvent(id, 'waiting'))).body.phase, 'waiting')
  await assert.rejects(runtime.demoStart(), { status: 409 })
  await assert.rejects(runtime.demoDecide('skip'), { status: 409 })
  assert.equal((await post(phaseEvent(id, 'working'))).body.phase, 'working')
  const done = { ...phaseEvent(id, 'completed'), artifacts: ['local-report.json'] }
  assert.deepEqual((await post(done)).body, { ...done, source: 'external' })
  assert.deepEqual((await call('/v1/state')).body, runtime.getState())
  assert.equal((await post(phaseEvent(id, 'working'))).status, 409)
  assert.equal((await post(phaseEvent('another', 'working'))).status, 200)
  assert.equal((await post(phaseEvent('another', 'failed'))).body.phase, 'failed')
  assert.equal((await runtime.demoStart()).phase, 'waiting')
})

test('CLI and example work from a different current directory and create a real image inventory', async t => {
  const { cli, runtime } = await fixture(t, { http: true })
  for (const phase of ['working', 'completed']) {
    const { stdout } = await cli('agentmoon.mjs', 'event', 'build-1', phase, `Build ${phase}`)
    assert.equal(JSON.parse(stdout).phase, phase)
  }
  assert.equal(JSON.parse((await cli('agentmoon.mjs', 'state')).stdout).taskId, 'build-1')
  await assert.rejects(cli('agentmoon.mjs', 'event', 'build-1', 'working', 'replay'), /409/)
  const { stdout } = await cli('example-agent.mjs')
  const state = runtime.getState()
  assert.equal(state.phase, 'completed')
  assert.deepEqual(state.artifacts, [stdout.trim()])
  const records = JSON.parse(await readFile(stdout.trim(), 'utf8'))
  assert.equal(records.length, 3)
  assert.ok(records.every(record => record.bytes > 0 && /^[0-9a-f]{64}$/.test(record.sha256)))
})

test('shutdown rejects demo work, releases stalled connections and removes the discovery record', async t => {
  const { runtime, service, dir, port, token } = await fixture(t, { http: true, stepDelayMs: 30000 })
  const task = runtime.demoStart()
  const incomplete = request({ host: '127.0.0.1', port, method: 'POST', path: '/v1/events',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'content-length': '256' } })
  const disconnected = new Promise(resolve => incomplete.on('error', resolve))
  incomplete.write('{')
  const rejection = assert.rejects(task)
  await Promise.all([service.close(), runtime.close(), service.close(), runtime.close(), disconnected, rejection])
  assert.equal(runtime.getState().phase, 'failed')
  assert.throws(() => runtime.applyEvent(phaseEvent('late', 'working')), { status: 503 })
  await assert.rejects(runtime.demoStart(), { status: 503 })
  await assert.rejects(stat(join(dir, 'connection.json')), { code: 'ENOENT' })
  await assert.rejects(fetch(`http://127.0.0.1:${port}/v1/state`))
})

test('native pet coordinates persist across sessions and fit a changed display layout', async t => {
  const { dir } = await fixture(t)
  const primary = { workArea: { x: 2560, y: -400, width: 1280, height: 1024 } }
  const screen = { getPrimaryDisplay: () => primary, getDisplayNearestPoint: () => primary }
  const point = { x: 3000, y: -180 }
  placement.savePosition(dir, point)
  assert.deepEqual(placement.restorePosition(screen, placement.readPosition(dir)), point)
  const bottom = primary.workArea.y + primary.workArea.height - placement.size.height
  const right = primary.workArea.x + primary.workArea.width - placement.size.width
  assert.deepEqual(placement.restorePosition(screen, { x: -900, y: 19000 }), { x: primary.workArea.x, y: bottom })
  assert.deepEqual(placement.restorePosition(screen, { x: 'invalid', y: 8 }), { x: right - 24, y: bottom - 24 })
})

test('the protocol serves bundled assets and IPC trusts only the expected main frame and window', async () => {
  const { petURL, serveAsset, trustedFrame } = renderer
  const mainFrame = { url: petURL }
  const webContents = { mainFrame }
  const window = { isDestroyed: () => false, webContents }
  const event = { senderFrame: mainFrame, sender: webContents }
  assert.equal(trustedFrame(event, window, petURL), true)
  assert.equal(trustedFrame({ ...event, sender: { mainFrame } }, window, petURL), false)
  assert.equal(trustedFrame({ ...event, senderFrame: { url: petURL } }, window, petURL), false)
  assert.equal(trustedFrame(event, { ...window, isDestroyed: () => true }, petURL), false)
  for (const url of [new URL('/untrusted.html', petURL).href, new URL('/index.html', petURL).href, 'https://example.invalid/index.html']) {
    mainFrame.url = url
    assert.equal(trustedFrame(event, window, petURL), false)
  }
  const samples = join(repo, 'electron/samples')
  const asset = (resource, options) => serveAsset(samples, new Request(new URL(resource, petURL), options))
  const picture = await asset('/moonrise.png')
  assert.equal(picture.status, 200)
  assert.equal(picture.headers.get('content-type'), 'image/png')
  assert.equal(picture.headers.get('x-content-type-options'), 'nosniff')
  assert.match(picture.headers.get('content-security-policy'), /frame-src 'none'/)
  assert.deepEqual(Buffer.from(await picture.arrayBuffer()), await sample('moonrise.png'))
  for (const resource of ['/%2e%2e%2ftray.png', '/%5c..%5ctra y.png', '/.credentials', '/unknown.png', '/x.mjs']) {
    assert.equal((await asset(resource)).status, 404)
  }
  assert.equal((await asset('agentmoon://other/moonrise.png')).status, 403)
  assert.equal((await asset('/moonrise.png', { method: 'POST' })).status, 403)
})
