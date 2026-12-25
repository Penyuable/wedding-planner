const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const sourceDir = path.join(root, 'src');

let child = null;
let reloadTimer = null;

function compile() {
  const result = spawnSync(
    process.execPath,
    [require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.build.json'],
    { cwd: root, stdio: 'inherit' },
  );
  return result.status === 0;
}

function stopChild() {
  return new Promise((resolve) => {
    const current = child;
    if (!current) return resolve();
    child = null;
    current.once('exit', resolve);
    current.kill();
    setTimeout(() => {
      try { current.kill('SIGKILL'); } catch { /* sudah berhenti */ }
      resolve();
    }, 3_000).unref();
  });
}

async function start() {
  await stopChild();
  if (!compile()) {
    console.error('Kompilasi TypeScript gagal. Perbaiki error lalu simpan file untuk memuat ulang.');
    return;
  }
  const proc = spawn(process.execPath, ['--env-file=.env', path.join('dist', 'main.js')], {
    cwd: root,
    stdio: 'inherit',
  });
  child = proc;
  proc.on('exit', (code) => {
    if (child === proc) {
      child = null;
      if (code) console.error(`API berhenti dengan kode ${code}.`);
    }
  });
}

function scheduleReload() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => { void start(); }, 150);
}

async function shutdown() {
  clearTimeout(reloadTimer);
  await stopChild();
  process.exit(0);
}

process.on('SIGINT', () => { void shutdown(); });
process.on('SIGTERM', () => { void shutdown(); });

void start();
fs.watch(sourceDir, { recursive: true }, scheduleReload);
