#!/usr/bin/env node
// Turns the zip of a claude.ai canvas export (Share > Export > Entire project) into a folder of screens that open without claude.ai,
// and zips such a folder to be shared.
//   node <skill folder>/canvas-export.mjs pack <zip> --boards <stem>... --out <folder> [--replace-older <designs folder>]
//   node <skill folder>/canvas-export.mjs zip <pack folder> <zip file> [--replace]
// `pack` writes each named screen with every file it loads and the canvas runtime, byte for byte, and the record pack.json. A screen
// that holds a claude.ai address or a /_blob/ reference to a file the export does not hold, itself or in a file it loads, is left out.
// A pack already in <folder> is replaced: files its record lists are removed when the new pack does not hold them, others are kept.
// --replace-older removes, once the new pack is in place, <stem>.html and <stem>.dc.html of the screens it packed from <designs folder>
// itself, then the design-system.* files there when no .html copy is left, and prints one line:
// "removed older copies from <designs folder>: <name>, ...". A missing or refused screen keeps its older copy.
// `zip` writes the files pack.json lists, and pack.json, into <zip file> with "/" in every path, and prints
// "wrote <zip file> with <n> files" and then each path. It overwrites an existing <zip file> only with --replace.
// Exit codes: 0 done and complete; 1 the input cannot be used (nothing is written); 2 wrong usage; 3 packed with a problem, a missing
// screen or a refused screen; 4 packed and not checked.

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { EXIT, pack } from './canvas-export/pack.mjs';
import { zipPack } from './canvas-export/zip-write.mjs';

const USAGE = `Usage: node canvas-export.mjs pack <zip> --boards <stem>... --out <folder> [--replace-older <designs folder>]
       node canvas-export.mjs zip <pack folder> <zip file> [--replace]`;

// What each command takes: the names of its plain arguments, in order, and its flags, each with one value or many. An `optional` flag
// has one value and may be left out. A `switch` has no value and may be left out too.
const COMMANDS = {
  pack: {
    run: ({ 'replace-older': replaceOlder, ...request }) => pack({ ...request, replaceOlder }),
    plain: ['zip'],
    flags: { boards: 'many', out: 'one', 'replace-older': 'optional' },
  },
  zip: { run: zipPack, plain: ['folder', 'file'], flags: { replace: 'switch' } },
};

// -> the values by name, or null when the arguments are wrong. Every argument of a command is needed, optional flags and switches apart.
function parseArguments(args, { plain, flags }) {
  const found = {};
  let flag;
  for (const arg of args) {
    if (arg.startsWith('--')) {
      flag = arg.slice(2);
      if (!Object.hasOwn(flags, flag)) return null;
      if (flags[flag] === 'switch') {
        found[flag] = true;
        flag = undefined;
      }
    } else if (flag !== undefined && flags[flag] === 'many') (found[flag] ??= []).push(arg);
    else {
      const name = flag ?? plain.find((n) => found[n] === undefined);
      if (name === undefined || found[name] !== undefined) return null;
      found[name] = arg;
    }
  }
  // A flag that was given without a value is wrong also when it is optional.
  const given = args.filter((a) => a.startsWith('--')).map((a) => a.slice(2));
  const needed = [...plain, ...Object.keys(flags).filter((name) => !['optional', 'switch'].includes(flags[name])), ...given];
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
