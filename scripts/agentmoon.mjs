#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { request } from 'node:http'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { dataDirectory } from '../electron/connection.mjs'

const usage = `Usage:
  node scripts/agentmoon.mjs state
  node scripts/agentmoon.mjs animate pet
  node scripts/agentmoon.mjs event <taskId> <working|waiting|completed|failed> <message> [artifact ...]

Start AgentMoon first. The desktop and client share AGENTMOON_DATA_DIR (default ~/.agentmoon).
Use a fresh taskId for each run and send working first. A waiting task can resume with working.`

async function connection() {
  const file = join(dataDirectory(), 'connection.json')
  let record
  try { record = JSON.parse(await readFile(file, 'utf8')) } catch (error) {
    if (error.code === 'ENOENT') throw new Error('Start AgentMoon first, using the same AGENTMOON_DATA_DIR as this client.')
    throw new Error('Cannot read the AgentMoon connection record.')
  }
  if (!Number.isInteger(record?.port) || record.port < 1 || record.port > 65535 ||
      typeof record.token !== 'string' || !/^[0-9a-f]{64}$/.test(record.token)) throw new Error('Invalid AgentMoon connection record.')
  return record
}

async function call(method, route, payload) {
  const { port, token } = await connection()
  const body = payload === undefined ? undefined : JSON.stringify(payload)
  return new Promise((resolve, reject) => {
    const headers = { Authorization: `Bearer ${token}` }
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(body) }
    const req = request({ hostname: '127.0.0.1', port, path: route, method, headers, agent: false }, response => {
      let size = 0
      const chunks = []
      response.on('error', reject)
      response.on('data', chunk => {
        size += chunk.length
        if (size > 65536) req.destroy(new Error('AgentMoon response is too large.'))
        else chunks.push(chunk)
      })
      response.on('end', () => {
        try {
          const result = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          if (response.statusCode !== 200) throw new Error(`AgentMoon ${response.statusCode}: ${result.error || 'request rejected'}`)
          resolve(result)
        } catch (error) { reject(error) }
      })
    })
    req.setTimeout(5000, () => req.destroy(new Error('AgentMoon request timed out.')))
    req.on('error', reject)
    req.end(body)
  })
}

export const getState = () => call('GET', '/v1/state')
export const sendEvent = event => call('POST', '/v1/events', event)
export const playAnimation = animation => call('POST', '/v1/animations', { animation })

async function main(args) {
  if (!args.length || ['-h', '--help', 'help'].includes(args[0])) { console.log(usage); return }
  const [command, taskId, phase, message, ...artifacts] = args
  let state
  if (command === 'state' && args.length === 1) state = await getState()
  else if (command === 'animate' && args.length === 2) state = await playAnimation(args[1])
  else if (command === 'event' && taskId && phase && message) {
    state = await sendEvent({ taskId, phase, message, ...(artifacts.length && { artifacts }) })
  } else throw new Error(usage)
  console.log(JSON.stringify(state, null, 2))
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1 })
}
