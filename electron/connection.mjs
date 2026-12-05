import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { lstatSync, mkdirSync } from 'node:fs'

export function dataDirectory() {
  return resolve(process.env.AGENTMOON_DATA_DIR || join(homedir(), '.agentmoon'))
}

export function prepareDataDirectory(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const stat = lstatSync(directory)
  if (!stat.isDirectory() || (process.platform !== 'win32' &&
      (stat.uid !== process.getuid() || (stat.mode & 0o022) !== 0))) {
    throw new Error('AGENTMOON_DATA_DIR must be a directory owned by you and writable only by you.')
  }
}
