// Whether an export is still current. `accept` keeps, beside the newest zip of the export folder, what the canvas held when that zip
// was saved; `status` compares a later file list of the canvas with it. The exported screens are rewritten, so the zip's own bytes
// cannot be compared with the canvas.

import fs from 'node:fs';
import path from 'node:path';
import { RUNTIME_SCRIPT, filesOfScreen, screensByStem } from './choose-files.mjs';
import { readList } from './current-list.mjs';
import { EXIT } from './pack.mjs';
import { readZip } from './zip.mjs';

export const ACCEPTED_NAME = 'accepted.json';

// A screen or a stylesheet names what it loads, so it can never be taken as unchanged without a fingerprint.
const LOADER = /\.(dc\.html|css)$/i;

const unusable = (reason) => ({ code: EXIT.unusable, errors: [reason], lines: [] });
const answer = (code, line) => ({ code, errors: [], lines: [line] });
const needed = (reason) => answer(EXIT.problem, `needed: ${reason}`);

// The newest zip of the folder by modification time, or null when the folder holds none or does not exist.
function newestZip(folder) {
  let names;
  try {
    names = fs.readdirSync(folder);
  } catch {
    return null;
  }
  let newest = null;
  for (const name of names.filter((n) => /\.zip$/i.test(n)).sort()) {
    const stat = fs.statSync(path.join(folder, name));
    if (stat.isFile() && (!newest || stat.mtimeMs >= newest.modified)) newest = { zip: name, size: stat.size, modified: stat.mtimeMs };
  }
  return newest;
}

// The same refusals as `pack` gives, so that an accepted zip is one that can be packed.
function openExport(zip) {
  let buffer;
  try {
    buffer = fs.readFileSync(zip);
  } catch (err) {
    return { reason: `${zip} cannot be read: ${err.message}` };
  }
  const read = readZip(buffer);
  if (!read.ok) return { reason: `${zip}: ${read.reason}` };
  if (!read.entries.has(RUNTIME_SCRIPT)) return { reason: `${zip} is not an "Entire project" export: it holds no canvas runtime (${RUNTIME_SCRIPT}). Use Share > Export > Entire project.` };
  return read;
}

// -> { code: one of EXIT, lines: [the accepted zip's path], errors: [why nothing was recorded] }
export function accept({ folder, list }) {
  const canvas = readList(list);
  if (canvas.reason) return unusable(canvas.reason);
  const newest = newestZip(folder);
  if (!newest) return unusable(`${folder} holds no zip; save the canvas's "Entire project" export there`);
  const zip = path.join(folder, newest.zip);
  const opened = openExport(zip);
  if (opened.reason) return unusable(opened.reason);
  const record = { ...newest, version: canvas.version, files: Object.fromEntries([...canvas.files].sort(([a], [b]) => (a < b ? -1 : 1))) };
  try {
    fs.writeFileSync(path.join(folder, ACCEPTED_NAME), `${JSON.stringify(record, null, 2)}\n`);
  } catch (err) {
    return unusable(`the record of the export could not be written: ${err.message}`);
  }
  return answer(EXIT.done, zip);
}

function readAccepted(folder) {
  try {
    const record = JSON.parse(fs.readFileSync(path.join(folder, ACCEPTED_NAME), 'utf8'));
    if (typeof record.zip === 'string' && typeof record.version === 'string' && record.files && typeof record.files === 'object') {
      return { ...record, files: new Map(Object.entries(record.files)) };
    }
  } catch (err) {
    if (err.code === 'ENOENT') return { reason: 'no export has been accepted yet' };
  }
  return { reason: `${ACCEPTED_NAME} cannot be read; accept the export again` };
}

// The needed files whose fingerprint is not the recorded one. The runtime is left out: the export adds it, so the list never has it.
function changedFiles(entries, screens, recorded, listed) {
  const files = new Set(screens.flatMap((screen) => filesOfScreen(entries, screen).files));
  return [...files].sort().filter((file) => {
    if (file.startsWith('_runtime/')) return false;
    // An uploaded asset is in the zip but in neither list. Its address changes with its content, so a new asset changes the screen
    // or stylesheet that loads it, and that file is reported here. When every loader is unchanged, so is the asset.
    if (!recorded.has(file) && !listed.has(file) && !LOADER.test(file)) return false;
    return !recorded.get(file) || recorded.get(file) !== listed.get(file);
  });
}

// -> { code: 0 current, 3 changed or needed, 1 unusable list, lines: [one line that says which], errors }
export function status({ folder, list, boards }) {
  const canvas = readList(list);
  if (canvas.reason) return unusable(canvas.reason);
  const newest = newestZip(folder);
  if (!newest) return needed(`${folder} holds no zip`);
  const record = readAccepted(folder);
  if (record.reason) return needed(record.reason);
  if (newest.zip !== record.zip || newest.size !== record.size || newest.modified !== record.modified) {
    return needed(`${newest.zip} was saved and not accepted yet`);
  }
  const zip = path.join(folder, record.zip);
  const opened = openExport(zip);
  if (opened.reason) return needed(opened.reason);
  try {
    const stems = screensByStem(opened.entries);
    const screens = [];
    const absent = [];
    for (const board of new Set(boards)) {
      const paths = stems.get(board) ?? [];
      // A stem that fits two screens cannot be packed either.
      if (paths.length === 1) screens.push(paths[0]);
      else absent.push(paths.length ? `${board} (fits more than one screen)` : `${board} (not in the export)`);
    }
    // The same version means the canvas is as it was, so no file needs to be compared.
    const files = canvas.version === record.version ? [] : changedFiles(opened.entries, screens, record.files, canvas.files);
    const changed = [...absent, ...files];
    return changed.length ? answer(EXIT.problem, `changed: ${changed.join(', ')}`) : answer(EXIT.done, `current: ${zip}`);
  } catch (err) {
    return needed(`${zip} cannot be read: ${err.message}`);
  }
}
