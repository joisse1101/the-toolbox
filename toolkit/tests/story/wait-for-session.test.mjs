import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanLog, decideOutcome, findSession, parseArgs, readLog, waitForSession } from '../../skills/jois-story-plan/wait-for-session.mjs';

// The wait for a slice session, against a stub claude program that answers from a plan file in a temp folder.
const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'jois-story-plan', 'wait-for-session.mjs');
const TEMP = fs.mkdtempSync(path.join(os.tmpdir(), 'wait-for-session-'));
process.on('exit', () => fs.rmSync(TEMP, { recursive: true, force: true }));

// The nth `agents` call prints the nth entry of plan.lists, then the last one again. 'fail' exits 1 and 'junk' is no JSON.
const STUB = path.join(TEMP, 'claude-stub.mjs');
fs.writeFileSync(STUB, `
import fs from 'node:fs';
const dir = process.env.STUB_DIR;
const plan = JSON.parse(fs.readFileSync(dir + '/plan.json', 'utf8'));
const args = process.argv.slice(2);
fs.appendFileSync(dir + '/calls.txt', args.join(' ') + '\\n');
if (args[0] === 'logs') {
  if (plan.log === null) process.exit(1);
  process.stdout.write(plan.log);
} else {
  const n = fs.readFileSync(dir + '/calls.txt', 'utf8').split('\\n').filter((l) => l.startsWith('agents')).length;
  const entry = plan.lists[Math.min(n, plan.lists.length) - 1];
  if (entry === 'fail') process.exit(1);
  process.stdout.write(entry === 'junk' ? 'no json' : JSON.stringify(entry));
}
`);

const session = (state, more = {}) => ({ id: 'mock1234', name: 'mock-slice', sessionId: 'mock1234-0000', cwd: 'mock', state, ...more });
const busy = [session('working', { status: 'busy' })];
const asking = [session('blocked', { status: 'waiting', waitingFor: 'input needed' })];
const idle = [session('blocked', { status: 'idle' })];

let plans = 0;
function stub(lists, log = 'mock log\n') {
  const dir = path.join(TEMP, `plan-${(plans += 1)}`);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({ lists, log }));
  return dir;
}

const calls = (dir) => fs.readFileSync(path.join(dir, 'calls.txt'), 'utf8').trim().split('\n');
const polls = (dir) => calls(dir).filter((line) => line.startsWith('agents')).length;

// Async, so that the tests of the suite below can run at the same time.
const spawnScript = (args, options) => new Promise((resolve) => {
  execFile(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', timeout: 30000, ...options }, (err, stdout, stderr) => {
    resolve({ status: err ? err.code : 0, stdout, stderr, json: stdout ? JSON.parse(stdout) : null });
  });
});

const run = (dir, args = ['mock1234']) => spawnScript([...args, '--poll', '0.01'], { env: { ...process.env, STUB_DIR: dir, SLICE_QUEUE_CLAUDE: STUB } });

describe('the command', { concurrency: true }, () => {
  test('it waits while the session works and ends on a question', async () => {
    const dir = stub([busy, [session('working', { status: 'idle' })], asking], '● Blocked at archive: keep the page?\n');

    const { status, json, stderr } = await run(dir);

    assert.equal(status, 0, stderr);
    assert.deepEqual(json, {
      id: 'mock1234', name: 'mock-slice', outcome: 'waiting', state: 'blocked', waitingFor: 'input needed',
      lastLine: 'Blocked at archive: keep the page?', tail: ['● Blocked at archive: keep the page?'],
    });
    assert.equal(polls(dir), 4, 'two polls that are not working');
    assert.deepEqual([...new Set(calls(dir))], ['agents --json --all', 'logs mock1234'], 'it only reads');
  });

  test('a session that ended its turn is ended, found by name or full session id', async () => {
    for (const wanted of ['mock-slice', 'mock1234-0000']) {
      const dir = stub([idle], 'Ready: habits/streaks\n');

      const { json } = await run(dir, [wanted]);

      assert.equal(json.outcome, 'ended');
      assert.equal(json.id, 'mock1234');
      assert.equal(json.waitingFor, null);
      assert.equal(json.lastLine, 'Ready: habits/streaks');
    }
  });

  test('a momentary value that is not working does not end the wait', async () => {
    const dir = stub([busy, idle, busy, [session('stopped')]]);

    const { json } = await run(dir);

    assert.equal(json.outcome, 'stopped');
    assert.equal(json.state, 'stopped');
    assert.equal(polls(dir), 5);
  });

  test('a state that is not known ends the wait and is printed', async () => {
    const { json } = await run(stub([[session('mock-state')]]));

    assert.equal(json.outcome, 'ended');
    assert.equal(json.state, 'mock-state');
  });

  test('a session is unknown only after several polls without it', async () => {
    const dir = stub([[]]);

    const { status, json } = await run(dir);

    assert.equal(status, 0);
    assert.deepEqual(json, { id: 'mock1234', name: null, outcome: 'unknown', state: null, waitingFor: null, lastLine: null, tail: [] });
    assert.equal(polls(dir), 5);
  });

  test('a session that is listed late is waited for', async () => {
    const { json } = await run(stub([[], [], busy, idle]));

    assert.equal(json.outcome, 'ended');
  });

  test('a failing or unreadable claude call is retried and is no end', async () => {
    const dir = stub(['fail', busy, 'junk', 'fail', idle]);

    const { status, json } = await run(dir);

    assert.equal(status, 0);
    assert.equal(json.outcome, 'ended');
    assert.equal(polls(dir), 6);
  });

  test('a claude that keeps failing is an error', async () => {
    const dir = stub(['fail']);

    const { status, stdout, stderr } = await run(dir);

    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.match(stderr, /claude agents failed 10 times in a row/);
  });

  test('a log that cannot be read does not lose the outcome', async () => {
    const { status, json, stderr } = await run(stub([asking], null));

    assert.equal(status, 0);
    assert.equal(json.outcome, 'waiting');
    assert.equal(json.lastLine, null);
    assert.match(stderr, /log of mock1234 could not be read/);
  });

  test('the timeout has its own exit code', async () => {
    const { status, json } = await run(stub([busy]), ['mock1234', '--timeout', '0.3']);

    assert.equal(status, 3);
    assert.equal(json.outcome, 'timeout');
    assert.equal(json.state, 'working');
  });

  test('an id that could reach a shell is refused before claude runs', async () => {
    const dir = stub([idle]);

    for (const bad of ['a&b', 'a b', '--all', '"x', '%PATH%']) assert.equal((await run(dir, [bad])).status, 2, bad);
    assert.equal(fs.existsSync(path.join(dir, 'calls.txt')), false);
    await assert.rejects(waitForSession('a|b', { program: STUB }), /no session id or name/);
  });

  // A .cmd shim as npm installs it, with a PATH that holds no real claude.
  test('on Windows a claude.cmd shim is run, by name or by path', { skip: process.platform !== 'win32' }, async () => {
    const bin = path.join(TEMP, 'bin');
    fs.mkdirSync(bin);
    const shim = path.join(bin, 'claude.cmd');
    fs.writeFileSync(shim, `@"${process.execPath}" "${STUB}" %*\r\n`);
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH'));
    env.PATH = `${bin};${path.join(process.env.SystemRoot, 'System32')}`;

    for (const program of ['claude', shim]) {
      const dir = stub([idle]);
      const found = await spawnScript(['mock1234', '--poll', '0.01'], { cwd: bin, env: { ...env, STUB_DIR: dir, SLICE_QUEUE_CLAUDE: program } });
      assert.equal(found.status, 0, found.stderr);
      assert.equal(JSON.parse(found.stdout).outcome, 'ended');
    }
  });
});

test('one reading of a session decides the outcome', () => {
  assert.equal(decideOutcome(null), 'unknown');
  assert.equal(decideOutcome(busy[0]), 'working');
  assert.equal(decideOutcome(asking[0]), 'waiting');
  assert.equal(decideOutcome(idle[0]), 'ended');
  assert.equal(decideOutcome(session('blocked')), 'ended', 'stuck on an approval at the start');
  assert.equal(decideOutcome(session('stopped')), 'stopped');
});

test('of several sessions with one name the working one is taken', () => {
  const list = [session('stopped', { id: 'old' }), session('working', { id: 'new' }), session('stopped', { id: 'older' })];

  assert.equal(findSession(list, 'mock-slice').id, 'new');
  assert.equal(findSession(list, 'old').id, 'old');
  assert.equal(findSession(list, 'mock-none'), null);
});

test('control codes are removed and a cursor move keeps words apart', () => {
  assert.equal(cleanLog('\x1b]0;mock title\x07\x1b[?25l\x1b[38;5;1mone\x1b[0m\x1b[1Ctwo\x1b[3;1Hthree\r\n\x1b(Bfour'), 'one two\nthree\nfour');
});

test('the last Ready or Blocked line is found, with its wrapped rest, and the tail holds each line once', () => {
  const raw = [
    '● Blocked at checks: an older stop', '',
    '\x1b[1m●\x1b[0m Blocked at apply: which mock store should', '  keep the list, a file or a table?', '',
    '> print `Ready: mock/quoted` when done', '● Blocked at apply: which mock store should', '  keep the list, a file or a table?', '─────', '',
  ].join('\r\n');

  const { lastLine, tail } = readLog(raw);

  assert.equal(lastLine, 'Blocked at apply: which mock store should keep the list, a file or a table?');
  assert.deepEqual(tail.slice(-3), ['● Blocked at apply: which mock store should', '  keep the list, a file or a table?', '─────']);
  assert.equal(tail.filter((line) => line.includes('keep the list')).length, 1);
  assert.equal(readLog('nothing of note\n').lastLine, null);
  assert.equal(readLog(Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n')).tail.length, 20);
});

test('rows that are padded to the screen width, with no line break, are still lines', () => {
  const row = (text) => text.padEnd(200);
  const raw = `${row('  Next: review the branch.')}${row('')}${row('  Ready: habits/mock')}${row('')}✻ Churned for 17m`;
  const blocked = `${row('● Blocked at apply: which mock store should')}${row('  keep the list?')}${row('')}✻ Churned for 2m`;

  assert.equal(readLog(raw).lastLine, 'Ready: habits/mock');
  assert.equal(readLog(blocked).lastLine, 'Blocked at apply: which mock store should keep the list?');
});

test('the arguments', () => {
  assert.deepEqual(parseArgs(['mock1234']), { id: 'mock1234', poll: 15, timeout: 21600 });
  assert.deepEqual(parseArgs(['--poll', '2', 'mock1234', '--timeout', '60']), { id: 'mock1234', poll: 2, timeout: 60 });
  assert.equal(parseArgs([]), null);
  assert.equal(parseArgs(['a', 'b']), null);
  assert.equal(parseArgs(['a', '--poll', '0']), null);
  assert.equal(parseArgs(['a', '--mock']), null);
});
