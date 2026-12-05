import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const root = fileURLToPath(new URL('../', import.meta.url));
const stage = await mkdtemp(path.join(tmpdir(), 'agentmoon-package-'));
const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const platform = process.argv[2] || process.platform;
const arch = process.argv[3] || process.arch;
const output = path.join(root, 'release');
try {
  for (const name of ['dist', 'electron', 'LICENSE']) {
    await cp(path.join(root, name), path.join(stage, name), { recursive: true });
  }
  await writeFile(path.join(stage, 'package.json'), JSON.stringify({
    name: metadata.name, productName: 'AgentMoon', version: metadata.version,
    description: metadata.description, author: metadata.author, main: metadata.main,
    license: metadata.license, type: metadata.type,
  }, null, 2));
  await mkdir(output, { recursive: true });
  const folders = await packager({
    dir: stage, out: output, name: 'AgentMoon', platform, arch,
    electronVersion: metadata.devDependencies.electron,
    download: { cacheRoot: process.env.electron_config_cache },
    asar: true, prune: false, overwrite: true,
    windowsSign: undefined, win32metadata: { CompanyName: 'AgentMoon contributors' },
  });
  for (const folder of folders) {
    await cp(path.join(root, 'integrations', 'pi-agentmoon'), path.join(folder, 'integrations', 'pi-agentmoon'), { recursive: true });
  }
  console.log(folders.join('\n'));
} finally {
  // Only remove the private directory just created by mkdtemp.
  if (path.dirname(stage) === tmpdir() && path.basename(stage).startsWith('agentmoon-package-')) {
    await rm(stage, { recursive: true, force: true });
  }
}
