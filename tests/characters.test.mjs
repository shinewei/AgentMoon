import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const assets = new URL('../public/', import.meta.url);
const characters = JSON.parse(await readFile(new URL('characters/index.json', assets), 'utf8'));
const required = ['idle', 'working', 'waiting', 'completed', 'failed', 'pet'];

test('The two bundled companions have independent, attributed, local artwork for every pose', async () => {
  assert.deepEqual(characters.map(c => c.id).filter(id => ['wangshu', 'xingye'].includes(id)).sort(), ['wangshu','xingye']);
  assert.equal(new Set(characters.map(c => c.id)).size, characters.length);
  const bundledArtwork = new Set();
  for (const character of characters) {
    for (const key of ['id', 'name', 'nameEn', 'category', 'description', 'author', 'license']) {
      assert.ok(character[key]?.trim(), `${character.id}: ${key}`);
    }
    const isBundled = ['wangshu', 'xingye'].includes(character.id);
    if (isBundled) {
      const portrait = await readFile(new URL(character.portrait, assets));
      assert.equal(portrait.subarray(1, 4).toString(), 'PNG');
    }
    for (const pose of required) {
      const url = new URL(character.poses[pose], assets);
      assert.ok(url.href.startsWith(new URL('characters/', assets).href), `local pose: ${url}`);
      const bytes = await readFile(url);
      assert.ok(bytes.length > 0, `${character.id}: ${pose} is empty`);
      if (isBundled) {
        assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
        assert.equal(bytes[25], 6, 'Sprites use RGBA for the transparent desktop window');
        const hash = createHash('sha256').update(bytes).digest('hex');
        assert.ok(!bundledArtwork.has(hash), `expected a unique ${character.id} ${pose} illustration`);
        bundledArtwork.add(hash);
      }
    }
  }
});
