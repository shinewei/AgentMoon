import { createServer } from 'node:http'
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { prepareDataDirectory } from './connection.mjs'
import { RuntimeError } from './runtime.mjs'

const maxBody = 8192

async function readEvent(request) {
  if ((request.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RuntimeError(415, 'Use application/json.')
  }
  if (Number(request.headers['content-length']) > maxBody) throw new RuntimeError(413, 'Event exceeds 8192 bytes.')
  let size = 0
  const chunks = []
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBody) throw new RuntimeError(413, 'Event exceeds 8192 bytes.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch {
    throw new RuntimeError(400, 'Expected UTF-8 JSON.')
  }
}

export async function startService(runtime, dataDir, { pet } = {}) {
  await prepareDataDirectory(dataDir)
  const token = randomBytes(32).toString('hex')
  const bearer = Buffer.from(`Bearer ${token}`)
  let port
  const server = createServer({ maxHeaderSize: 4096, requestTimeout: 8000, headersTimeout: 5000 }, async (request, response) => {
    function send(status, body) {
      response.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        Connection: 'close',
      })
      response.end(JSON.stringify(body))
    }
    try {
      if (request.headers.host !== `127.0.0.1:${port}` || request.headers.origin !== undefined ||
          request.headers['sec-fetch-site'] !== undefined) {
        throw new RuntimeError(403, 'This interface accepts local agent clients only.')
      }
      const supplied = Buffer.from(request.headers.authorization || '')
      if (supplied.length !== bearer.length || !timingSafeEqual(bearer, supplied)) {
        throw new RuntimeError(401, 'A valid bearer token is required.')
      }
      if (request.url === '/v1/state' && request.method === 'GET') return send(200, runtime.getState())
      if (request.url === '/v1/events' && request.method === 'POST') return send(200, runtime.applyEvent(await readEvent(request)))
      if (request.url === '/v1/animations' && request.method === 'POST') {
        const gesture = await readEvent(request)
        if (gesture?.animation !== 'pet' || Object.keys(gesture).length !== 1) {
          throw new RuntimeError(400, 'Expected {"animation":"pet"}.')
        }
        if (!pet?.()) throw new RuntimeError(503, 'The companion is not ready.')
        return send(200, { animation: 'pet' })
      }
      throw new RuntimeError(['/v1/events', '/v1/state', '/v1/animations'].includes(request.url) ? 405 : 404, 'Unknown method or route.')
    } catch (error) {
      request.resume()
      send(error instanceof RuntimeError ? error.status : 500, { error: error instanceof RuntimeError ? error.message : 'Request failed.' })
    }
  })
  server.maxConnections = 32
  server.setTimeout(8000, socket => socket.destroy())
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => { port = server.address().port; server.off('error', reject); resolve() })
  })
  function stopListening() {
    const closed = new Promise(resolve => server.close(resolve))
    server.closeAllConnections()
    return closed
  }
  const record = join(dataDir, 'connection.json')
  const temporary = join(dataDir, `connection-${randomUUID()}.tmp`)
  const contents = JSON.stringify({ port, token })
  try {
    await writeFile(temporary, contents, { mode: 0o600, flag: 'wx' })
    await rename(temporary, record)
  } catch (error) {
    await stopListening()
    await unlink(temporary).catch(() => {})
    throw error
  }
  let closing
  return {
    port,
    close() {
      closing ??= (async () => {
        await stopListening()
        try {
          if (await readFile(record, 'utf8') === contents) await unlink(record)
        } catch (error) {
          if (error.code !== 'ENOENT') throw error
        }
      })()
      return closing
    },
  }
}
