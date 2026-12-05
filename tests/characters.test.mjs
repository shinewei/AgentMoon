import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const assets = new URL('../public/', import.meta.url);
const characters = JSON.parse(await readFile(new URL('characters/index.json', assets), 'utf8'));
const required = ['idle', 'working', 'waiting', 'completed', 'failed', 'pet'];

function losslessDimensions(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8L');
  assert.equal(bytes[20], 0x2f);
  const bits = bytes.readUInt32LE(21);
  assert.equal((bits >>> 28) & 1, 1, 'Transparent alpha channel');
  return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
}

test('The ten wardrobe pairs contain full-size, distinct lossless illustrations and a ten-cell effects atlas', async () => {
  const unique = new Set();
  for (let n = 1; n <= 10; n++) {
    const outfit = String(n).padStart(2, '0');
    const dimension = n <= 5 ? 1024 : 1194;
    for (const character of ['xingye', 'wangshu']) {
      const bytes = await readFile(new URL(`characters/skins/${outfit}/${character}.webp`, assets));
      assert.deepEqual(losslessDimensions(bytes), [dimension, dimension]);
      unique.add(createHash('sha256').update(bytes).digest('hex'));
    }
  }
  assert.equal(unique.size, 20);
  const atlas = await readFile(new URL('characters/skins/effects.webp', assets));
  assert.deepEqual(losslessDimensions(atlas), [5 * 64, 2 * 64]);
});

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
