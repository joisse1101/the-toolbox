// One command to run the app:  npm start [-- --dev] [-- --build] [-- --no-open]
//   (default)  builds viewer/frontend/dist when it is missing or older than the sources, then runs the server and opens the browser once it listens
//   --dev      runs the server, then the Vite dev server (hot reload) with its API requests sent to that server, and opens the Vite page
//   --build    forces a rebuild first
//   --no-open  does not open the browser
// The server chooses its port (PORT, else the first free one from 3000) and reports it here; the data folder comes from viewer/viewer.config.yaml (see wiki/contributing/viewer/architecture/Data-Folder.md). Ctrl+C stops everything.

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import type { ChildProcess, SpawnOptions } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isPortHeld } from '#backend/listen.ts';
import type { ListenResult } from '#backend/listen.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const dev = args.has('--dev');
const open = !args.has('--no-open');
const VITE_PORT = 5173;
const VITE_PORT_COUNT = 20;
const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const viteConfig = path.join(ROOT, 'frontend', 'vite.config.ts');

if (!fs.existsSync(viteBin)) {
  console.error('Dependencies are not installed. Run `npm install` first.');
  process.exit(1);
}

function newestMtime(dir: string): number {
  let newest = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'dist') continue; // the build output is not a source
    const full = path.join(dir, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? newestMtime(full) : fs.statSync(full).mtimeMs);
  }
  return newest;
}

function needsBuild() {
  const built = path.join(ROOT, 'frontend', 'dist', 'index.html');
  if (!fs.existsSync(built)) return true;
  const builtAt = fs.statSync(built).mtimeMs;
  return ['frontend', 'shared'].some((d) => newestMtime(path.join(ROOT, d)) > builtAt);
}

if (!dev && (args.has('--build') || needsBuild())) {
  console.log('Building the app...');
  const build = spawnSync(process.execPath, [viteBin, 'build', '--config', viteConfig], { cwd: ROOT, stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const children: ChildProcess[] = [];
const run = (label: string, script: string, scriptArgs: string[], options: SpawnOptions = {}) => {
  const child = spawn(process.execPath, [script, ...scriptArgs], { cwd: ROOT, stdio: 'inherit', ...options });
  child.on('exit', (code) => {
    console.log(`${label} stopped${code ? ` (exit ${code})` : ''}.`);
    stop(code ?? 0);
  });
  children.push(child);
  return child;
};

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) c.kill();
  process.exit(code);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

// Vite binds one address of `localhost`, so by itself it shares a port that another program holds on a different one.
async function findVitePort(): Promise<number> {
  let port = VITE_PORT;
  while (port < VITE_PORT + VITE_PORT_COUNT - 1 && await isPortHeld(port)) port++;
  return port;
}

// 'ipc' opens the message channel on which the server sends the port it listens on.
const server = run('The server', path.join(ROOT, 'backend', 'server.ts'), [], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });

// Vite and the browser both need that port. A server that does not start sends nothing, so neither happens.
server.once('message', (message) => {
  const { port } = message as Pick<ListenResult, 'port'>;
  if (dev) {
    findVitePort().then((vitePort) => {
      if (stopping) return;
      // PORT points Vite's /api proxy at this server. Vite still moves on if the port is taken by now, so only it knows which page to open.
      const viteArgs = ['--config', viteConfig, '--port', String(vitePort), ...(open ? ['--open'] : [])];
      run('The Vite dev server', viteBin, viteArgs, { env: { ...process.env, PORT: String(port) } });
    }).catch((err: unknown) => {
      console.error(`Cannot start the Vite dev server: ${String(err)}`);
      stop(1);
    });
  } else if (open) {
    spawn('cmd', ['/c', 'start', '', `http://localhost:${port}/`], { stdio: 'ignore', detached: true }).unref();
  }
});
