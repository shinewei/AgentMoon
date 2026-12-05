import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'

const root = new URL('../', import.meta.url)

test('the GitHub landing page introduces the companion in English and links to the illustrated guides', async () => {
  const english = await readFile(new URL('README.md', root), 'utf8')
  const chinese = await readFile(new URL('README.zh-CN.md', root), 'utf8')
  assert.match(english, /^# AgentMoon\b/)
  assert.match(english, /same moon/i)
  assert.match(english, /\(README\.zh-CN\.md\)/)
  assert.match(chinese, /\(README\.md\)/)
  for (const page of [english, chinese]) {
    assert.match(page, /!\[[^\]]+\]\(docs\/media\//)
    assert.ok(page.includes('/v1/animations') && page.includes('/v1/events'))
    for (const [, target] of page.matchAll(/\]\(([^)]+)\)/g)) {
      if (target.startsWith('https://')) continue
      assert.ok((await stat(new URL(target, root))).isFile(), target)
    }
  }
})
