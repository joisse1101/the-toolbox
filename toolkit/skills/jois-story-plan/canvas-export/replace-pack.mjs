// Moves a pack that was built beside its folder into it. Only files the older record lists are replaced or removed, and a failure
// puts everything back. Also removes a whole pack through its record.

import fs from 'node:fs';
import path from 'node:path';
import { RECORD_NAME } from './record.mjs';

const stat = (file) => fs.statSync(file, { throwIfNoEntry: false });

// Why the files of `staged` cannot go into `out`, as sentences. `own` is the set of paths the older pack wrote.
function conflicts(staged, out, files, own) {
  const found = [];
  if (stat(out) && !stat(out).isDirectory()) return [`${out} is not a folder`];
  for (const name of files) {
    const parts = name.split('/');
    const blocked = parts.slice(1).some((_, i) => stat(path.join(out, ...parts.slice(0, i + 1)))?.isFile());
    const target = path.join(out, name);
    const there = stat(target);
    if (blocked) found.push(`a file in ${out} stands where the folder of ${name} has to be`);
    else if (there?.isDirectory()) found.push(`${target} is a folder, and the pack holds a file of that name`);
    else if (there && !own.has(name) && !fs.readFileSync(target).equals(fs.readFileSync(path.join(staged, name))))
      found.push(`${target} is a file that no pack record lists, and the pack would overwrite it`);
  }
  return found;
}

// Removes the folders that removing `name` left empty, up to `out`.
function removeEmptyFolders(out, name) {
  for (let dir = path.posix.dirname(name); dir !== '.'; dir = path.posix.dirname(dir)) {
    try {
      fs.rmdirSync(path.join(out, dir));
    } catch {
      return; // It still holds something.
    }
  }
}

// Removes the files the record of the pack in `folder` lists, then the record, then the folders this left empty, the pack's own
// included. A file the record does not list stays. -> the number of files removed, the record included.
export function removePack(folder, files) {
  let removed = 0;
  // The record goes last, so that an interrupted run can be repeated.
  for (const name of [...files.filter((n) => n !== RECORD_NAME), RECORD_NAME]) {
    const target = path.join(folder, name);
    if (!fs.lstatSync(target, { throwIfNoEntry: false })?.isFile()) continue;
    fs.rmSync(target);
    removed += 1;
    removeEmptyFolders(folder, name);
  }
  try {
    fs.rmdirSync(folder);
  } catch {
    // It still holds something.
  }
  return removed;
}

// Moves `files` and the record from the folder `staged` into `out` and removes what `oldFiles` lists and the new pack does not hold.
// `backup` is a folder of the same drive that keeps the replaced files until all is done. -> [sentence why nothing was changed]
export function replacePack({ staged, backup, out, files, oldFiles }) {
  const own = new Set([...oldFiles, ...(oldFiles.length ? [RECORD_NAME] : [])]);
  const incoming = [...files, RECORD_NAME];
  const found = conflicts(staged, out, incoming, own);
  if (found.length) return found;
  const undo = [];
  const move = (from, to) => {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
    undo.push(() => fs.renameSync(to, from));
  };
  const removed = oldFiles.filter((name) => !incoming.includes(name) && stat(path.join(out, name))?.isFile());
  try {
    fs.mkdirSync(out, { recursive: true });
    for (const name of removed) move(path.join(out, name), path.join(backup, name));
    // The record goes last, so that an interrupted run leaves the older one.
    for (const name of incoming) {
      const target = path.join(out, name);
      if (stat(target)) move(target, path.join(backup, name));
      move(path.join(staged, name), target);
    }
  } catch (err) {
    for (const step of undo.reverse()) step();
    return [`could not write to ${out}: ${err.message}`];
  }
  for (const name of removed) removeEmptyFolders(out, name);
  return [];
}
