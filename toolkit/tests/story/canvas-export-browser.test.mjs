// Which browser the canvas scripts start, told by a stand-in for playwright-cli, so that no browser opens here. The installed Chrome or
// Edge must never be started: on Windows each new profile can cause a failed sign-in of the user.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openSession, playwrightBrowser } from '../../skills/jois-story-plan/canvas-export/browser.mjs';

// The stand-in notes each call with the configuration it finds in its folder, and answers an `eval` or `run-code` with JSON.
const STAND_IN = `#!/usr/bin/env node
const fs = require('node:fs');
const config = fs.existsSync('.playwright/cli.config.json') ? JSON.parse(fs.readFileSync('.playwright/cli.config.json', 'utf8')) : null;
fs.appendFileSync(process.env.STAND_IN_LOG, JSON.stringify({ args: process.argv.slice(2), config }) + '\\n');
console.log('{"ok":true}');
`;

function standIn(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stand-in-'));
  const script = path.join(dir, 'node_modules', '@playwright', 'cli', 'playwright-cli.js');
  fs.mkdirSync(path.dirname(script), { recursive: true });
  fs.writeFileSync(script, STAND_IN, { mode: 0o755 });
  if (process.platform === 'win32') fs.writeFileSync(path.join(dir, 'playwright-cli.cmd'), '');
  else fs.symlinkSync(script, path.join(dir, 'playwright-cli'));
  const before = { PATH: process.env.PATH, STAND_IN_LOG: process.env.STAND_IN_LOG };
  process.env.PATH = dir;
  process.env.STAND_IN_LOG = path.join(dir, 'log.txt');
  t.after(() => {
    process.env.PATH = before.PATH;
    if (before.STAND_IN_LOG === undefined) delete process.env.STAND_IN_LOG;
    else process.env.STAND_IN_LOG = before.STAND_IN_LOG;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return () => fs.readFileSync(path.join(dir, 'log.txt'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
}

const HEADLESS_SHELL = { browser: { browserName: 'chromium', isolated: true, launchOptions: { channel: 'chromium-headless-shell' } } };

test('the check of a canvas opens the small headless browser and not the installed one', async (t) => {
  const calls = standIn(t);
  assert.deepEqual(await playwrightBrowser('http://127.0.0.1:1/'), { ok: true });
  assert.deepEqual(calls().map((call) => call.args[1]), ['open', 'eval', 'close']);
  for (const call of calls()) assert.deepEqual(call.config, HEADLESS_SHELL);
});

test('a session for many calls opens it too', async (t) => {
  const calls = standIn(t);
  const session = await openSession();
  assert.deepEqual(await session.runCode('mock.js'), { ok: true });
  await session.close();
  assert.deepEqual(calls().map((call) => call.args[1]), ['open', 'run-code', 'close']);
  // A session that a killed run leaves behind closes itself.
  assert.deepEqual(calls()[0].args.slice(2), ['--idle-timeout=600000']);
  for (const call of calls()) assert.deepEqual(call.config, HEADLESS_SHELL);
  assert.equal(fs.existsSync(session.cwd), false);
});
