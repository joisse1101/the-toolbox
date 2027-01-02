// The browser call of the check: opens the check page with playwright-cli, in a session of its own, reads the findings and closes the
// session. No shell is used, and the only values passed to the tool are the server's address, the session name and a fixed script.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout } from 'node:timers/promises';

export const TOOL = 'playwright-cli';
const READ_RESULT = '() => window.canvasCheckDone';
// `open` and `close` have limits of their own and are not stopped by the caller.
const OPEN_MS = 60000;
const CLOSE_MS = 30000;
// How long the work folder may stay in use after that.
const REMOVE_MS = 30000;

// The browser of every session: Playwright's own small headless one. Without this the tool starts the installed Chrome, and on Windows
// each new Chrome or Edge profile can cause a failed sign-in of the user, enough of which lock the account. So there is no fallback.
const BROWSER = { browser: { browserName: 'chromium', isolated: true, launchOptions: { channel: 'chromium-headless-shell' } } };

const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile() === true;

// How to start the tool: { command, args }, or null when it is not on the PATH. On Windows npm installs it as a .cmd file, which only a
// shell can start, so the script that file runs is started with Node instead.
export function findTool(env = process.env, platform = process.platform) {
  for (const dir of (env.PATH ?? env.Path ?? '').split(path.delimiter).filter(Boolean)) {
    if (platform === 'win32') {
      if (isFile(path.join(dir, `${TOOL}.exe`))) return { command: path.join(dir, `${TOOL}.exe`), args: [] };
      if (!isFile(path.join(dir, `${TOOL}.cmd`))) continue;
      // Beside the shim for a global install, above it for one inside a project's node_modules/.bin.
      const script = [path.join(dir, 'node_modules'), path.join(dir, '..')].map((from) => path.join(from, '@playwright', 'cli', `${TOOL}.js`)).find(isFile);
      if (script) return { command: process.execPath, args: [script] };
    } else if (isFile(path.join(dir, TOOL))) {
      const real = fs.realpathSync(path.join(dir, TOOL));
      return real.endsWith('.js') ? { command: process.execPath, args: [real] } : { command: real, args: [] };
    }
  }
  return null;
}

// -> the standard output of one call of the tool. It never runs synchronously: the server it loads from lives in this process.
function call(tool, args, { cwd, signal }) {
  return new Promise((resolve, reject) => {
    const child = spawn(tool.command, [...tool.args, ...args], {
      cwd,
      signal,
      windowsHide: true,
      // The tool's own question to the npm registry about a newer version is not wanted here.
      env: { ...process.env, NO_UPDATE_NOTIFIER: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let errors = '';
    child.stdout.on('data', (chunk) => (out += chunk));
    child.stderr.on('data', (chunk) => (errors += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0 && !out.startsWith('### Error')) return resolve(out);
      const said = `${errors}\n${out}`.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('###'));
      reject(new Error(`${TOOL} ${args[1]} failed: ${said.slice(0, 2).join(' ') || `exit code ${code}`}`));
    });
  });
}

// A new folder for one session: the tool writes its snapshot files there, finds its sessions by it and reads its configuration from it.
function sessionFolder(prefix) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  fs.mkdirSync(path.join(cwd, '.playwright'));
  fs.writeFileSync(path.join(cwd, '.playwright', 'cli.config.json'), JSON.stringify(BROWSER));
  return cwd;
}

// The folder stays in use for a moment after the session has closed, which Windows refuses with more than one error code. On a busy
// computer that moment can last longer than 5 seconds.
async function remove(folder) {
  const deadline = Date.now() + REMOVE_MS;
  while (Date.now() < deadline) {
    try {
      fs.rmSync(folder, { recursive: true, force: true });
      return;
    } catch {
      await setTimeout(200);
    }
  }
  // A leftover folder in the temp folder must not turn a finished check into a failed one.
}

// -> the value of window.canvasCheckDone on the page at `url`. `signal` stops a call that takes too long; the session is closed first.
export async function playwrightBrowser(url, { signal } = {}) {
  const tool = findTool();
  if (!tool) throw new Error(`${TOOL} was not found; install it with: npm install -g @playwright/cli`);
  const session = `-s=cc-${randomBytes(4).toString('hex')}`;
  const cwd = sessionFolder('canvas-check-');
  try {
    // Stopping `open` midway would leave the browser it has started, with no session to close yet. So it is let finish.
    signal?.throwIfAborted();
    await call(tool, [session, 'open', url], { cwd, signal: AbortSignal.timeout(OPEN_MS) });
    signal?.throwIfAborted();
    return JSON.parse(await call(tool, [session, 'eval', READ_RESULT, '--raw'], { cwd, signal }));
  } finally {
    // Also after a failure or a timeout; only the session of this run is closed.
    await call(tool, [session, 'close'], { cwd, signal: AbortSignal.timeout(CLOSE_MS) }).catch(() => {});
    await remove(cwd);
  }
}

// A run that is ended by force leaves its session, which then closes itself after this long without a call. The longest a run leaves
// its session unused is the FigCraft work of one batch of screens, a few minutes.
const IDLE_MS = 600_000;

// A session for a caller with work of its own, such as the FigCraft converter, kept open for many calls because starting the browser
// takes seconds. -> { cwd, runCode(file, signal), close() }: the folder the tool works in, a call of a Playwright script that answers
// with what the script returns, and the end of the session, which removes the folder.
export async function openSession() {
  const tool = findTool();
  if (!tool) throw new Error(`${TOOL} was not found; install it with: npm install -g @playwright/cli`);
  const session = `-s=cs-${randomBytes(4).toString('hex')}`;
  const cwd = sessionFolder('canvas-session-');
  const runCode = async (file, signal) => JSON.parse(await call(tool, [session, 'run-code', '--filename', file, '--raw'], { cwd, signal }));
  const close = async () => {
    await call(tool, [session, 'close'], { cwd, signal: AbortSignal.timeout(CLOSE_MS) }).catch(() => {});
    await remove(cwd);
  };
  try {
    await call(tool, [session, 'open', `--idle-timeout=${IDLE_MS}`], { cwd, signal: AbortSignal.timeout(OPEN_MS) });
  } catch (err) {
    await close();
    throw err;
  }
  return { cwd, runCode, close };
}
