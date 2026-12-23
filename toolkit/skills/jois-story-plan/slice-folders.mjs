// Where a slice lives in a backlog: slices/<slice>/, or slices/archived/<slice>/ once its record was moved out of the open
// list. ARCHIVED.md says what is archived, never the folder, so every script that looks for a slice asks here for both places.
// It imports nothing of the skill, so that read-diagrams.mjs and the queue reader can both use it.

import fs from 'node:fs';
import path from 'node:path';

export const SLICE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ARCHIVED_DIR = 'archived';
// After a pull git has moved only the tracked files, so the old folder can stay behind with local ones. Such a leftover holds
// none of these, and is no copy of the slice.
const COPY_FILES = ['source.json', 'tasks.md', 'ARCHIVED.md'];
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
