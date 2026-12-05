import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, _electron as electron } from 'playwright';
import { preview } from 'vite';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));
const id = (page, name) => page.getByTestId(name);
const phase = (page, value) => page.locator(`[data-testid="task-phase"][data-phase="${value}"]`).waitFor({ timeout: 12000 });
let server, browser, url;

before(async () => {
  server = await preview({ root, base: '/AgentMoon/', preview: { host: '127.0.0.1', port: 0, open: false } });
  url = `http://127.0.0.1:${server.httpServer.address().port}/AgentMoon/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await server?.close(); });

test('Browser subpath: switch characters, persist choice, interact, browse and restore on a phone-sized display', async t => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(url);
  await id(page, 'character-wangshu').click();
  await id(page, 'character-xingye').click();
  await page.reload();
  await page.locator('[data-testid="character-xingye"][aria-pressed=true]').waitFor();
  await id(page, 'pet').click();
  await id(page, 'walk').click();
  await id(page, 'visibility').click();
  assert.equal(await id(page, 'pet').isDisabled(), true);
  await id(page, 'visibility').click();
  assert.equal(await id(page, 'pet').isEnabled(), true);
  await page.locator('[data-view=library]').first().click();
  await id(page, 'library-character-wangshu').click();
  await id(page, 'journal').click();
  await page.getByText('Petted Xingye', { exact: true }).last().waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.deepEqual(errors, []);
});

test('Web simulation completes both conflict decisions and surfaces a simulated failure', async t => {
  const page = await browser.newPage(); t.after(() => page.close()); await page.goto(url);
  for (const [decision, failure] of [['rename', false], ['skip', false], ['rename', true]]) {
    await id(page, 'start-demo').click(); await phase(page, 'working'); await phase(page, 'waiting');
    if (failure) await page.locator('#fail-demo').check();
    await id(page, `decide-${decision}`).click(); await phase(page, failure ? 'failed' : 'completed');
    if (!failure) assert.equal(await page.locator('.artifacts li').count(), decision === 'rename' ? 2 : 1);
  }
});

test('Electron panel and pet display real files, recover visibility, and follow an independent CLI agent', { timeout: 100000 }, async () => {
  const data = await mkdtemp(path.join(tmpdir(), 'agentmoon-e2e-'));
  const env = { ...process.env, AGENTMOON_DATA_DIR: data };
  const app = await electron.launch({ args: [root], env });
  try {
    await app.evaluate(async ({ BrowserWindow }) => Promise.all(BrowserWindow.getAllWindows().map(w => w.webContents.isLoading() ? new Promise(r => w.webContents.once('did-finish-load', r)) : undefined)));
    const panel = await waitWindow(app, false), pet = await waitWindow(app, true);
    await id(panel, 'character-xingye').click();
    await pet.waitForFunction(() => Object.values(localStorage).some(v => String(v).includes('xingye')));
    const settings = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(w => ({ top: w.isAlwaysOnTop(), sandbox: w.webContents.getLastWebPreferences().sandbox, isolated: w.webContents.getLastWebPreferences().contextIsolation })));
    assert.equal(settings.length, 2);
    // Xvfb and WSLg may expose no window manager to report the stacking order.
    if (process.platform === 'win32' || process.platform === 'darwin') assert.ok(settings.some(w => w.top));
    assert.ok(settings.every(w => w.sandbox && w.isolated));
    await id(panel, 'visibility').click(); await checkPetVisibility(app, false);
    await id(panel, 'visibility').click(); await checkPetVisibility(app, true);
    for (const decision of ['rename','skip']) {
      await id(panel, 'start-demo').click(); await phase(panel, 'waiting');
      await pet.locator('#pet-status[data-phase=waiting]').waitFor();
      await id(panel, `decide-${decision}`).click(); await phase(panel, 'completed');
      const snapshot = await panel.evaluate(() => window.agentmoon.getState());
      assert.ok(snapshot.artifacts.length > 0);
      for (const output of snapshot.artifacts) {
        assert.ok(path.resolve(output).startsWith(data + path.sep));
        const image = await readFile(output); assert.equal(image.subarray(1,4).toString(),'PNG');
      }
    }
    const task = randomUUID();
    for (const state of ['working','waiting','failed']) {
      await exec(process.execPath, [path.join(root,'scripts/agentmoon.mjs'),'event',task,state,`External agent: ${state}`], { env });
      await phase(panel,state); await pet.locator(`#pet-status[data-phase=${state}]`).waitFor();
    }
    assert.equal(await panel.getByTestId('decide-rename').count(), 0);
  } finally {
    await app.close();
    try { await assert.rejects(stat(path.join(data,'connection.json')), {code:'ENOENT'}); }
    finally { if (path.dirname(data) === tmpdir() && path.basename(data).startsWith('agentmoon-e2e-')) await rm(data,{recursive:true,force:true,maxRetries:4,retryDelay:200}); }
  }
});

async function waitWindow(app, compact) {
  const matches = page => page.url().startsWith('agentmoon://') && page.url().includes('desktop=1') === compact;
  await app.evaluate(({ BrowserWindow }) => Promise.all(BrowserWindow.getAllWindows().map(w => w.webContents.isLoading() ? new Promise(r => w.webContents.once('did-finish-load',r)) : undefined)));
  for (let attempt=0; attempt<100; attempt++) {
    const page = app.windows().find(matches);
    if (page) { await id(page,'stage').waitFor(); return page; }
    await new Promise(r => setTimeout(r,100));
  }
  throw new Error(`Missing ${compact ? 'pet' : 'panel'} window`);
}
async function checkPetVisibility(app, expected) {
  for (let attempt=0; attempt<40; attempt++) {
    const result = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().includes('desktop=1'))?.isVisible());
    if (result === expected) return;
    await new Promise(r => setTimeout(r,50));
  }
  throw new Error(`Pet visibility did not become ${expected}`);
}
