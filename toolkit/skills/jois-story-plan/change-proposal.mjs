#!/usr/bin/env node
// Brings the proposal of an OpenSpec change to its branch and removes the user's copy, for /jois-code:run-changes. It touches
// only openspec/changes/<name>/. Usage, from the folder that holds openspec/:
//   node <skill folder>/change-proposal.mjs copy <name> --to <folder>
//   node <skill folder>/change-proposal.mjs remove <name> --commit <hash>
// copy writes the files that git does not ignore, tracked or not, into <folder>/openspec/changes/<name>/, where <folder> is the
// matching folder of another worktree of this repository. It leaves a target file that is the same, so it finishes a copy that
// was interrupted, and copies nothing when a target file differs or the source holds a link.
// remove deletes the folder only when every file in it is untracked, not staged, not ignored, no link and the same as in the
// commit (line endings aside), and it holds every file of the commit. Otherwise it deletes nothing and names each path.
// It exits 0 when done, 1 when it refuses and 2 on a wrong call.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, gitText, normal, listFiles, ignoredPaths, compareWithCommit } from './queue-git.mjs';
import { isName } from './read-change-queue.mjs';

const HASH = /^[0-9a-f]{7,64}$/i;

const refuse = (text) => ({ ok: false, text });
const done = (text) => ({ ok: true, text });
const lstat = (file) => fs.lstatSync(file, { throwIfNoEntry: false });
const nulList = (cwd, args) => gitText(cwd, ['--literal-pathspecs', ...args]).split('\0').filter(Boolean);

// openspec, openspec/changes and the change folder below `root` -> the first that is a link or no folder, else null. One that
// is not there is fine.
function badFolder(root, name) {
  let at = root;
  for (const part of ['openspec', 'changes', name]) {
    at = path.join(at, part);
    const stat = lstat(at);
    if (!stat) return null;
    if (!stat.isDirectory()) return `${at} is ${stat.isSymbolicLink() ? 'a link' : 'not a folder'}`;
  }
  return null;
}

// Whether the change folder is there under exactly this name, which a case-insensitive disk does not say by itself.
const hasFolder = (cwd, name) => !!lstat(path.join(cwd, 'openspec', 'changes', name)) && fs.readdirSync(path.join(cwd, 'openspec', 'changes')).includes(name);

const repository = (folder) => {
  const [common, top] = gitText(folder, ['rev-parse', '--git-common-dir', '--show-toplevel']).split('\n');
  return { common: normal(path.resolve(folder, common)), top: normal(top) };
};

// Why `target` cannot take the copy, or null.
function badTarget(cwd, target) {
  // The folder may not be there yet, so the nearest one above it says which worktree it is in.
  let near = target;
  while (!lstat(near)) near = path.dirname(near);
  let there;
  try {
    there = repository(near);
  } catch {
    return `${target} is not in a worktree of this repository`;
  }
  const here = repository(cwd);
  if (there.common !== here.common) return `${target} is not in a worktree of this repository`;
  if (there.top === here.top) return `${target} is in your own checkout`;
  const prefix = gitText(cwd, ['rev-parse', '--show-prefix']).trim();
  if (normal(target) !== normal(path.join(there.top, prefix))) return `${target} is not the folder of the other worktree that matches this one`;
  return null;
}

export function copyProposal({ cwd = process.cwd(), name, to }) {
  if (!isName(name)) return refuse(`Nothing was copied: "${name}" is not a change name.`);
  const folder = `openspec/changes/${name}`;
  const bad = badFolder(cwd, name);
  if (bad) return refuse(`Nothing was copied: ${bad}.`);
  if (!hasFolder(cwd, name)) return refuse(`Nothing was copied: there is no folder ${folder}.`);
  const links = listFiles(path.join(cwd, folder)).filter((f) => f.isLink);
  if (links.length) return refuse(`Nothing was copied, ${folder} holds links:\n${links.map((f) => `${folder}/${f.file}`).join('\n')}`);
  const target = path.resolve(cwd, to);
  const wrong = badTarget(cwd, target) ?? badFolder(target, name);
  if (wrong) return refuse(`Nothing was copied: ${wrong}.`);

  const files = nulList(cwd, ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', folder])
    .filter((file, i, all) => all.indexOf(file) === i && lstat(path.join(cwd, file)));
  if (files.length === 0) return refuse(`Nothing was copied: ${folder} holds no file that git does not ignore.`);
  const nested = files.filter((file) => !lstat(path.join(cwd, file)).isFile());
  if (nested.length) return refuse(`Nothing was copied, these are repositories of their own:\n${nested.join('\n')}`);
  if (lstat(path.join(target, folder))) {
    const targetLinks = listFiles(path.join(target, folder)).filter((f) => f.isLink);
    if (targetLinks.length) return refuse(`Nothing was copied, the target holds links:\n${targetLinks.map((f) => `${folder}/${f.file}`).join('\n')}`);
  }

  // Every target is checked before the first is written.
  const missing = [];
  const differing = [];
  for (const file of files) {
    const stat = lstat(path.join(target, file));
    if (!stat) missing.push(file);
    else if (!stat.isFile() || !fs.readFileSync(path.join(target, file)).equals(fs.readFileSync(path.join(cwd, file)))) differing.push(file);
  }
  if (differing.length) return refuse(`Nothing was copied, the target holds other files:\n${differing.join('\n')}`);

  // Each file is written in the target worktree's git folder and renamed, so an interrupted copy leaves no half file.
  let near = target;
  while (!lstat(near)) near = path.dirname(near);
  const partial = path.join(path.resolve(near, gitText(near, ['rev-parse', '--git-dir']).trim()), 'change-proposal.partial');
  for (const file of missing) {
    fs.mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
    fs.copyFileSync(path.join(cwd, file), partial);
    fs.renameSync(partial, path.join(target, file));
  }
  return done(`Copied ${missing.length} of ${files.length} files of ${folder} to ${target}${missing.length < files.length ? '; the others were there already' : ''}.`);
}

// Every folder below `folder`, the deepest first.
const foldersBelow = (folder) => fs.readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory())
  .flatMap((e) => [...foldersBelow(path.join(folder, e.name)), path.join(folder, e.name)]);

export function removeProposal({ cwd = process.cwd(), name, commit }) {
  if (!isName(name)) return refuse(`Nothing was removed: "${name}" is not a change name.`);
  if (!HASH.test(commit ?? '')) return refuse(`Nothing was removed: "${commit}" is not a commit hash.`);
  const folder = `openspec/changes/${name}`;
  const bad = badFolder(cwd, name);
  if (bad) return refuse(`Nothing was removed: ${bad}.`);
  if (!lstat(path.join(cwd, folder))) return done(`${folder} is already gone.`);
  if (!hasFolder(cwd, name)) return refuse(`Nothing was removed: there is no folder named exactly ${name} in openspec/changes.`);
  const prefix = gitText(cwd, ['rev-parse', '--show-prefix']).trim();
  try {
    git(cwd, ['rev-parse', '--verify', '--quiet', `${commit}^{commit}`]);
  } catch {
    return refuse(`Nothing was removed: there is no commit ${commit}.`);
  }
  if (nulList(cwd, ['ls-tree', '-r', '-z', '--name-only', commit, '--', folder]).length === 0) return refuse(`Nothing was removed: the commit ${commit} does not hold ${folder}.`);

  const reasons = new Map();
  const add = (file, reason) => reasons.set(file, reasons.get(file) ?? reason);
  // What the index or HEAD holds is the user's, whether or not it is on disk. --relative prints paths from the current folder.
  for (const file of nulList(cwd, ['diff', '--cached', '--name-only', '--no-renames', '--relative', '-z', '--', folder])) add(file, 'is staged');
  for (const file of nulList(cwd, ['ls-files', '-z', '--', folder])) add(file, 'is tracked');

  const { edited, extra, links, missing } = compareWithCommit(cwd, commit, `${prefix}${folder}`, folder);
  for (const file of links) add(`${folder}/${file}`, 'is a link');
  const files = listFiles(path.join(cwd, folder)).map((f) => `${folder}/${f.file}`);
  for (const file of ignoredPaths(cwd, files.filter((f) => !reasons.has(f)))) add(file, 'is ignored by git');
  for (const file of edited) add(`${folder}/${file}`, 'differs from the commit');
  for (const file of extra) add(`${folder}/${file}`, 'is not in the commit');
  for (const file of missing) add(`${folder}/${file}`, 'is in the commit and not in the folder');
  if (reasons.size) return refuse(`Nothing was removed:\n${[...reasons].sort().map(([file, reason]) => `${file} ${reason}`).join('\n')}`);

  // Exactly the checked files, then the folders that are empty. rmdir refuses a folder that is not.
  const root = path.join(cwd, folder);
  const folders = [...foldersBelow(root), root];
  for (const file of files) fs.unlinkSync(path.join(cwd, file));
  for (const at of folders) fs.rmdirSync(at);
  return done(`Removed ${folder} (${files.length} files), the same as in ${commit}.`);
}

const USAGE = 'Usage: node change-proposal.mjs copy <name> --to <folder> | remove <name> --commit <hash>';

export function parseArgs(args) {
  const [action, name, flag, value, ...rest] = args;
  const expected = { copy: '--to', remove: '--commit' }[action];
  if (!expected || !name || flag !== expected || !value || rest.length) return null;
  return action === 'copy' ? { action, name, to: value } : { action, name, commit: value };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error(USAGE);
    process.exit(2);
  }
  let result;
  try {
    result = args.action === 'copy' ? copyProposal(args) : removeProposal(args);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  console.log(result.text);
  process.exitCode = result.ok ? 0 : 1;
}
