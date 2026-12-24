#!/usr/bin/env node
// Moves reduced slices (ARCHIVED.md with no working file) from slices/<slice>/ to slices/archived/<slice>/, so that slices/
// lists only open work. Usage:
//   node <skill folder>/move-archived-slices.mjs <backlog> [<slice>] [--check]
// With a slice it moves that one (/jois-code:archive runs it so); without one it moves every reduced slice of the backlog.
// A slice stays where it is, with its reason, when it is not reduced, when the target holds a file, or when git would ignore
// at the new place a file it does not ignore now. It prints `moved: <from> -> <to>` or `stays: <slice>: <reason>` (`would
// move:` with --check, which changes nothing). It exits 0 when each slice was moved or left for a stated reason, 1 on an
// error and 2 on a wrong call. It never stages or commits.
// The data folder is the .plans folder in the current folder (see lib/skill-support/resolve-data-dir.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { diagramsFolder, DESIGNS_DIR, SOURCE_FILE } from './read-diagrams.mjs';
import { ARCHIVED_DIR, slicePath, slicePlaces, listSlices, filesUnder, blockedTarget, moveSlice } from './slice-folders.mjs';
import { ARCHIVED_FILE, workingFiles } from './remove-working-files.mjs';
import { dataDirOrThrow } from './lib/skill-support/resolve-data-dir.mjs';
import { shown } from './lib/skill-support/paths.mjs';

// LC_ALL keeps git's messages in English, which the test for "no repository" reads.
const git = (cwd, args, input) => spawnSync('git', args, { cwd, input, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
const gitError = (cwd, r) => new Error(`git failed in ${cwd}: ${r.error?.message ?? r.stderr.trim()}`);

function inWorkTree(dir) {
  const r = git(dir, ['rev-parse', '--is-inside-work-tree']);
  if (r.status === 0) return r.stdout.trim() === 'true';
  if (/not a git repository/.test(r.stderr ?? '')) return false;
  throw gitError(dir, r);
}

// The paths git ignores, of those given. A tracked file is never reported.
function ignoredOf(cwd, paths) {
  if (paths.length === 0) return new Set();
  const r = git(cwd, ['check-ignore', '-z', '--stdin'], paths.map((p) => `${p}\0`).join(''));
  if (r.status !== 0 && r.status !== 1) throw gitError(cwd, r); // 1 says that none is ignored
  return new Set(r.stdout.split('\0').filter(Boolean));
}

// The files of a slice that git shows now and would ignore after the move, relative to the slice folder.
function newlyHidden(slicesRoot, slice) {
  if (!inWorkTree(slicesRoot)) return [];
  // git runs in slices/, so each path starts with the slice's name, or with archived/ and its name.
  const files = filesUnder(path.join(slicesRoot, slice)).sort().map((f) => `${slice}/${f}`);
  const ignoredNow = ignoredOf(slicesRoot, files);
  const shownNow = files.filter((f) => !ignoredNow.has(f));
  const ignoredThen = ignoredOf(slicesRoot, shownNow.map((f) => `${ARCHIVED_DIR}/${f}`));
  return shownNow.filter((f) => ignoredThen.has(`${ARCHIVED_DIR}/${f}`)).map((f) => f.slice(slice.length + 1));
}

const isRecord = (sliceDir) => fs.lstatSync(path.join(sliceDir, ARCHIVED_FILE), { throwIfNoEntry: false })?.isFile() ?? false;

// Why a slice in slices/<slice>/ is not moved, or null.
function reasonToStay(slicesRoot, slice) {
  const { open, archived } = slicePlaces(slicesRoot, slice);
  if (!isRecord(open)) return `it is not archived: there is no ${ARCHIVED_FILE}`;
  const left = workingFiles(slice).filter((name) => fs.existsSync(path.join(open, name)));
  if (fs.existsSync(path.join(open, DESIGNS_DIR))) left.push(`${DESIGNS_DIR}/`);
  if (left.length) return `it is not reduced to its record: it still holds ${left.join(', ')}`;
  const blocked = blockedTarget(archived);
  if (blocked) return blocked;
  const hidden = newlyHidden(slicesRoot, slice);
  if (hidden.length) return `git would ignore ${hidden.join(', ')} in slices/${ARCHIVED_DIR}/${slice}/. Run print-gitignore.mjs and add its block to .gitignore`;
  return null;
}

// -> { moved: { slice, from, to } } | { stays: reason } | { errors }
function moveOne({ slicesRoot, slice, check }) {
  try {
    const reason = reasonToStay(slicesRoot, slice);
    if (reason) return { stays: reason };
    if (check) {
      const { open, archived } = slicePlaces(slicesRoot, slice);
      return { moved: { slice, from: open, to: archived } };
    }
    const move = moveSlice(slicesRoot, slice, 'archived');
    return move.ok ? { moved: { slice, from: move.from, to: move.to } } : { errors: move.errors };
  } catch (err) {
    return { errors: [`${slice} was not moved: ${err.message}`] };
  }
}

// The one slice the caller named -> { ok: true, outcome } | { ok: false, errors }.
function namedSlice({ slicesRoot, slice, check }) {
  const found = slicePath(slicesRoot, slice);
  if (!found) return { ok: false, errors: [`The slice name "${slice}" must be a lowercase slug (letters, digits and hyphens).`] };
  if (found.error) return { ok: false, errors: [found.error] };
  if (!fs.existsSync(found.dir)) return { ok: false, errors: [`There is no slice "${slice}". Slices: ${listSlices(slicesRoot).join(', ') || 'none yet'}.`] };
  if (found.dir === slicePlaces(slicesRoot, slice).archived) return { ok: true, outcome: { slice, stays: `it is already in slices/${ARCHIVED_DIR}/` } };
  return { ok: true, outcome: { slice, ...moveOne({ slicesRoot, slice, check }) } };
}

// Every slice of the backlog -> { outcomes, open }. An open slice is only counted, and a moved one is left out.
function everySlice({ slicesRoot, check }) {
  const outcomes = [];
  let open = 0;
  for (const slice of listSlices(slicesRoot)) {
    const found = slicePath(slicesRoot, slice);
    if (found.error) outcomes.push({ slice, stays: found.error });
    else if (found.dir === slicePlaces(slicesRoot, slice).archived) continue;
    else if (!isRecord(found.dir)) open += 1;
    else outcomes.push({ slice, ...moveOne({ slicesRoot, slice, check }) });
  }
  return { outcomes, open };
}

const openLine = (open) => `${open} slice${open === 1 ? ' is' : 's are'} open`;

// -> { ok, check, moved: [{ slice, from, to }], stays: [{ slice, reason }], open, errors, text }. `from` and `to` are
// absolute; `text` names them relative to the data folder. `ok` is false when a slice could not be handled; the others are
// still moved and listed.
export function moveArchivedSlices({ dataDir = dataDirOrThrow(), name, slice, check = false }) {
  const failed = (errors) => ({ ok: false, check, moved: [], stays: [], open: 0, errors, text: '' });
  const f = diagramsFolder({ dataDir, name });
  if (!f.ok) return failed(f.errors);
  if (!fs.existsSync(f.backlogDir)) return failed([`There is no backlog ${f.base}: ${f.backlogDir} was not found.`]);
  // A slice of an earlier version may be named like the folder that the moved slices go to.
  const reserved = path.join(f.dir, ARCHIVED_DIR);
  if ([SOURCE_FILE, 'tasks.md'].some((file) => fs.existsSync(path.join(reserved, file)))) {
    return failed([`Nothing was moved: ${reserved} is itself a slice, and that name is reserved for the archived slices. Rename that slice first.`]);
  }

  let outcomes;
  let open = 0;
  if (slice === undefined) ({ outcomes, open } = everySlice({ slicesRoot: f.dir, check }));
  else {
    const named = namedSlice({ slicesRoot: f.dir, slice, check });
    if (!named.ok) return failed(named.errors);
    outcomes = [named.outcome];
  }

  const moved = outcomes.flatMap((o) => (o.moved ? [o.moved] : []));
  const stays = outcomes.flatMap((o) => (o.stays ? [{ slice: o.slice, reason: o.stays }] : []));
  const errors = outcomes.flatMap((o) => o.errors ?? []);
  const verb = check ? 'would move' : 'moved';
  const lines = [
    ...moved.map((m) => `${verb}: ${shown(dataDir, m.from)} -> ${shown(dataDir, m.to)}`),
    ...stays.map((s) => `stays: ${s.slice}: ${s.reason}`),
    ...(open ? [openLine(open)] : []),
    ...(outcomes.length === 0 ? ['nothing to move'] : []),
  ];
  return { ok: errors.length === 0, check, moved, stays, open, errors, text: lines.join('\n') };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
  const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (names.length < 1 || names.length > 2 || flags.some((x) => x !== '--check')) {
    console.error('Usage: node move-archived-slices.mjs <backlog> [<slice>] [--check]');
    process.exit(2);
  }
  let result;
  try {
    result = moveArchivedSlices({ dataDir: dataDirOrThrow(), name: names[0], slice: names[1], check: flags.includes('--check') });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  if (result.text) console.log(result.text);
  for (const e of result.errors) console.error(e);
  process.exitCode = result.ok ? 0 : 1;
}
