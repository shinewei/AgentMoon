const { readFile } = require('node:fs/promises')
const path = require('node:path')

// Keep the original origin so installed pets retain their localStorage preferences.
const petURL = 'agentmoon://studio/index.html?desktop=1'
const contentTypes = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.avif': 'image/avif',
}
const csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

async function serveAsset(dist, request) {
  try {
    const url = new URL(request.url)
    if (request.method !== 'GET' || url.protocol !== 'agentmoon:' || url.host !== 'studio' || url.username || url.password) {
      return new Response(null, { status: 403 })
    }
    const parts = decodeURIComponent(url.pathname).slice(1).split('/')
    if (parts.some(part => !part || part.startsWith('.') || /[\\:\u0000-\u001f]/.test(part))) return new Response(null, { status: 404 })
    const file = path.join(dist, ...parts)
    const mime = contentTypes[path.extname(file).toLowerCase()]
    if (!mime) return new Response(null, { status: 404 })
    return new Response(await readFile(file), { headers: {
      'Content-Type': mime, 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff',
    } })
  } catch {
    return new Response(null, { status: 404 })
  }
}

function trustedFrame(event, window, expectedURL) {
  if (!window || window.isDestroyed() || !event.senderFrame || event.sender !== window.webContents ||
      event.senderFrame !== window.webContents.mainFrame) return false
  return event.senderFrame.url.split('#')[0] === expectedURL
}

module.exports = { petURL, serveAsset, trustedFrame }
