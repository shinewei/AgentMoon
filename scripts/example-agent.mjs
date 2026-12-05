#!/usr/bin/env node
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dataDirectory } from '../electron/connection.mjs'
import { sendEvent } from './agentmoon.mjs'

// Run alongside the desktop app. Each event is acknowledged before the next one is sent.
const taskId = `image-inventory-${randomUUID()}`
const report = (phase, message, artifacts) => sendEvent({ taskId, phase, message, artifacts })

async function inventory() {
  await report('working', 'Building a checksum inventory of the sample images…')
  try {
    const samples = fileURLToPath(new URL('../electron/samples/', import.meta.url))
    const images = []
    for (const name of (await readdir(samples)).filter(name => name.endsWith('.png')).sort()) {
      const bytes = await readFile(join(samples, name))
      images.push({ name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
      await report('working', `Indexed ${name}.`)
    }
    const folder = join(dataDirectory(), 'example-reports')
    await mkdir(folder, { recursive: true, mode: 0o700 })
    const output = join(folder, `${taskId}.json`)
    await writeFile(output, JSON.stringify(images, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    await report('completed', `Indexed ${images.length} sample images.`, [output])
    console.log(output)
  } catch (error) {
    await report('failed', 'The sample image inventory failed.').catch(() => {})
    throw error
  }
}

inventory().catch(error => { console.error(error.message); process.exitCode = 1 })
