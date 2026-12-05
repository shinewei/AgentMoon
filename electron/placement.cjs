const { randomUUID } = require('node:crypto')
const { readFileSync, writeFileSync, renameSync, unlinkSync } = require('node:fs')
const path = require('node:path')

const size = { width: 200, height: 220 }
const clamp = (n, low, high) => Math.max(low, Math.min(high, n))

function restorePosition(screen, point) {
  if (!Number.isSafeInteger(point?.x) || !Number.isSafeInteger(point?.y) ||
      Math.abs(point.x) > 1000000 || Math.abs(point.y) > 1000000) {
    const area = screen.getPrimaryDisplay().workArea
    point = { x: area.x + area.width - size.width - 24, y: area.y + area.height - size.height - 24 }
  }
  const { workArea } = screen.getDisplayNearestPoint({ x: point.x + size.width / 2, y: point.y + size.height / 2 })
  return {
    x: clamp(point.x, workArea.x, workArea.x + workArea.width - size.width),
    y: clamp(point.y, workArea.y, workArea.y + workArea.height - size.height),
  }
}

function readPosition(dataDir) {
  try { return JSON.parse(readFileSync(path.join(dataDir, 'pet-position.json'), 'utf8')) } catch { return null }
}

function savePosition(dataDir, { x, y }) {
  const temp = path.join(dataDir, `position-${randomUUID()}.tmp`)
  writeFileSync(temp, JSON.stringify({ x, y }), { mode: 0o600, flag: 'wx' })
  try { renameSync(temp, path.join(dataDir, 'pet-position.json')) } catch (error) {
    unlinkSync(temp)
    throw error
  }
}

module.exports = { size, readPosition, restorePosition, savePosition }
