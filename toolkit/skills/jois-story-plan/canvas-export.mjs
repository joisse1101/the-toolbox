#!/usr/bin/env node
// Turns the zip of a claude.ai canvas export (Share > Export > Entire project) into a folder of screens that open without claude.ai.
//   node <skill folder>/canvas-export.mjs pack <zip> --boards <stem>... --out <folder>
// It writes each named screen with every file it loads and the canvas runtime, byte for byte, and the record pack.json. A screen that
// holds a claude.ai address or a /_blob/ reference to a file the export does not hold, itself or in a file it loads, is left out. A
// pack already in <folder> is replaced: files its record lists are removed when the new pack does not hold them, others are kept.
// Exit codes: 0 done and complete, 1 the input cannot be used (nothing is written), 2 wrong usage, 3 packed with a problem, a missing
// screen or a refused screen, 4 packed and not checked.

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { EXIT, pack } from './canvas-export/pack.mjs';

const USAGE = 'Usage: node canvas-export.mjs pack <zip> --boards <stem>... --out <folder>';

// -> { zip, boards, out } or null when the arguments are wrong.
function parseArguments([command, ...args]) {
  if (command !== 'pack') return null;
  const found = { boards: [] };
  let flag;
  for (const arg of args) {
    if (arg === '--boards' || arg === '--out') flag = arg;
    else if (arg.startsWith('--')) return null;
    else if (flag === '--boards') found.boards.push(arg);
    else if (flag === '--out' && found.out === undefined) found.out = arg;
    else if (flag === undefined && found.zip === undefined) found.zip = arg;
    else return null;
  }
  return found.zip && found.out && found.boards.length ? found : null;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const request = parseArguments(process.argv.slice(2));
  if (!request) {
    console.error(USAGE);
    process.exit(EXIT.usage);
  }
  const result = await pack(request);
  for (const line of result.errors) console.error(line);
  for (const line of result.lines) console.log(line);
  process.exitCode = result.code;
}
