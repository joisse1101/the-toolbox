// Where a slice lives in a backlog: slices/<slice>/, or slices/archived/<slice>/ once its record was moved out of the open
// list. ARCHIVED.md says what is archived, never the folder, so every script that looks for a slice asks here for both places.
// The move between the two places is here too: it renames the folder in one step and rewrites the relative links of ARCHIVED.md,
// so that each still opens the same file.
// It imports nothing of the skill but the atomic writer, so that read-diagrams.mjs and the queue reader can both use it.

import fs from 'node:fs';
import path from 'node:path';
import { writeAtomic } from './lib/skill-support/write-atomic.mjs';

export const SLICE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ARCHIVED_DIR = 'archived';
// After a pull git has moved only the tracked files, so the old folder can stay behind with local ones. Such a leftover holds
// none of these, and is no copy of the slice.
const COPY_FILES = ['source.json', 'tasks.md', 'ARCHIVED.md'];
const RECORD_FILE = 'ARCHIVED.md';
const isCopy = (dir) => COPY_FILES.some((file) => fs.existsSync(path.join(dir, file)));

const RESERVED = `The slice name "${ARCHIVED_DIR}" is reserved: slices/${ARCHIVED_DIR}/ holds the archived slices. Choose another name.`;

export const slicePlaces = (slicesRoot, slice) => ({ open: path.join(slicesRoot, slice), archived: path.join(slicesRoot, ARCHIVED_DIR, slice) });

// -> { dir } (the folder there is, or the open one for a new slice), { error } (two copies, or the reserved name), or null when
// the name is no slug. Two copies are never chosen between: after a bad merge either could be the newer.
export function slicePath(slicesRoot, slice) {
  if (!SLICE_NAME.test(slice ?? '')) return null;
  if (slice === ARCHIVED_DIR) return { error: RESERVED };
  const { open, archived } = slicePlaces(slicesRoot, slice);
  if (!fs.existsSync(archived)) return { dir: open };
  if (!fs.existsSync(open)) return { dir: archived };
  const copies = [open, archived].filter(isCopy);
  if (copies.length === 2) return { error: `The slice "${slice}" has a folder in both places: ${open} and ${archived}. Nothing was changed; keep one of them.` };
  return { dir: copies[0] ?? open };
}

function folderNames(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
}

// The slice names of a backlog, from both places, each once.
export function listSlices(slicesRoot) {
  const found = [...folderNames(slicesRoot), ...folderNames(path.join(slicesRoot, ARCHIVED_DIR))];
  return [...new Set(found.filter((name) => SLICE_NAME.test(name) && name !== ARCHIVED_DIR))].sort();
}

// A markdown text as runs of lines, each marked when it is a fenced code block. Line endings stay on their lines.
function fencedRuns(text) {
  const runs = [];
  let fence = null;
  for (const line of text.split(/(?<=\n)/)) {
    const mark = /^\s*(`{3,}|~{3,})(.*)/.exec(line);
    let isCode = fence !== null;
    if (fence) {
      // Only a bare fence of the same character, at least as long, closes the block.
      if (mark && mark[1].startsWith(fence) && !mark[2].trim()) fence = null;
    } else if (mark && !(mark[1][0] === '`' && mark[2].includes('`'))) {
      fence = mark[1];
      isCode = true;
    }
    const last = runs.at(-1);
    if (last && last.isCode === isCode) last.text += line;
    else runs.push({ text: line, isCode });
  }
  return runs;
}

// Matches, in this order: an escaped character and a code span, both passed over, then the start of an inline link or of a
// reference definition (group 2) with its target (group 3).
const LINK = /\\[\s\S]|(?<!`)(`+)(?!`)(?:(?!\n[ \t]*\r?\n)[\s\S])*?(?<!`)\1(?!`)|(\]\([ \t]*|^ {0,3}\[(?!\^)(?:[^\]\\\n]|\\.)+\]:[ \t]*)(<[^<>\n]*>|(?:[^()\s]|\([^()\s]*\))+)/gm;
const OUTSIDE = /^\.\.(\/|$)/;

// A link target as written from `newDir` in place of `oldDir`. A URL, an anchor, an absolute path and a file inside the
// slice's own folder stay as they are.
function retarget(target, oldDir, newDir) {
  const angled = target.startsWith('<');
  const [, file, suffix] = /^([^#?]*)([\s\S]*)$/.exec(angled ? target.slice(1, -1) : target);
  if (!file || /^([a-z][a-z0-9+.-]*:|[\\/])/i.test(file)) return target;
  const written = path.posix.normalize(file);
  if (!OUTSIDE.test(written)) return target;

  let opened = path.resolve(oldDir, file);
  // A path that leaves the folder and comes back into it names a file that moves with the slice.
  const inside = path.relative(oldDir, opened);
  if (!OUTSIDE.test(inside.split(path.sep).join('/'))) opened = path.resolve(newDir, inside);
  let next = path.relative(newDir, opened).split(path.sep).join('/') || '.';
  if (file.endsWith('/') && !next.endsWith('/')) next += '/';
  if (next === written) return target;
  return angled ? `<${next}${suffix}>` : `${next}${suffix}`;
}

function relinked(text, oldDir, newDir) {
  const rewrite = (match, ticks, start, target) => (target === undefined ? match : `${start}${retarget(target, oldDir, newDir)}`);
  return fencedRuns(text).map((run) => (run.isCode ? run.text : run.text.replace(LINK, rewrite))).join('');
}

// The files anywhere inside a folder, as slash-separated names relative to it.
export function filesUnder(dir, prefix = '') {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? filesUnder(dir, `${prefix}${e.name}/`) : [`${prefix}${e.name}`]));
}

// Why the folder cannot be moved to `target`, or null. Folders are never merged and no file is written over.
export function blockedTarget(target) {
  const stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isDirectory()) return `${target} is a file, not a folder`;
  const files = filesUnder(target).sort();
  return files.length ? `${target} already holds ${files.join(', ')}; nothing is merged or written over` : null;
}

// Removes a folder that holds only folders. rmdir refuses anything else, so no file can be lost here.
function removeEmptyFolders(dir) {
  for (const entry of fs.readdirSync(dir)) removeEmptyFolders(path.join(dir, entry));
  fs.rmdirSync(dir);
}

// The record's new text, or null when there is no record or no link in it changes.
function movedRecord(from, to) {
  const file = path.join(from, RECORD_FILE);
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) return null;
  const text = fs.readFileSync(file, 'utf8');
  const next = relinked(text, from, to);
  return next === text ? null : next;
}

// Renames a folder back after its links could not be written, so that no half-moved slice is left.
function undoMove(from, to, problem) {
  try {
    fs.renameSync(to, from);
  } catch (err) {
    return [problem, `The folder could not be moved back and is now ${to}: ${err.message}`];
  }
  return [`${problem} The slice was moved back to ${from}.`];
}

// Moves a slice to `place` ('open' or 'archived') from the other one. -> { ok: true, from, to } | { ok: false, errors }.
// `write` stands in for the atomic writer in tests.
export function moveSlice(slicesRoot, slice, place, { write = writeAtomic } = {}) {
  const places = slicePlaces(slicesRoot, slice);
  const to = places[place];
  const from = places[place === 'open' ? 'archived' : 'open'];
  const blocked = blockedTarget(to);
  if (blocked) return { ok: false, errors: [`${slice} was not moved: ${blocked}.`] };
  let record;
  try {
    record = movedRecord(from, to);
    if (fs.existsSync(to)) removeEmptyFolders(to);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
  } catch (err) {
    return { ok: false, errors: [`${slice} was not moved from ${from}: ${err.message}`] };
  }
  if (record === null) return { ok: true, from, to };
  const problem = write(to, RECORD_FILE, record, 'is it open in another program?');
  if (problem) return { ok: false, errors: undoMove(from, to, problem) };
  return { ok: true, from, to };
}
