#!/usr/bin/env node
// Builds one FigCraft file from the zip of a claude.ai canvas export (Share > Export > Entire project): one page per canvas page and one
// frame per screen, with text, boxes, images and drawings as layers. No model is used.
//   node <skill folder>/convert.mjs <zip> --out <file>.figcraft [--screen <name>]... [--replace] [--batch <n>]
//   node <skill folder>/convert.mjs [<zip>] --design-system <zip or folder> --out <file>.figcraft
// --design-system also converts a design system, onto the page `Design system`; without the export's zip it is converted alone. A
// design system whose previews use React takes React from the export's zip.
// --screen converts only the named screens. --replace replaces an existing <file>. --batch sets how many screens are read at once.
// A run that stops can be started again with the same input: <file>.work beside the output holds the finished screens until the file
// is written. <file>.report.md says for each screen whether it is good, poor or not checked, and what was not carried over.
// Needs figcraft-cli (or FIGCRAFT_CLI), playwright-cli and the jois-story-plan skill beside this one.
// Exit codes: 0 every screen is good; 1 the input cannot be used (no file is written); 2 wrong usage; 3 a screen is poor; 4 none is
// poor and a screen is not checked.

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { findFigcraft, readVersion, versionWarning } from './figcraft/cli.mjs';

const USAGE = 'Usage: node convert.mjs [<zip>] --out <file>.figcraft [--design-system <zip or folder>] [--screen <name>]... [--replace] [--batch <n>]';

function readArguments(args) {
  const options = { out: { type: 'string' }, screen: { type: 'string', multiple: true }, replace: { type: 'boolean' }, batch: { type: 'string' }, 'design-system': { type: 'string' } };
  try {
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
    const batch = values.batch === undefined ? undefined : Number(values.batch);
    const designSystem = values['design-system'];
    // One of the two inputs has to be there, and screens are chosen from the export.
    const inputs = positionals.length === 1 || (positionals.length === 0 && designSystem && !values.screen);
    if (!inputs || !values.out || (batch !== undefined && !(Number.isInteger(batch) && batch > 0))) return null;
    return { zip: positionals[0], designSystem, out: values.out, chosen: values.screen, replace: values.replace, batch };
  } catch (error) {
    console.error(error.message);
    return null;
  }
}

// The converter reads exports with the modules of the jois-story-plan skill.
async function loadConverter() {
  try {
    return await import('./convert/convert-export.mjs');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    throw new Error(`a module is missing; install the jois-story-plan skill beside this one (${error.message})`);
  }
}

async function main(args) {
  const request = readArguments(args);
  if (!request) {
    console.error(USAGE);
    return 2;
  }
  const { convertExport } = await loadConverter();
  const cli = findFigcraft();
  const warning = versionWarning(await readVersion(cli));
  if (warning) console.error(warning);
  const { closeOnSignal } = await import('./convert/sessions.mjs');
  closeOnSignal();
  const { code, lines } = await convertExport({ ...request, cli, say: (line) => console.log(line) });
  for (const line of lines) console.log(line);
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
