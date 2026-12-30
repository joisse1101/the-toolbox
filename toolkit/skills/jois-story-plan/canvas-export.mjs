#!/usr/bin/env node
// Turns the zip of a claude.ai canvas export (Share > Export > Entire project) into a folder of screens that open without claude.ai,
// and tells whether a saved zip is still current.
//   node <skill folder>/canvas-export.mjs pack <zip> --boards <stem>... --out <folder> [--replace-older <designs folder>]
//   node <skill folder>/canvas-export.mjs accept <export folder> --list <file>
//   node <skill folder>/canvas-export.mjs status <export folder> --list <file> --boards <stem>...
// `pack` writes each named screen with every file it loads and the canvas runtime, byte for byte, and the record pack.json. A screen
// that holds a claude.ai address or a /_blob/ reference to a file the export does not hold, itself or in a file it loads, is left out.
// A pack already in <folder> is replaced: files its record lists are removed when the new pack does not hold them, others are kept.
// --replace-older removes, once the new pack is in place, <stem>.html and <stem>.dc.html of the screens it packed from <designs folder>
// itself, then the design-system.* files there when no .html copy is left, and prints one line:
// "removed older copies from <designs folder>: <name>, ...". A missing or refused screen keeps its older copy.
// <file> is a saved reply of mcp__claude-artifacts__list_files. `accept` records it in accepted.json beside the newest zip of the
// folder and prints that zip's path. `status` prints one line: "current: <zip>", "changed: <file>, ..." or "needed: <reason>".
// Exit codes: 0 done and complete, or current; 1 the input cannot be used (nothing is written); 2 wrong usage; 3 packed with a
// problem, a missing screen or a refused screen, or the export is out of date; 4 packed and not checked.

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { accept, status } from './canvas-export/current.mjs';
import { EXIT, pack } from './canvas-export/pack.mjs';

const USAGE = `Usage: node canvas-export.mjs pack <zip> --boards <stem>... --out <folder> [--replace-older <designs folder>]
       node canvas-export.mjs accept <export folder> --list <file>
       node canvas-export.mjs status <export folder> --list <file> --boards <stem>...`;

// What each command takes: the name of its one plain argument, and its flags, each with one value or many. An `optional` flag has one
// value and may be left out.
const COMMANDS = {
  pack: {
    run: ({ 'replace-older': replaceOlder, ...request }) => pack({ ...request, replaceOlder }),
    plain: 'zip',
    flags: { boards: 'many', out: 'one', 'replace-older': 'optional' },
  },
  accept: { run: accept, plain: 'folder', flags: { list: 'one' } },
  status: { run: status, plain: 'folder', flags: { list: 'one', boards: 'many' } },
};

// -> the values by name, or null when the arguments are wrong. Every argument of a command is needed, the optional flags apart.
function parseArguments(args, { plain, flags }) {
  const found = {};
  let flag;
  for (const arg of args) {
    if (arg.startsWith('--')) {
      flag = arg.slice(2);
      if (!Object.hasOwn(flags, flag)) return null;
    } else if (flag !== undefined && flags[flag] === 'many') (found[flag] ??= []).push(arg);
    else if (found[flag ?? plain] === undefined) found[flag ?? plain] = arg;
    else return null;
  }
  // A flag that was given without a value is wrong also when it is optional.
  const given = args.filter((a) => a.startsWith('--')).map((a) => a.slice(2));
  const needed = [plain, ...Object.keys(flags).filter((name) => flags[name] !== 'optional'), ...given];
  return needed.every((name) => found[name]) ? found : null;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const [name, ...args] = process.argv.slice(2);
  const command = Object.hasOwn(COMMANDS, name ?? '') ? COMMANDS[name] : null;
  const request = command && parseArguments(args, command);
  if (!request) {
    console.error(USAGE);
    process.exit(EXIT.usage);
  }
  const result = await command.run(request);
  for (const line of result.errors) console.error(line);
  for (const line of result.lines) console.log(line);
  process.exitCode = result.code;
}
