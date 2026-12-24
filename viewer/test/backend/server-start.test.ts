import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const freePort = () => new Promise<number>((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address() as net.AddressInfo; s.close(() => resolve(port)); });
});

const server = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'backend', 'server.ts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'server-start-test-'));

async function run(configText: string, portValue?: string) {
  const port = portValue ?? String(await freePort());
  const config = path.join(tmp, `config-${Math.random().toString(36).slice(2)}.yaml`);
  fs.writeFileSync(config, configText);
  return spawnSync(process.execPath, [server], {
    env: { ...process.env, VIEWER_CONFIG: config, PORT: port },
    encoding: 'utf8',
    timeout: 20000,
  });
}

test('an invalid config stops the server at startup with a message that names the key', async () => {
  const bad = await run('projectName: X\ndataFolder: nowhere\n');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /dataFolder/);
  assert.doesNotMatch(bad.stdout, /running at/);
});

test('a config with a wrong type names that key too', async () => {
  const bad = await run('dataDir: 5\n');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /dataDir/);
});

// A good config on a temp data folder, and a temp built app, so a page can be asked for.
const data = path.join(tmp, 'data');
const dist = path.join(tmp, 'dist');
const goodConfig = path.join(tmp, 'good.yaml');
fs.mkdirSync(data);
fs.mkdirSync(dist);
fs.writeFileSync(path.join(dist, 'index.html'), '<title>stand-in app</title>');
fs.writeFileSync(goodConfig, `projectName: Gamma\ndataDir: ${JSON.stringify(data)}\n`);

// Starts the server and resolves once it has printed its startup lines. The caller kills the child.
async function start(portValue: string, channel = false) {
  const child = spawn(process.execPath, [server], {
    env: { ...process.env, VIEWER_CONFIG: goodConfig, VIEWER_DIST_DIR: dist, PORT: portValue },
    stdio: channel ? ['ignore', 'pipe', 'pipe', 'ipc'] : ['ignore', 'pipe', 'pipe'],
  });
  const message = new Promise<unknown>((resolve) => { child.once('message', resolve); });
  let out = '';
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no startup output: ${out}`)), 15000);
      child.stdout!.on('data', (c) => {
        out += c;
        if (out.includes('Data folder:')) { clearTimeout(timer); resolve(); }
      });
      child.on('exit', () => { clearTimeout(timer); reject(new Error(`server exited: ${out}`)); });
    });
  } catch (err) {
    await stop(child);
    throw err;
  }
  return { child, out, message };
}

async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((resolve) => { child.once('exit', resolve); });
  child.kill();
  await exited;
}

const printedPort = (out: string) => Number(/running at http:\/\/localhost:(\d+)\//.exec(out)?.[1]);

// Holds a port until the returned function is called. Null when another program holds it already.
function hold(port: number): Promise<{ port: number; release: () => Promise<void> } | null> {
  return new Promise((resolve, reject) => {
    const s = net.createServer((socket) => socket.destroy());
    s.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' || err.code === 'EACCES') resolve(null);
      else reject(err);
    });
    s.listen(port, '127.0.0.1', () => resolve({
      port: (s.address() as net.AddressInfo).port,
      release: () => new Promise<void>((done) => { s.close(() => done()); }),
    }));
  });
}

test('a valid config prints the project name and the data folder', async () => {
  const port = await freePort();
  const { child, out } = await start(String(port));
  await stop(child);
  assert.match(out, /Project: Gamma/);
  assert.ok(out.includes(`Data folder: ${data}`), out);
  assert.equal(printedPort(out), port);
  assert.doesNotMatch(out, /is in use/);
});

test('without PORT and with port 3000 taken, another port is used, named and answering', async () => {
  const held = await hold(3000);
  try {
    const { child, out } = await start('');
    try {
      const port = printedPort(out);
      assert.notEqual(port, 3000);
      assert.match(out, /Port 3000 is in use/);
      const page = await fetch(`http://localhost:${port}/`);
      assert.match(await page.text(), /stand-in app/);
    } finally {
      await stop(child);
    }
  } finally {
    await held?.release();
  }
});

test('a taken PORT stops the server with the port and the way out', async () => {
  const held = (await hold(0))!;
  try {
    const bad = await run('projectName: X\n', String(held.port));
    assert.equal(bad.status, 1);
    assert.ok(bad.stderr.includes(`Cannot start: Port ${held.port} is in use. Leave PORT unset to pick a free port.`), bad.stderr);
    assert.doesNotMatch(bad.stdout, /running at/);
  } finally {
    await held.release();
  }
});

test('a PORT that is no port stops the server with the value named', async () => {
  const bad = await run('projectName: X\n', 'abc');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Cannot start: PORT must be .*"abc"/);
  assert.doesNotMatch(bad.stdout, /running at/);
});

test('a server started with a message channel sends the port it printed', async () => {
  const { child, out, message } = await start(String(await freePort()), true);
  try {
    assert.deepEqual(await message, { port: printedPort(out) });
  } finally {
    await stop(child);
  }
});
