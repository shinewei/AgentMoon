import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import electronBinary from 'electron';
import { chromium, _electron as electron } from 'playwright';
import { preview } from 'vite';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));
const sample = name => readFile(path.join(root, 'electron/samples', name));
const readyStage = '#stage[data-ready="true"]';
let server, browser, url;

before(async () => {
  server = await preview({ root, base: '/AgentMoon/', preview: { host: '127.0.0.1', port: 0, open: false } });
  url = `http://127.0.0.1:${server.httpServer.address().port}/AgentMoon/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await server?.close(); });

function posePath(character, outfit, pose) {
  return `/characters/skins/${outfit}/${character}${pose === 'idle' ? '' : `/${pose}`}.webp`;
}

async function expectSprite(page, character, pose, outfit = '01') {
  const canvas = page.locator(`${readyStage}[data-character="${character}"][data-pose="${pose}"][data-outfit="${outfit}"]`);
  await canvas.waitFor({ timeout: 10000 });
  if (new URL(page.url()).protocol === 'http:') {
    const image = posePath(character, outfit, pose);
    const loaded = await page.evaluate(image => performance.getEntriesByType('resource')
      .some(entry => new URL(entry.name).pathname.endsWith(image)), image);
    assert.ok(loaded, `Expected the browser to load ${image}`);
  }
}

async function expectTransparentPet(page) {
  const stage = page.locator(readyStage);
  const result = await stage.evaluate(canvas => {
    const { width, height } = canvas;
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    let clear = 0, painted = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] === 0) clear++;
      if (pixels[i] >= 128) painted++;
    }
    const corners = [0, width - 1, width * (height - 1), width * height - 1];
    const backgrounds = [];
    for (let element = canvas; element; element = element.parentElement) {
      const style = getComputedStyle(element);
      backgrounds.push([element.tagName, style.backgroundColor, style.backgroundImage]);
    }
    return { corners: corners.map(i => pixels[4 * i + 3]), clear: clear / (width * height), painted, backgrounds };
  });
  assert.deepEqual(result.corners, [0, 0, 0, 0]);
  assert.ok(result.clear > 0.2 && result.painted > 100, 'Show a visible character with transparent space around it');
  for (const [tag, color, image] of result.backgrounds) {
    assert.equal(color, 'rgba(0, 0, 0, 0)', `${tag} background color`);
    assert.equal(image, 'none', `${tag} background image`);
  }
  assert.equal(await page.locator('nav, aside, [data-view], [data-testid="journal"], [data-testid="library"]').count(), 0);
  return stage.evaluate(canvas => canvas.toDataURL());
}

async function clickCharacter(page, button = 'left') {
  const stage = page.locator(readyStage);
  const position = await stage.evaluate(canvas => {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
    let best = Infinity, point;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (data[4 * (y * width + x) + 3] < 240) continue;
        const distance = (x - width / 2) ** 2 + (y - height / 2) ** 2;
        if (distance >= best) continue;
        best = distance;
        point = { x: (x + 0.5) * canvas.clientWidth / width, y: (y + 0.5) * canvas.clientHeight / height };
      }
    }
    const rect = canvas.getBoundingClientRect();
    return point && { x: rect.left + point.x * rect.width / canvas.clientWidth, y: rect.top + point.y * rect.height / canvas.clientHeight };
  });
  assert.ok(position, 'The companion has a painted region to click');
  // A moving pet never meets locator.click's stable bounding-box requirement.
  await page.mouse.click(position.x, position.y, { button });
}

test('Browser preview loads both transparent companions under a project subpath and remembers the selection', async t => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(url);
  await expectSprite(page, 'wangshu', 'idle');
  const wangshu = await expectTransparentPet(page);
  const download = page.locator('#windows-download');
  assert.ok(await download.isVisible());
  assert.match(await download.innerText(), /Windows/i);
  assert.equal(await download.getAttribute('href'), 'https://github.com/shinewei/AgentMoon/releases/latest');
  await clickCharacter(page, 'right');
  await page.locator('#pet-menu [data-character="xingye"]').click();
  await expectSprite(page, 'xingye', 'idle');
  assert.ok((await expectTransparentPet(page)) !== wangshu, 'Switching characters changes the rendered artwork');
  await page.locator('#menu-hint').click();
  await page.getByTestId('outfit-08').click();
  await expectSprite(page, 'xingye', 'idle', '08');
  await page.reload();
  await expectSprite(page, 'xingye', 'idle', '08');
  await clickCharacter(page);
  await expectSprite(page, 'xingye', 'pet', '08');
  await page.locator('#menu-hint').click();
  await page.locator('#pet-menu [data-character="wangshu"]').click();
  await expectSprite(page, 'wangshu', 'idle');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
});

test('Browser menu previews each task pose and can be operated from the keyboard', async t => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  t.after(() => page.close());
  await page.goto(url);
  for (const state of ['working', 'waiting', 'completed', 'failed', 'idle']) {
    await page.locator('#stage').press('Shift+F10');
    await page.locator(`#pet-menu [data-state="${state}"]`).click();
    await expectSprite(page, 'wangshu', state);
    const stage = page.locator('#stage');
    assert.equal(await stage.getAttribute('data-phase'), state);
    const before = await stage.evaluate(canvas => canvas.toDataURL());
    await delay(140);
    assert.equal(await stage.evaluate(canvas => canvas.toDataURL()), before, `Reduced motion keeps ${state} still`);
  }
});

test('Default companions keep writing at desktop size with planted feet', async t => {
  const page = await browser.newPage({ deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  t.after(() => page.close());
  await page.goto(url);
  await expectSprite(page, 'wangshu', 'idle');
  await page.locator('#stage').press('Shift+F10');
  await page.getByTestId('state-working').click();
  for (const role of ['wangshu', 'xingye']) {
    if (role === 'xingye') {
      await page.locator('#stage').press('Shift+F10');
      await page.getByTestId('character-xingye').click();
    }
    await expectSprite(page, role, 'working');
    // Sample well after both the entry transition and the first writing cycle.
    await delay(2600);
    const samples = await page.locator(readyStage).evaluate(async canvas => {
      const { width, height } = canvas;
      const ctx = canvas.getContext('2d');
      const pixels = () => ctx.getImageData(0, 0, width, height).data;
      let previous = pixels(), footChanges = 0, alphaChanges = 0;
      const handChanges = [];
      for (let sample = 0; sample < 8; sample++) {
        await new Promise(resolve => setTimeout(resolve, 150));
        const current = pixels();
        let visible = 0;
        for (let i = 0; i < current.length; i += 4) {
          if (current[i + 3] !== previous[i + 3]) alphaChanges++;
          const x = (i / 4) % width, y = Math.floor(i / (4 * width));
          const delta = Math.max(Math.abs(current[i] - previous[i]), Math.abs(current[i + 1] - previous[i + 1]),
            Math.abs(current[i + 2] - previous[i + 2]));
          if (y > 170 && delta > 0) footChanges++;
          if (x >= 74 && x <= 124 && y >= 95 && y <= 139 && delta >= 24) visible++;
        }
        handChanges.push(visible);
        previous = current;
      }
      return { width, height, handChanges, footChanges, alphaChanges };
    });
    assert.deepEqual([samples.width, samples.height], [186, 220]);
    assert.ok(samples.handChanges.filter(n => n >= 45).length >= 4, `${role} visible pen strokes: ${samples.handChanges}`);
    assert.equal(samples.footChanges, 0, `${role} feet stay planted`);
    assert.equal(samples.alphaChanges, 0, `${role} keeps the original silhouette`);
    t.diagnostic(`${role} native-size writing pixels per interval: ${samples.handChanges.join(', ')}`);
  }
  const stage = page.locator(readyStage);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const reduced = await stage.evaluate(canvas => canvas.toDataURL());
  await delay(350);
  assert.equal(await stage.evaluate(canvas => canvas.toDataURL()), reduced, 'Reduced motion stops the active stroke');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await stage.press('Shift+F10');
  await page.getByTestId('outfit-08').click();
  await expectSprite(page, 'xingye', 'working', '08');
  await delay(1000);
  const otherOutfit = await stage.evaluate(canvas => canvas.toDataURL());
  await delay(350);
  assert.equal(await stage.evaluate(canvas => canvas.toDataURL()), otherOutfit, 'Other outfits settle after their entry motion');
});

// Playwright cannot select OS menu items. Capture the real menu at the popup boundary,
// then invoke its built-in handler. The renderer, IPC, task runtime and filesystem stay live.
async function chooseNative(app, page, id) {
  await app.evaluate(() => { delete globalThis.testPetMenu; });
  await clickCharacter(page, 'right');
  for (let i = 0; i < 50; i++) {
    if (await app.evaluate(() => Boolean(globalThis.testPetMenu))) break;
    await delay(50);
  }
  await app.evaluate(({ BrowserWindow }, id) => {
    const item = globalThis.testPetMenu?.getMenuItemById(id);
    if (!item?.enabled || !item.visible) throw new Error(`Missing or unavailable native menu item ${id}`);
    item.click(item, BrowserWindow.getAllWindows()[0], {});
  }, id);
}

async function checkNativeWindow(app) {
  const windows = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(win => {
    const prefs = win.webContents.getLastWebPreferences();
    return { visible: win.isVisible(), top: win.isAlwaysOnTop(), sandbox: prefs.sandbox,
      isolated: prefs.contextIsolation, node: prefs.nodeIntegration, resizable: win.isResizable() };
  }));
  assert.equal(windows.length, 1, 'Only the companion BrowserWindow exists, including hidden windows');
  const [win] = windows;
  assert.ok(win.visible && win.sandbox && win.isolated && !win.node && !win.resizable);
  // Bare Linux X servers can lack a window manager to report the stacking order.
  if (process.platform === 'win32' || process.platform === 'darwin') assert.ok(win.top, 'The pet stays above other windows');
}

async function checkRun(data, state, choice) {
  assert.equal(state.source, 'demo');
  assert.equal(state.phase, 'completed');
  const [first] = state.artifacts;
  assert.ok(path.resolve(first).startsWith(path.join(data, 'demo-runs') + path.sep));
  const folder = path.dirname(first);
  const run = path.dirname(path.dirname(folder));
  const inbox = path.join(run, 'Inbox');
  const names = state.artifacts.map(file => path.basename(file));
  assert.deepEqual(names, choice === 'rename' ? ['blue-hour.png', 'moonrise (2).png'] : ['blue-hour.png']);
  assert.deepEqual(await readFile(first), await sample('blue-hour.png'));
  assert.deepEqual(await readFile(path.join(folder, 'moonrise.png')), await sample('moonrise-original.png'));
  const keepBoth = choice === 'rename';
  const incoming = keepBoth ? path.join(folder, 'moonrise (2).png') : path.join(inbox, 'moonrise.png');
  assert.deepEqual(await readFile(incoming), await sample('moonrise.png'));
  assert.deepEqual(await readdir(inbox), keepBoth ? [] : ['moonrise.png']);
  return run;
}

const outfits = Array.from({ length: 10 }, (_, index) => String(index + 1).padStart(2, '0'));
const packagedExe = process.env.AGENTMOON_PACKAGED_EXE && path.resolve(process.env.AGENTMOON_PACKAGED_EXE);
const launchArgs = packagedExe ? [] : ['.'];
const launchDirectory = packagedExe ? path.dirname(packagedExe) : root;

async function launchPet(env) {
  const app = await electron.launch({ executablePath: packagedExe || electronBinary, args: launchArgs, cwd: launchDirectory, env, timeout: 30000 });
  try {
    app.context().setDefaultTimeout(10000);
    if (packagedExe) {
      const actual = await app.evaluate(({ app }) => ({ packaged: app.isPackaged, exe: process.execPath, appPath: app.getAppPath() }));
      assert.ok(actual.packaged, 'The executable must load the packaged application');
      assert.equal(await realpath(actual.exe), await realpath(packagedExe));
      assert.equal(path.basename(actual.appPath), 'app.asar');
    }
    await app.evaluate(({ Menu }) => {
      Menu.prototype.popup = function () { globalThis.testPetMenu = this; };
    });
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}

// Observe the position, crop and transform chosen by the app. Replaying just the
// requested sprite into a blank canvas catches extra particles, glyphs and overlays
// without depending on the renderer’s sizing or animation implementation.
async function observeSpriteDraws(page) {
  await page.locator(readyStage).evaluate(canvas => {
    const ctx = canvas.getContext('2d');
    const drawImage = ctx.drawImage;
    ctx.drawImage = function (source, ...args) {
      if (source instanceof HTMLImageElement && new URL(source.src).pathname.includes('/characters/skins/')) {
        canvas.lastSpriteDraw = { source, args, matrix: this.getTransform(), quality: this.imageSmoothingQuality };
      }
      return drawImage.call(this, source, ...args);
    };
  });
}

async function inspectPainting(page, role, outfit, pose, capture = false) {
  await expectSprite(page, role, pose, outfit);
  const expected = posePath(role, outfit, pose);
  const result = await page.locator(readyStage).evaluate((canvas, capture) => {
    const draw = canvas.lastSpriteDraw;
    if (!draw) throw new Error('Stage did not draw a wardrobe sprite');
    const ref = document.createElement('canvas');
    ref.width = canvas.width;
    ref.height = canvas.height;
    const ctx = ref.getContext('2d');
    ctx.setTransform(draw.matrix);
    ctx.imageSmoothingQuality = draw.quality;
    ctx.drawImage(draw.source, ...draw.args);
    const actual = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const expected = ctx.getImageData(0, 0, ref.width, ref.height).data;
    let missing = 0, outside = 0, left = ref.width, right = -1, top = ref.height, bottom = -1;
    function hasNearbyAlpha(pixels, x, y) {
      for (let row = Math.max(0, y - 1); row <= Math.min(ref.height - 1, y + 1); row++) {
        for (let col = Math.max(0, x - 1); col <= Math.min(ref.width - 1, x + 1); col++) {
          if (pixels[4 * (row * ref.width + col) + 3] >= 4) return true;
        }
      }
      return false;
    }
    for (let i = 0; i < actual.length; i += 4) {
      const alpha = actual[i + 3], other = expected[i + 3];
      const x = (i / 4) % ref.width, y = Math.floor(i / 4 / ref.width);
      // GPU and software resampling can differ by one antialiased edge pixel.
      if (alpha >= 32 && other < 4 && !hasNearbyAlpha(expected, x, y)) outside++;
      if (other >= 32 && alpha < 4 && !hasNearbyAlpha(actual, x, y)) missing++;
      if (alpha < 128) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (right <= left || bottom <= top) throw new Error('Empty stage silhouette');
    // Normalize translation and uniform scale so a bob, zoom or recolor alone cannot pass.
    const size = 64, width = right - left + 1, height = bottom - top + 1;
    const scale = size / Math.max(width, height);
    ref.width = ref.height = size;
    ctx.drawImage(canvas, left, top, width, height, (size - width * scale) / 2, size - height * scale, width * scale, height * scale);
    const mask = ctx.getImageData(0, 0, size, size).data;
    const bits = new Uint8Array(size * size / 8);
    for (let i = 0; i < size * size; i++) if (mask[4 * i + 3] >= 128) bits[i >> 3] |= 1 << (i & 7);
    return { source: new URL(draw.source.src).pathname, missing, outside,
      mask: btoa(String.fromCharCode(...bits)), png: capture ? canvas.toDataURL() : null };
  }, capture);
  assert.ok(result.source.endsWith(expected), `${expected} should be painted, got ${result.source}`);
  // Allow a few rasterization rounding differences between software and GPU canvases.
  assert.ok(result.outside <= 2 && result.missing <= 2, `${expected}: ${result.outside} stray and ${result.missing} missing pixels`);
  return result;
}

function silhouetteDifference(first, second) {
  let changed = 0, union = 0;
  for (let i = 0; i < first.length; i++) {
    for (let bit = 1; bit < 256; bit <<= 1) {
      if ((first[i] | second[i]) & bit) union++;
      if ((first[i] ^ second[i]) & bit) changed++;
    }
  }
  return changed / union;
}

async function exerciseWardrobe(app, pet, env) {
  const samples = process.env.AGENTMOON_POSE_SAMPLES;
  if (samples) await mkdir(samples, { recursive: true });
  const paintings = new Set(), silhouettes = new Map();
  async function record(role, id, pose) {
    const result = await inspectPainting(pet, role, id, pose, Boolean(samples && id === '01'));
    if (result.png) await writeFile(path.join(samples, `${role}-${pose}.png`), Buffer.from(result.png.split(',')[1], 'base64'));
    const key = `${role}-${id}`;
    const previous = silhouettes.get(key) ?? new Map();
    const mask = Buffer.from(result.mask, 'base64');
    for (const [earlier, other] of previous) {
      const difference = silhouetteDifference(mask, other);
      assert.ok(difference >= 0.08, `${key}: ${pose} and ${earlier} differ on only ${(difference * 100).toFixed(2)}% of the silhouette`);
    }
    previous.set(pose, mask);
    silhouettes.set(key, previous);
  }
  await observeSpriteDraws(pet);
  let task = randomUUID();
  const event = phase => exec(process.execPath, [path.join(root, 'scripts/agentmoon.mjs'), 'event', task, phase, `Pose ${phase}`], { env });
  for (const phase of ['idle', 'working', 'waiting', 'completed', 'failed']) {
    if (phase === 'failed') {
      task = randomUUID();
      await event('working');
    }
    if (phase !== 'idle') await event(phase);
    for (const role of ['wangshu', 'xingye']) {
      await chooseNative(app, pet, `character-${role}`);
      if (phase === 'idle') await expectSprite(pet, role, phase, '01');
      for (const id of outfits) {
        await chooseNative(app, pet, `outfit-${id}`);
        await record(role, id, phase);
        if (phase === 'idle') {
          const hash = createHash('sha256').update(await expectTransparentPet(pet)).digest('hex');
          assert.ok(!paintings.has(hash), `${role} ${id} should have distinct painted pixels`);
          paintings.add(hash);
          await clickCharacter(pet);
          await record(role, id, 'pet');
        }
      }
      const remembered = role === 'wangshu' ? '06' : '08';
      await chooseNative(app, pet, `outfit-${remembered}`);
      await expectSprite(pet, role, phase, remembered);
    }
  }
  assert.equal(silhouettes.size, 20);
  for (const poses of silhouettes.values()) assert.equal(poses.size, 6);
}

async function expectMotion(page) {
  const stage = page.locator(readyStage);
  const first = await stage.evaluate(canvas => canvas.toDataURL());
  const pose = await stage.getAttribute('data-pose');
  await page.waitForFunction(({ first, pose }) => {
    const canvas = document.querySelector('#stage');
    return canvas.dataset.pose === pose && canvas.toDataURL() !== first;
  }, { first, pose }, { timeout: 4000 });
}

test('Native wardrobe paints 120 distinct poses, persists each role after restart, and follows task and animation events', { timeout: 300000 }, async () => {
  const temporary = await realpath(tmpdir());
  const data = await mkdtemp(path.join(temporary, 'agentmoon-e2e-'));
  const env = { ...process.env, AGENTMOON_DATA_DIR: data };
  // Electron-based terminals can export this for their own child processes.
  delete env.ELECTRON_RUN_AS_NODE;
  let app;
  try {
    app = await launchPet(env);
    let pet = await app.firstWindow();
    await pet.emulateMedia({ reducedMotion: 'reduce' });
    await expectSprite(pet, 'wangshu', 'idle');
    await expectTransparentPet(pet);
    await checkNativeWindow(app);
    const cornerAlpha = await app.evaluate(async ({ BrowserWindow }) => {
      const bitmap = (await BrowserWindow.getAllWindows()[0].capturePage()).toBitmap();
      return [bitmap[3], bitmap.at(-1)];
    });
    assert.deepEqual(cornerAlpha, [0, 0], 'The composited window retains transparent corners');
    assert.equal(await pet.locator('#windows-download, #pet-menu, #menu-hint').count(), 0);
    await exerciseWardrobe(app, pet, env);
    await app.close();
    app = undefined;
    await assert.rejects(stat(path.join(data, 'connection.json')), { code: 'ENOENT' });
    app = await launchPet(env);
    pet = await app.firstWindow();
    await pet.emulateMedia({ reducedMotion: 'no-preference' });
    await expectSprite(pet, 'xingye', 'idle', '08');
    await observeSpriteDraws(pet);
    await expectMotion(pet);
    await inspectPainting(pet, 'xingye', '08', 'idle');
    await chooseNative(app, pet, 'character-wangshu');
    await expectSprite(pet, 'wangshu', 'idle', '06');
    await chooseNative(app, pet, 'character-xingye');
    await expectSprite(pet, 'xingye', 'idle', '08');
    const runs = [];
    for (const choice of ['rename', 'skip']) {
      await chooseNative(app, pet, 'start-demo');
      await expectSprite(pet, 'xingye', 'waiting', '08');
      await chooseNative(app, pet, `decide-${choice}`);
      await expectSprite(pet, 'xingye', 'completed', '08');
      runs.push(await checkRun(data, await pet.evaluate(() => window.agentmoon.getState()), choice));
    }
    assert.notEqual(runs[0], runs[1]);
    const task = randomUUID();
    for (const state of ['working', 'waiting', 'working', 'failed']) {
      await exec(process.execPath, [path.join(root, 'scripts/agentmoon.mjs'), 'event', task, state, `External ${state}`], { cwd: temporary, env });
      await inspectPainting(pet, 'xingye', '08', state);
      if (state === 'waiting') {
        await exec(process.execPath, [path.join(root, 'scripts/agentmoon.mjs'), 'animate', 'pet'], { cwd: temporary, env });
        await expectSprite(pet, 'xingye', 'pet', '08');
        assert.equal(await pet.locator('#stage').getAttribute('data-phase'), 'waiting');
        await expectMotion(pet);
        await inspectPainting(pet, 'xingye', '08', 'pet');
        await expectSprite(pet, 'xingye', 'waiting', '08');
      }
      const snapshot = await pet.evaluate(() => window.agentmoon.getState());
      assert.equal(snapshot.taskId, task);
      assert.equal(snapshot.source, 'external');
    }
    await chooseNative(app, pet, 'hide-pet');
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), false);
    await exec(packagedExe || electronBinary, launchArgs, { cwd: launchDirectory, env, timeout: 15000 });
    await checkNativeWindow(app);
  } finally {
    try {
      if (app) {
        await app.close();
        await assert.rejects(stat(path.join(data, 'connection.json')), { code: 'ENOENT' });
      }
    } finally {
      assert.equal(path.dirname(await realpath(data)), temporary);
      assert.ok(path.basename(data).startsWith('agentmoon-e2e-'));
      await rm(data, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
    }
  }
});
