// A stand-in for Pandoc and LibreOffice: a small Node script, started by setProgramStarter in place of the program. It
// writes down what it was given in FAKE_PROGRAM_LOG, one JSON line per start, and does what FAKE_PROGRAM_MODE says.
import { spawn } from 'node:child_process';
import type { ChildProcess, SpawnOptions } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SCRIPT = `
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const [mode, log, program, ...args] = process.argv.slice(2);
const isOffice = args.includes('--convert-to');
const folder = isOffice ? args[args.indexOf('--outdir') + 1] : args[args.indexOf('--data-dir') + 1];
const note = (entry) => fs.appendFileSync(log, JSON.stringify(entry) + '\\n');
if (mode === 'no-read') { note({ program, args, folder, pid: process.pid }); process.exit(3); }
const chunks = [];
process.stdin.on('data', (c) => chunks.push(c));
process.stdin.on('end', () => {
  const input = Buffer.concat(chunks).toString('utf8');
  note({ program, args, input, folder, pid: process.pid, cwd: process.cwd() });
  const make = () => fs.writeFileSync(path.join(folder, isOffice ? 'report.pdf' : 'report.docx'), (isOffice ? 'PDF of ' : 'DOCX of ') + input);
  if (mode === 'ok') { process.stderr.write('[WARNING] a warning\\n'); make(); return; }
  if (mode === 'fail') {
    process.stdout.write('x'.repeat(9000) + '\\n');
    const url = require('node:url').pathToFileURL(path.join(folder, 'lo-profile')).href;
    process.stderr.write('bad file ' + path.join(folder, 'report.docx') + ' ' + url + ' in ' + require('node:os').tmpdir() + '\\nlast line\\n');
    process.exitCode = 7;
    return;
  }
  if (mode === 'no-file' || (mode === 'no-pdf' && isOffice)) return;
  if (mode === 'no-pdf') { make(); return; }
  if (mode === 'hang' || (mode === 'hang-office' && isOffice)) {
    // A second process that holds the same output, as soffice.exe starts one.
    const second = require('node:child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit' });
    note({ second: second.pid });
    setInterval(() => {}, 1000);
    return;
  }
  make();
});
`;

export interface Start {
  program: string;
  args: string[];
  input?: string;
  folder: string;
  pid: number;
  cwd?: string;
}

export function fakeProgram(dir: string) {
  const script = path.join(dir, 'fake-program.cjs');
  const log = path.join(dir, 'fake-program.log');
  fs.writeFileSync(script, SCRIPT);
  const fake = {
    mode: 'ok',
    starts: [] as { program: string; args: string[]; options: SpawnOptions }[],
    start(program: string, args: string[], options: SpawnOptions): ChildProcess {
      fake.starts.push({ program, args, options });
      return spawn(process.execPath, [script, fake.mode, log, program, ...args], options);
    },
    reset(mode = 'ok'): void {
      fake.mode = mode;
      fake.starts.length = 0;
      fs.rmSync(log, { force: true });
    },
    lines(): (Partial<Start> & { second?: number })[] {
      if (!fs.existsSync(log)) return [];
      return fs.readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    },
    // What each started program was given.
    ran: (): Start[] => fake.lines().filter((line) => line.args) as Start[],
    // The process ids of every process started, the second ones included.
    pids: (): number[] => fake.lines().map((line) => (line.pid ?? line.second)!),
  };
  return fake;
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Waits until `check` is true; fails after `ms`. */
export async function until(check: () => boolean, ms = 10000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('waited too long');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

export const allEnded = (pids: number[]) => until(() => !pids.some(isRunning));
