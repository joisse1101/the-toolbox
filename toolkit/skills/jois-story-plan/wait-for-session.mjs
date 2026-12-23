#!/usr/bin/env node
// Waits for /jois-code:run-slices until a background Claude session no longer works, then says how it ended. It only reads:
// `claude agents --json --all` and `claude logs <id>`. It never stops, answers or changes a session.
// Usage:
//   node <skill folder>/wait-for-session.mjs <id> [--poll <seconds>] [--timeout <seconds>]
// <id> is the short id, the full session id or the name. --poll is 15 and --timeout is 6 hours unless given.
// It prints one JSON object: { id, name, outcome, state, waitingFor, lastLine, tail }. outcome is `waiting` (the session waits
// for a person), `ended`, `stopped`, `unknown` (no such session) or `timeout`. lastLine is the last `Ready: ...` or
// `Blocked at ...: ...` of the log, else null, and tail holds the log's last lines. The log is a screen, so both only give the
// reason: whether a slice is ready is read from its branch.
// It exits 0 on an outcome, 3 on timeout, 1 when claude keeps failing and 2 on a wrong call.
// SLICE_QUEUE_CLAUDE names another program than claude (a .js or .mjs file runs with node).

import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

export const TIMEOUT_EXIT = 3;
const POLL_SECONDS = 15;
const TIMEOUT_SECONDS = 6 * 60 * 60;
const QUIET_POLLS = 2; // not working on this many polls in a row ends the wait, so a momentary value does not
const UNKNOWN_POLLS = 5; // a session just started may not be listed yet
const MAX_FAILURES = 10; // failing `claude agents` calls in a row
const LOG_TRIES = 3;
const TAIL_LINES = 20;
const ROW_PADDING = / {20,}/g; // a real log pads a row to the screen width and starts the next one with no line break
const MORE_LINES = 6; // wrapped lines that are joined to a Ready: or Blocked line

// No space or shell character, and no leading dash, so that an id is never a flag or a command.
const ID = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;
export const isValidId = (id) => typeof id === 'string' && ID.test(id);

// Runs claude with arguments that are fixed words or a checked id, so cmd.exe can take them.
function runClaude(args, { program = process.env.SLICE_QUEUE_CLAUDE || 'claude' } = {}) {
  const run = (file, fileArgs) => execFileSync(file, fileArgs, { encoding: 'utf8', timeout: 30000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  const viaCmd = () => run('cmd.exe', ['/d', '/c', program, ...args]);
  if (/\.[cm]?js$/i.test(program)) return run(process.execPath, [program, ...args]);
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(program)) return viaCmd();
  try {
    return run(program, args);
  } catch (err) {
    // An npm install of claude is a .cmd file, which only cmd.exe starts.
    if (err.code !== 'ENOENT' || process.platform !== 'win32' || program !== 'claude') throw err;
    return viaCmd();
  }
}

function listSessions(options) {
  const list = JSON.parse(runClaude(['agents', '--json', '--all'], options));
  if (!Array.isArray(list)) throw new Error('claude agents --json did not print a list');
  return list;
}

// The session that `wanted` names. An id wins over a name; of several with one name, a working one, else the last listed.
export function findSession(list, wanted) {
  const byId = list.find((s) => s?.id === wanted || s?.sessionId === wanted);
  if (byId) return byId;
  const named = list.filter((s) => s?.name === wanted);
  return named.find((s) => s.state === 'working') ?? named.at(-1) ?? null;
}

// One reading of a session -> 'working', 'unknown', 'stopped', 'waiting' or 'ended'. Every state that is not named ends.
export function decideOutcome(session) {
  if (!session) return 'unknown';
  if (session.state === 'working') return 'working';
  if (session.state === 'stopped') return 'stopped';
  return session.waitingFor ? 'waiting' : 'ended';
}

// A terminal screen as text. The codes that move the cursor become spaces or line breaks, so that words stay apart.
export function cleanLog(raw) {
  return raw
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?/g, '') // window titles and links
    .replace(/\x1b\[(\d*)C/g, (_, n) => ' '.repeat(Math.min(Number(n || 1), 200)))
    .replace(/\x1b\[[\d;]*G/g, ' ')
    .replace(/\x1b\[[\d;]*[HfEFBd]/g, '\n')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b[ -/]*[0-~]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/ +\n/g, '\n')
    .replace(ROW_PADDING, '\n  ');
}

const BULLET = /^[\s│┃|]*(?:[●⏺•*]\s*)?/u;
const END_LINE = /^(?:Ready: |Blocked at [^:]+: )/;
// A new message, a prompt, a tool result, a spinner or a frame: not the rest of a wrapped line.
const NEW_BLOCK = /^[●⏺•⎿>❯✻✶✳✢·⏵─-╿]/u;

// -> { lastLine, tail } of a raw log.
export function readLog(raw) {
  const lines = cleanLog(raw).split('\n').map((line) => line.trimEnd());

  let lastLine = null;
  lines.forEach((line, at) => {
    const start = line.replace(BULLET, '');
    if (!END_LINE.test(start)) return;
    const parts = [start];
    // A Ready: line is short; a reason or question wraps onto indented lines.
    if (start.startsWith('Blocked')) {
      for (const next of lines.slice(at + 1, at + 1 + MORE_LINES)) {
        if (!/^\s+\S/.test(next) || NEW_BLOCK.test(next.trim())) break;
        parts.push(next.trim());
      }
    }
    lastLine = parts.join(' ').replace(/\s+/g, ' ');
  });

  // Of a repeated line the last one stays, where it is on the screen now.
  const seen = new Set();
  const tail = [];
  for (let i = lines.length - 1; i >= 0 && tail.length < TAIL_LINES; i -= 1) {
    const key = lines[i].trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    tail.unshift(lines[i]);
  }
  return { lastLine, tail };
}

async function sessionLog(id, poll, options) {
  if (!isValidId(id)) return { lastLine: null, tail: [] };
  for (let tries = 1; ; tries += 1) {
    try {
      return readLog(runClaude(['logs', id], options));
    } catch (err) {
      // The outcome is known by now, so a log that cannot be read does not lose it.
      if (tries === LOG_TRIES) {
        console.error(`The log of ${id} could not be read: ${err.message.split('\n')[0]}`);
        return { lastLine: null, tail: [] };
      }
      await sleep(Math.min(poll, 2) * 1000);
    }
  }
}

// -> the object that is printed. poll and timeout are in seconds.
export async function waitForSession(wanted, { poll = POLL_SECONDS, timeout = TIMEOUT_SECONDS, program } = {}) {
  if (!isValidId(wanted)) throw new Error(`"${wanted}" is no session id or name: only letters, digits, dash, underscore and dot.`);
  const options = program ? { program } : {};
  const deadline = Date.now() + timeout * 1000;
  let session = null;
  let quiet = 0;
  let missing = 0;
  let failures = 0;
  let outcome;
  for (;;) {
    try {
      const found = findSession(listSessions(options), wanted);
      failures = 0;
      const now = decideOutcome(found);
      session = found ?? session;
      missing = now === 'unknown' ? missing + 1 : 0;
      quiet = now === 'working' || now === 'unknown' ? 0 : quiet + 1;
      if (quiet >= QUIET_POLLS || missing >= UNKNOWN_POLLS) {
        outcome = now;
        break;
      }
    } catch (err) {
      failures += 1;
      if (failures >= MAX_FAILURES) throw new Error(`claude agents failed ${failures} times in a row: ${err.message.split('\n')[0]}`);
    }
    const left = deadline - Date.now();
    if (left <= 0) {
      outcome = 'timeout';
      break;
    }
    await sleep(Math.min(poll * 1000, left));
  }
  if (outcome === 'unknown') return { id: wanted, name: null, outcome, state: null, waitingFor: null, lastLine: null, tail: [] };
  const id = session?.id ?? session?.sessionId ?? wanted;
  return {
    id,
    name: session?.name ?? null,
    outcome,
    state: session?.state ?? null,
    waitingFor: session?.waitingFor ?? null,
    ...(await sessionLog(id, poll, options)),
  };
}

const USAGE = 'Usage: node wait-for-session.mjs <id> [--poll <seconds>] [--timeout <seconds>]';

export function parseArgs(args) {
  const out = { id: null, poll: POLL_SECONDS, timeout: TIMEOUT_SECONDS };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--poll' || args[i] === '--timeout') {
      const key = args[i].slice(2);
      const seconds = Number(args[++i]);
      if (!(seconds > 0) || !Number.isFinite(seconds)) return null;
      out[key] = seconds;
    } else if (out.id !== null || !isValidId(args[i])) return null;
    else out.id = args[i];
  }
  return out.id === null ? null : out;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error(USAGE);
    process.exit(2);
  }
  try {
    const result = await waitForSession(args.id, args);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.outcome === 'timeout' ? TIMEOUT_EXIT : 0;
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
