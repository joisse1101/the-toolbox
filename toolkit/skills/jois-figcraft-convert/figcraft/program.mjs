// How the skill starts another program: without a shell, so that a folder name is never read as a command.

import { execFile } from 'node:child_process';
import fs from 'node:fs';

export const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile() === true;

// -> { command, args } for a program file. A Node script is started with Node, because Windows cannot start it by itself.
export const asProgram = (file) => (/\.[cm]?js$/i.test(file) ? { command: process.execPath, args: [file] } : { command: file, args: [] });

// -> the folders of the PATH.
export const pathFolders = (env, platform) => (env.PATH ?? env.Path ?? '').split(platform === 'win32' ? ';' : ':').filter(Boolean);

// -> { code, stdout, stderr } of one call. It rejects when the program cannot be started or does not end in time.
export function run(program, args, { timeoutMs, env = process.env }) {
  return new Promise((resolve, reject) => {
    execFile(program.command, [...program.args, ...args], { env, timeout: timeoutMs, windowsHide: true }, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') {
        const why = error.killed ? `gave no answer within ${timeoutMs / 1000} seconds` : error.message;
        reject(new Error(`${program.args.at(-1) ?? program.command} ${why}`));
      } else resolve({ code: error?.code ?? 0, stdout, stderr });
    });
  });
}
