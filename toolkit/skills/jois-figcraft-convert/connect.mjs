#!/usr/bin/env node
// Connects Claude Code to the installed FigCraft, once for all projects, limited to one folder.
//   node <skill folder>/connect.mjs --folder <dir>           shows the entry it would add and changes nothing
//   node <skill folder>/connect.mjs --folder <dir> --write   adds the entry to the user's own Claude Code settings
//   node <skill folder>/connect.mjs --folder <dir> --check   starts the server, lists its tools and changes nothing
//   node <skill folder>/connect.mjs --where                  prints the folder for the designs of the project in the current
//                                                            folder, from the entry that exists; it creates nothing and
//                                                            needs no installed FigCraft
// <dir> is the folder FigCraft may read and write: one that holds designs only, kept beside the projects
// folder, because FigCraft needs no access to code. An entry that exists is never replaced.
// FIGCRAFT_CLI names the figcraft-cli to use and FIGCRAFT_CLAUDE the claude command, when the usual ones are not wanted.
// Exit codes: 0 done; 1 it cannot be done; 2 wrong usage; 3 an entry with other values exists, or a needed tool is missing.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { addArguments, addEntry, CLAUDE_VARIABLE, ENTRY_NAME, findClaude, isSameEntry, readEntry, serverEntry } from './figcraft/claude-entry.mjs';
import { findFigcraft, readVersion, versionWarning } from './figcraft/cli.mjs';
import { designsFolderFor, mainCheckout, writeRoot } from './figcraft/designs-folder.mjs';
import { listTools } from './figcraft/mcp-tools.mjs';

const EXIT = { done: 0, failed: 1, usage: 2, difference: 3 };
const USAGE = 'Usage: node connect.mjs --folder <dir> [--write | --check]\n       node connect.mjs --where';
const NEEDED_TOOLS = [
  'open_file',
  'save_file',
  'inspect_document',
  'get_node',
  'design_context',
  'screenshot',
  'export',
  'create_node',
  'set_properties',
  'batch',
  'run_command',
  'list_commands',
];

// -> the folder's real path. It throws for a folder that is too wide or does not exist.
function allowedFolder(given) {
  if (!fs.statSync(given, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`the folder does not exist: ${path.resolve(given)}`);
  const folder = fs.realpathSync.native(given);
  const ask = 'name the folder that holds your designs';
  if (path.relative(path.parse(folder).root, folder) === '') throw new Error(`${folder} is the root of a drive; ${ask}`);
  // From the folder down to the home folder: empty for the home folder itself, a path that climbs nowhere for one that contains it.
  const toHome = path.relative(folder, fs.realpathSync.native(os.homedir()));
  if (toHome === '') throw new Error(`${folder} is your home folder; ${ask}`);
  if (toHome !== '..' && !toHome.startsWith(`..${path.sep}`) && !path.isAbsolute(toHome)) throw new Error(`${folder} contains your home folder; ${ask}`);
  return folder;
}

// Words with spaces are quoted so that the printed command can be read; it is never run from this text.
const shown = (words) => words.map((word) => (/\s/.test(word) ? `"${word}"` : word)).join(' ');

async function check(entry, version, folder) {
  const tools = await listTools(entry);
  const missing = NEEDED_TOOLS.filter((tool) => !tools.includes(tool));
  console.log(`FigCraft ${version}`);
  console.log(`folder: ${folder}`);
  if (missing.length) {
    console.log(`missing tools: ${missing.join(', ')}`);
    return EXIT.difference;
  }
  console.log(`every needed tool is there: ${NEEDED_TOOLS.join(', ')}`);
  return EXIT.done;
}

function requireClaude() {
  const claude = findClaude();
  if (!claude) throw new Error(`the claude command was not found; put it on the PATH or set ${CLAUDE_VARIABLE}`);
  return claude;
}

// Prints only the folder, so that a caller can take the output as the path.
async function where() {
  const found = await readEntry(requireClaude());
  if (!found) throw new Error(`there is no "${ENTRY_NAME}" entry, so FigCraft is not connected. Connect it first: node connect.mjs --folder <dir> --write`);
  const designs = writeRoot(found.args);
  if (!designs) throw new Error(`the "${ENTRY_NAME}" entry has no folder limit, so there is no designs folder. Remove it with claude mcp remove ${ENTRY_NAME}, then connect again with --folder <dir> --write`);
  console.log(designsFolderFor(path.resolve(designs), mainCheckout(fs.realpathSync.native(process.cwd()))));
  return EXIT.done;
}

async function connect(entry, write) {
  console.log(`entry "${ENTRY_NAME}" for all projects (scope user):`);
  console.log(`  ${shown(['claude', ...addArguments(entry)])}`);
  const claude = requireClaude();
  const found = await readEntry(claude);
  if (found && isSameEntry(found, entry)) {
    console.log('this entry is already there; nothing changed.');
    return EXIT.done;
  }
  if (found) {
    console.log(`\nan entry "${ENTRY_NAME}" with other values exists, so nothing changed:\n${found.text}`);
    console.log(`\nto remove it: claude mcp remove ${ENTRY_NAME}${found.scope ? ` --scope ${found.scope}` : ''}`);
    return EXIT.difference;
  }
  if (!write) {
    console.log('nothing changed. Run again with --write to add it.');
    return EXIT.done;
  }
  await addEntry(claude, entry);
  console.log('added. Start a new Claude Code session to use it.');
  return EXIT.done;
}

function readArguments(args) {
  const options = { folder: { type: 'string' }, write: { type: 'boolean' }, check: { type: 'boolean' }, where: { type: 'boolean' } };
  try {
    const { values } = parseArgs({ args, options });
    const isWhereAlone = values.where && !values.folder && !values.write && !values.check;
    const isFolderCall = !values.where && values.folder && !(values.write && values.check);
    return isWhereAlone || isFolderCall ? values : null;
  } catch (error) {
    console.error(error.message);
    return null;
  }
}

async function main(args) {
  const request = readArguments(args);
  if (!request) {
    console.error(USAGE);
    return EXIT.usage;
  }
  if (request.where) return where();
  const folder = allowedFolder(request.folder);
  const cli = findFigcraft();
  const version = await readVersion(cli);
  const warning = versionWarning(version);
  if (warning) console.error(warning);
  const entry = serverEntry(cli, folder);
  return request.check ? check(entry, version, folder) : connect(entry, request.write);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = EXIT.failed;
}
