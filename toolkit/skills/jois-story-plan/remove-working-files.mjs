#!/usr/bin/env node
// Removes the working files of an archived slice, so the folder keeps only ARCHIVED.md and source.json. Usage:
//   node <skill folder>/remove-working-files.mjs <backlog> <slice> [--check | --restore]
// Before it deletes, it copies the files to <git common dir>/jois-slice-backups/<backlog>/<slice>/, which git never tracks or
// pushes and which every worktree shares. It deletes nothing when the copy fails or the slice folder is in no git repository.
// The copy writes over what is there and never removes an older file from the backup. --restore writes the backed-up files that
// are missing from the slice folder, leaves the ones that are there, and fails when there is no backup. A slice in
// slices/archived/ is moved back to slices/ before the files are restored, because it is open work again; without a backup
// nothing moves.
// It refuses unless the slice folder holds ARCHIVED.md, deletes only UC-<slice>.md, tasks.md, review.md, validation.md, validation.partial.md, decisions.md and
// review-comments.md (written by /jois-code:triage) and the designs/ folder (the artboard copies saved by jois-story-plan, removed
// recursively), and prints each file with `tracked` or `untracked` (from `git ls-files`, so the reader knows which a delete can be undone from git)
// as `designs/<file>` for those in the folder, and every other file or subfolder it kept. --check prints the same and deletes nothing.
// The data folder comes from the PLANNER_CONFIG variable, else .plans or a planner.config.yaml in the current folder (see lib/skill-support/resolve-data-dir.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { diagramsFolder, slicePath, SOURCE_FILE, DESIGNS_DIR } from './read-diagrams.mjs';
import { ARCHIVED_DIR, moveSlice } from './slice-folders.mjs';
import { dataDirOrThrow } from './lib/skill-support/resolve-data-dir.mjs';
import { shown } from './lib/skill-support/paths.mjs';

export const ARCHIVED_FILE = 'ARCHIVED.md';
const BACKUPS_DIR = 'jois-slice-backups';
export const workingFiles = (slice) => [`UC-${slice}.md`, 'tasks.md', 'review.md', 'validation.md', 'validation.partial.md', 'decisions.md', 'review-comments.md'];

// Whether git tracks the file. A folder outside any repository, or a failing git, counts as untracked.
function isTracked(sliceDir, name) {
  const r = spawnSync('git', ['ls-files', '--', name], { cwd: sliceDir, encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() !== '';
}

const isFile = (file) => {
  try {
    return fs.lstatSync(file).isFile();
  } catch {
    return false;
  }
};

const isDir = (file) => {
  try {
    return fs.lstatSync(file).isDirectory();
  } catch {
    return false;
  }
};

// The files inside a folder, recursively, as slash-separated names relative to the slice folder.
const filesInside = (sliceDir, rel) => fs.readdirSync(path.join(sliceDir, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? filesInside(sliceDir, `${rel}/${e.name}`) : [`${rel}/${e.name}`]));

// -> { ok: true, base, sliceDir } | { ok: false, errors }
function findSlice({ dataDir, name, slice }) {
  const f = diagramsFolder({ dataDir, name });
  if (!f.ok) return f;
  const found = slicePath(f.dir, slice);
  if (!found) return { ok: false, errors: [`The slice name "${slice}" must be a lowercase slug (letters, digits and hyphens).`] };
  if (found.error) return { ok: false, errors: [found.error] };
  return { ok: true, base: f.base, slicesRoot: f.dir, sliceDir: found.dir };
}

// The slice's backup folder inside git's common folder, or null when the slice folder is in no git repository.
function backupFolder(sliceDir, base, slice) {
  const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: sliceDir, encoding: 'utf8' });
  if (r.status !== 0) return null;
  // git may print the path relative to the folder it ran in.
  return path.join(path.resolve(sliceDir, r.stdout.trim()), BACKUPS_DIR, base, slice);
}

// Copies the named files into the backup folder, over older copies. A name that ends in `/` is an empty folder, with nothing to copy.
function backUp(sliceDir, backupDir, fileNames) {
  fs.mkdirSync(backupDir, { recursive: true });
  for (const name of fileNames.filter((n) => !n.endsWith('/'))) {
    const target = path.join(backupDir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(sliceDir, name), target);
  }
}

// Whether anything is at the path, so that a restore never writes over it.
const exists = (file) => fs.lstatSync(file, { throwIfNoEntry: false }) !== undefined;

// An archived folder goes back to slices/ -> { ok: true, sliceDir, moved: line | null } | { ok: false, errors }.
function reopen({ slicesRoot, sliceDir }, dataDir, slice) {
  if (path.dirname(sliceDir) !== path.join(slicesRoot, ARCHIVED_DIR)) return { ok: true, sliceDir, moved: null };
  const move = moveSlice(slicesRoot, slice, 'open');
  if (!move.ok) return { ok: false, errors: move.errors.map((e) => `Nothing was restored: ${e}`) };
  return { ok: true, sliceDir: move.to, moved: `moved: ${shown(dataDir, move.from)} -> ${shown(dataDir, move.to)}` };
}

// -> { ok: true, restored: [name], kept: [name], text } | { ok: false, errors }. Writes only files missing from the slice folder.
export function restoreWorkingFiles({ dataDir = dataDirOrThrow(), name, slice }) {
  const found = findSlice({ dataDir, name, slice });
  if (!found.ok) return found;
  const { base, sliceDir: foundDir } = found;
  if (!isDir(foundDir)) return { ok: false, errors: [`Nothing was restored: there is no slice folder ${foundDir}.`] };
  const backupDir = backupFolder(foundDir, base, slice);
  if (!backupDir) return { ok: false, errors: [`Nothing was restored: ${foundDir} is in no git repository, so it has no backup.`] };
  const names = isDir(backupDir) ? fs.readdirSync(backupDir).sort().flatMap((n) => (isDir(path.join(backupDir, n)) ? filesInside(backupDir, n) : [n])) : [];
  if (names.length === 0) return { ok: false, errors: [`Nothing was restored: there is no backup of ${base}/${slice} in ${backupDir}.`] };

  // Only now, with a backup known to exist, so a restore that cannot happen moves nothing.
  const reopened = reopen(found, dataDir, slice);
  if (!reopened.ok) return reopened;
  const { sliceDir, moved } = reopened;

  const restored = [];
  const kept = [];
  const lines = moved ? [moved] : [];
  const failures = [];
  for (const file of names) {
    const target = path.join(sliceDir, file);
    try {
      if (exists(target)) {
        kept.push(file);
        lines.push(`kept: ${file} (already there)`);
        continue;
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(backupDir, file), target, fs.constants.COPYFILE_EXCL);
      restored.push(file);
      lines.push(`restored: ${file}`);
    } catch (err) {
      failures.push(`Could not restore ${file}: ${err.message}`);
    }
  }
  if (failures.length) return { ok: false, errors: failures };
  return { ok: true, restored, kept, text: lines.join('\n') };
}

// -> { ok: true, remove: [{ name, tracked }], kept: [name], text } | { ok: false, errors }. Backs up and deletes the files unless `check`.
export function removeWorkingFiles({ dataDir = dataDirOrThrow(), name, slice, check = false }) {
  const found = findSlice({ dataDir, name, slice });
  if (!found.ok) return found;
  const { base, sliceDir } = found;
  if (!isFile(path.join(sliceDir, ARCHIVED_FILE))) {
    return { ok: false, errors: [`Nothing was deleted: ${sliceDir} holds no ${ARCHIVED_FILE}, so the slice is not archived.`] };
  }
  const working = workingFiles(slice);
  const present = fs.readdirSync(sliceDir, { withFileTypes: true }).filter((e) => !e.isDirectory()).map((e) => e.name).sort();
  const remove = working.filter((n) => present.includes(n) && isFile(path.join(sliceDir, n))).map((n) => ({ name: n, tracked: isTracked(sliceDir, n) }));
  const hasDesigns = isDir(path.join(sliceDir, DESIGNS_DIR));
  if (hasDesigns) {
    const inside = filesInside(sliceDir, DESIGNS_DIR);
    if (inside.length === 0) remove.push({ name: `${DESIGNS_DIR}/`, tracked: false });
    for (const n of inside) remove.push({ name: n, tracked: isTracked(sliceDir, n) });
  }
  const folders = fs.readdirSync(sliceDir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== DESIGNS_DIR).map((e) => `${e.name}/`).sort();
  const kept = [...present.filter((n) => !working.includes(n) && n !== ARCHIVED_FILE && n !== SOURCE_FILE), ...folders];

  if (!check && remove.length > 0) {
    const backupDir = backupFolder(sliceDir, base, slice);
    if (!backupDir) return { ok: false, errors: [`Nothing was deleted: ${sliceDir} is in no git repository, so the working files cannot be backed up.`] };
    try {
      backUp(sliceDir, backupDir, remove.map((file) => file.name));
    } catch (err) {
      return { ok: false, errors: [`Nothing was deleted: the backup to ${backupDir} failed: ${err.message}`] };
    }
  }

  const failures = [];
  if (!check) {
    for (const file of remove.filter((r) => !r.name.startsWith(`${DESIGNS_DIR}/`))) {
      try {
        fs.unlinkSync(path.join(sliceDir, file.name));
      } catch (err) {
        failures.push(`Could not delete ${file.name}: ${err.message}`);
      }
    }
    if (hasDesigns) {
      try {
        fs.rmSync(path.join(sliceDir, DESIGNS_DIR), { recursive: true });
      } catch (err) {
        failures.push(`Could not delete ${DESIGNS_DIR}/: ${err.message}`);
      }
    }
  }
  if (failures.length) return { ok: false, errors: failures };

  const verb = check ? 'would delete' : 'deleted';
  const lines = remove.map((file) => `${verb}: ${file.name} (${file.tracked ? 'tracked' : 'untracked'})`);
  if (remove.length === 0) lines.push('no working files present');
  for (const n of kept) lines.push(`kept: ${n} (not a working file)`);
  return { ok: true, check, remove, kept, text: lines.join('\n') };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
  const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (names.length !== 2 || flags.length > 1 || flags.some((x) => x !== '--check' && x !== '--restore')) {
    console.error('Usage: node remove-working-files.mjs <backlog> <slice> [--check | --restore]');
    process.exit(2);
  }
  let result;
  try {
    const options = { dataDir: dataDirOrThrow(), name: names[0], slice: names[1] };
    result = flags.includes('--restore') ? restoreWorkingFiles(options) : removeWorkingFiles({ ...options, check: flags.includes('--check') });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  if (!result.ok) {
    for (const e of result.errors) console.error(e);
    process.exit(1);
  }
  console.log(result.text);
}
