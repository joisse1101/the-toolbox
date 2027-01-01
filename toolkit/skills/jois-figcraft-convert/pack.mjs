#!/usr/bin/env node
// Takes named screens out of a FigCraft file into a folder that an agent or a colleague can build from without FigCraft.
//   node <skill folder>/pack.mjs <file>.figcraft --screens <name>... --out <folder> [--replace-older <designs folder>]
// For each screen it writes <stem>.png (the picture), <stem>.html (a page that opens from disk) and <stem>.json (texts, sizes,
// variables and components), the images they use, and the record pack.json. It needs no FigCraft window and never changes the file:
// FigCraft reads a temporary copy. A screen that holds a claude.ai address is left out; comments and hidden layers are written
// nowhere. A pack already in <folder> is replaced: files its record lists are removed when the new pack does not hold them, others
// are kept. --replace-older removes, once the new pack is in place, <stem>.html and <stem>.dc.html of the screens it packed from
// <designs folder> itself, then the design-system.* files there when no .html copy is left.
// Needs figcraft-cli (or FIGCRAFT_CLI) and the jois-story-plan skill beside this one. The comparison of each page with its picture also
// needs playwright-cli with its headless shell; without them the screens are recorded as not checked.
// Exit codes: 0 done and complete; 1 the input cannot be used (nothing is written); 2 wrong usage; 3 packed with an incomplete screen,
// a missing or doubled screen or a left-out screen; 4 packed and not checked.

import path from 'node:path';
import { pathToFileURL } from 'node:url';

const USAGE = 'Usage: node pack.mjs <file>.figcraft --screens <name>... --out <folder> [--replace-older <designs folder>]';
const FLAGS = { screens: 'many', out: 'one', 'replace-older': 'one' };

// -> { file, screens, out, replaceOlder }, or null when the arguments are wrong.
export function readArguments(args) {
  const found = {};
  let flag;
  for (const arg of args) {
    if (arg.startsWith('--')) {
      flag = arg.slice(2);
      if (!Object.hasOwn(FLAGS, flag) || Object.hasOwn(found, flag)) return null;
      found[flag] = [];
    } else if (flag !== undefined && (FLAGS[flag] === 'many' || found[flag].length === 0)) found[flag].push(arg);
    else if (found.file === undefined) found.file = arg;
    else return null;
  }
  if (!found.file || !found.screens?.length || !found.out?.length || found['replace-older']?.length === 0) return null;
  return { file: found.file, screens: found.screens, out: found.out[0], replaceOlder: found['replace-older']?.[0] };
}

// The pack reads with the modules of the jois-story-plan skill.
async function load() {
  try {
    return await import('./pack/make.mjs');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    throw new Error(`a module is missing; install the jois-story-plan skill beside this one (${error.message})`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const request = readArguments(process.argv.slice(2));
  if (!request) {
    console.error(USAGE);
    process.exit(2);
  }
  try {
    const { makePack } = await load();
    // A run that is stopped closes the browser session it opened.
    const { closeOnSignal } = await import('./convert/sessions.mjs');
    closeOnSignal();
    const result = await makePack(request);
    for (const line of result.errors) console.error(line);
    for (const line of result.lines) console.log(line);
    process.exitCode = result.code;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
