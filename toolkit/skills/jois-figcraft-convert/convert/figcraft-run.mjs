// Runs a list of commands with `figcraft-cli run`, which does them all or none, without a window.

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { asProgram } from '../figcraft/program.mjs';

const RUN_MS = 180000;
const MOST_OUTPUT = 64 * 1024 * 1024;

// -> the result of each command, in order. `work` is a folder for the script; `input` the file to open, `output` the file to save.
export async function runScript({ cli, work, commands, input, output }) {
  const script = path.join(work, 'script.json');
  fs.writeFileSync(script, JSON.stringify(commands));
  const args = ['run', script, ...(input ? ['--in', input] : []), ...(output ? ['--out', output] : []), ...(input && input === output ? ['--in-place'] : [])];
  const program = asProgram(cli);
  const stdout = await new Promise((resolve, reject) => {
    execFile(program.command, [...program.args, ...args], { timeout: RUN_MS, maxBuffer: MOST_OUTPUT, windowsHide: true }, (error, out, errors) => {
      if (error) reject(new Error(`figcraft-cli run failed: ${error.killed ? `no answer within ${RUN_MS / 1000} s` : (errors.trim().split('\n')[0] || error.message)}`));
      else resolve(out);
    });
  });
  return stdout.split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line).result);
}

export const readDocument = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
