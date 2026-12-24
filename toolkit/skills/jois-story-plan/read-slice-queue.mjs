#!/usr/bin/env node
// Says where each planned slice stands for /jois-code:run-slices: its state, what it needs, its branch and starting point, the
// facts of the ready list and the order to run in. It reads git and writes nothing, and it does not fetch (the caller does).
// Usage:
//   node <skill folder>/read-slice-queue.mjs [<backlog> | <backlog>/<slice> ...] [--needs <slice>=<slice>,...] [--json]
// No name means every backlog. --needs adds what a slice needs (the order the user confirmed), may repeat, and an empty right side
// means "needs nothing". Planned slices are read from the default branch: origin's when there is one, else the local one.
// It exits 1 on an unknown name, git-ignored slices or a cycle, and 2 on a wrong call.
// Claude sessions come from `claude agents --json`; SLICE_QUEUE_CLAUDE names another program (a .js or .mjs file runs with node).
// The data folder is the .plans folder in the current folder (see lib/skill-support/resolve-data-dir.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { dataDirOrThrow, PLANS_DIR } from './lib/skill-support/resolve-data-dir.mjs';
import { readDependsOn } from './diagrams/document.js';
import * as queue from './diagrams/slice-queue.js';
import { ARCHIVED_DIR, listSlices, slicePath, slicePlaces } from './slice-folders.mjs';

export const BUILD_WORKTREE = '.trees/slice-queue';
const REASONS_DIR = '.scratch/slice-queue';
const SLICE_PATH = /^([^/]+)\/slices\/(?:archived\/)?([a-z0-9]+(?:-[a-z0-9]+)*)\/(?:tasks\.md|ARCHIVED\.md)$/;

// The key of the slice whose tasks.md or record a path of the data folder is, or null.
function keyOfPath(file) {
  const m = SLICE_PATH.exec(file);
  // slices/archived/tasks.md is no slice: "archived" is the folder of the moved ones.
  return m && m[2] !== ARCHIVED_DIR ? `${m[1]}/${m[2]}` : null;
}

const git = (cwd, args, input) => execFileSync('git', args, { cwd, input, maxBuffer: 256 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
const gitText = (cwd, args, input) => git(cwd, args, input).toString('utf8');
const readText = (file) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};

// A path in one form, so that a short name, either slash and, on Windows, either case compare equal.
function normal(p) {
  const resolved = path.resolve(p);
  let real;
  try {
    real = fs.realpathSync.native(resolved);
  } catch {
    // Not there: the nearest folder above that is, so that a short and a long Windows name still compare equal.
    const above = path.dirname(resolved);
    real = above === resolved ? resolved : path.join(normal(above), path.basename(resolved));
  }
  const slashed = real.replace(/\\/g, '/').replace(/\/$/, '');
  return process.platform === 'win32' ? slashed.toLowerCase() : slashed;
}
const under = (child, parent) => normal(child) === normal(parent) || normal(child).startsWith(`${normal(parent)}/`);

// The sessions of `claude agents --json`. A missing claude means no session; any other failure throws.
export function listClaudeSessions({ program = process.env.SLICE_QUEUE_CLAUDE || 'claude' } = {}) {
  const args = ['agents', '--json'];
  const run = (file, fileArgs) => execFileSync(file, fileArgs, { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  let out;
  try {
    out = /\.[cm]?js$/i.test(program) ? run(process.execPath, [program, ...args]) : run(program, args);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    if (process.platform !== 'win32' || program !== 'claude') return [];
    // An npm install of claude is a .cmd file, which only cmd.exe starts. The arguments are fixed.
    try {
      run('where.exe', ['claude']);
    } catch {
      return [];
    }
    out = run('cmd.exe', ['/d', '/c', 'claude', ...args]);
  }
  const list = JSON.parse(out);
  if (!Array.isArray(list)) throw new Error('claude agents --json did not print a list');
  return list;
}

// Every local branch and origin branch, in one git call.
function readRefs(cwd) {
  const format = ['%(refname)', '%(objectname)', '%(worktreepath)', '%(symref)', '%(contents:subject)'].join('%00');
  const branches = new Map();
  const remote = new Map();
  let originHead = null;
  for (const line of gitText(cwd, ['for-each-ref', `--format=${format}`, 'refs/heads', 'refs/remotes/origin']).split('\n').filter(Boolean)) {
    const [ref, tip, worktree, symref, subject] = line.split('\0');
    if (ref === 'refs/remotes/origin/HEAD') originHead = symref;
    else if (ref.startsWith('refs/heads/')) branches.set(ref.slice(11), { name: ref.slice(11), ref, tip, worktree, subject });
    else remote.set(ref, ref.slice('refs/remotes/origin/'.length));
  }
  return { branches, remote, originHead };
}

// The default branch -> { name: 'origin/main' | 'main', ref }, or null when there is none.
function defaultBranch({ branches, remote, originHead }) {
  for (const ref of [originHead, 'refs/remotes/origin/main', 'refs/remotes/origin/master']) {
    if (ref && remote.has(ref)) return { name: `origin/${remote.get(ref)}`, ref };
  }
  for (const name of ['main', 'master']) if (branches.has(name)) return { name, ref: `refs/heads/${name}` };
  return null;
}

// Many `<ref>:<path>` objects with two git calls -> { blobs: Map spec -> text, trees: Set of the specs that are folders }.
// A missing object is in neither.
function readObjects(cwd, specs) {
  const blobs = new Map();
  const trees = new Set();
  const found = { blobs, trees };
  if (specs.length === 0) return found;
  const shaOf = new Map();
  gitText(cwd, ['cat-file', '--batch-check'], `${specs.join('\n')}\n`).split('\n').forEach((line, i) => {
    const m = /^([0-9a-f]{40,}) (blob|tree) \d+$/.exec(line);
    if (m?.[2] === 'blob') shaOf.set(specs[i], m[1]);
    else if (m) trees.add(specs[i]);
  });
  const shas = [...new Set(shaOf.values())];
  if (shas.length === 0) return found;
  const out = git(cwd, ['cat-file', '--batch'], `${shas.join('\n')}\n`);
  const texts = new Map();
  let at = 0;
  for (const sha of shas) {
    const end = out.indexOf(10, at);
    const size = Number(out.toString('utf8', at, end).split(' ')[2]);
    texts.set(sha, out.toString('utf8', end + 1, end + 1 + size));
    at = end + 1 + size + 1;
  }
  for (const [spec, sha] of shaOf) blobs.set(spec, texts.get(sha));
  return found;
}

// The slices of the working folder -> [{ key, taskFiles: [the places whose tasks.md is there], twoCopies: boolean }].
function workingTreeSlices(dataDir) {
  let backlogs = [];
  try {
    backlogs = fs.readdirSync(dataDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
  return backlogs.flatMap((backlog) => {
    const root = path.join(dataDir, backlog, 'slices');
    return listSlices(root).map((slice) => {
      const { open, archived } = slicePlaces(root, slice);
      const moved = [[open, ''], [archived, `${ARCHIVED_DIR}/`]].filter(([dir]) => fs.existsSync(path.join(dir, 'tasks.md')));
      return {
        key: `${backlog}/${slice}`,
        taskFiles: moved.map(([, at]) => `${backlog}/slices/${at}${slice}/tasks.md`),
        twoCopies: !!slicePath(root, slice).error,
      };
    });
  });
}

function ignoredPaths(cwd, paths) {
  if (paths.length === 0) return [];
  try {
    return gitText(cwd, ['check-ignore', '-z', '--stdin'], `${paths.join('\0')}\0`).split('\0').filter(Boolean);
  } catch (err) {
    if (err.status === 1) return [];
    throw err;
  }
}

function readBuildWorktree(cwd, listSessions, warnings) {
  const trees = gitText(cwd, ['worktree', 'list', '--porcelain']).split(/\n\n+/).filter(Boolean)
    .map((block) => ({ path: /^worktree (.*)$/m.exec(block)[1], branch: /^branch refs\/heads\/(.*)$/m.exec(block)?.[1] ?? null }));
  const at = path.resolve(trees[0].path, BUILD_WORKTREE);
  const own = trees.find((t) => normal(t.path) === normal(at));
  let sessions = [];
  try {
    sessions = listSessions().filter((s) => s?.cwd && under(s.cwd, at)).map(({ id, sessionId, name, kind, state, cwd: folder }) => ({ id: id ?? sessionId, name, kind, state, cwd: folder }));
  } catch (err) {
    warnings.push(`The Claude sessions could not be listed, so a working session may be missed: ${err.message.split('\n')[0]}`);
  }
  let uncommitted = [];
  if (own && fs.existsSync(at)) {
    // .scratch holds the queue's own reason files; --no-optional-locks keeps git from rewriting the index.
    const status = gitText(at, ['--no-optional-locks', 'status', '--porcelain', '-z', '--untracked-files=all', '--no-renames', '--', '.', ':(exclude).scratch']);
    uncommitted = status.split('\0').filter(Boolean).map((entry) => entry.slice(3));
  }
  return { path: at, exists: !!own, branch: own?.branch ?? null, slice: null, uncommitted, working: sessions.some((s) => s.state === 'working'), sessions };
}

// `<slice>` or `<backlog>/<slice>` -> a key; a bare name is of the given backlog, or of the one backlog that has it.
function keyOf(name, backlog, known) {
  if (name.includes('/')) return name;
  if (backlog) return `${backlog}/${name}`;
  const matches = [...known].filter((key) => key.endsWith(`/${name}`));
  return matches.length === 1 ? matches[0] : null;
}

// -> the object that --json prints. `needs` is [{ slice, needs: [name] }] from --needs.
export function readSliceQueue({ cwd = process.cwd(), dataDir = dataDirOrThrow({ cwd }), names = [], needs = [], listSessions = listClaudeSessions } = {}) {
  const errors = [];
  const warnings = [];
  const fail = (kind, message) => errors.push({ kind, message });

  const prefix = gitText(cwd, ['rev-parse', '--show-prefix']).trim();
  const data = `${prefix}${PLANS_DIR}`;
  const refs = readRefs(cwd);
  const base = defaultBranch(refs);
  if (!base) {
    fail('no-default-branch', 'No default branch was found: there is no origin branch, no main and no master.');
    const buildWorktree = readBuildWorktree(cwd, listSessions, warnings);
    return { defaultBranch: null, dataFolder: data, buildWorktree, slices: [], order: [], readyStack: [], conflicts: [], overlaps: [], errors, warnings };
  }
  // The two folders a slice can have, as paths of the repository.
  const foldersOf = (key) => {
    const [backlog, slice] = key.split('/');
    return [`${data}/${backlog}/slices/${slice}`, `${data}/${backlog}/slices/${ARCHIVED_DIR}/${slice}`];
  };
  // Two copies are never chosen between: key -> where both folders are (branch names and working folders).
  const doubled = new Map();
  const reportDoubled = (key, where) => doubled.set(key, [...(doubled.get(key) ?? []), where]);

  // The slices of the default branch: with a task list, or reduced to their record.
  const known = new Set(gitText(cwd, ['ls-tree', '-r', '-z', '--name-only', '--full-tree', base.ref, '--', data]).split('\0')
    .map((file) => keyOfPath(file.slice(data.length + 1))).filter(Boolean));

  // Slices that only the working folder or another branch holds: their plans have not reached the default branch.
  const inWorkingFolder = workingTreeSlices(dataDir);
  for (const entry of inWorkingFolder.filter((e) => e.twoCopies)) reportDoubled(entry.key, 'the working folder');
  const taskFilesOf = new Map(inWorkingFolder.filter((e) => e.taskFiles.length && !known.has(e.key)).map((e) => [e.key, e.taskFiles]));
  const elsewhere = new Set(taskFilesOf.keys());
  // Only the files that are there are asked about: an older .gitignore block ignores the archived folder, where no plan is.
  const taskPaths = [...taskFilesOf.values()].flat().map((file) => `${data}/${file}`.slice(prefix.length));
  const ignored = ignoredPaths(cwd, taskPaths);
  if (ignored.length) fail('ignored', `The slices are git-ignored (${ignored.join(', ')}). They must be tracked in git, because the build worktree does not hold ignored files.`);
  const logged = gitText(cwd, ['log', '-z', '--name-only', '--format=', '--branches', '--not', base.ref, '--', `:(top)${data}`]);
  for (const file of logged.split('\0')) {
    const key = keyOfPath(file.trim().slice(data.length + 1));
    if (key && !known.has(key)) elsewhere.add(key);
  }

  // The names asked for.
  const sorted = (keys) => [...keys].sort();
  const requested = new Set();
  const asked = names.length ? names : [...new Set(sorted([...known, ...elsewhere]).map((key) => key.split('/')[0]))];
  for (const name of asked) {
    const matches = name.includes('/') ? [name].filter((key) => known.has(key) || elsewhere.has(key)) : sorted([...known, ...elsewhere]).filter((key) => key.startsWith(`${name}/`));
    if (matches.length === 0) fail('unknown', `There is no slice or backlog named "${name}".`);
    for (const key of matches) {
      if (known.has(key)) requested.add(key);
      else if (!ignored.length) fail('not-on-default', `${key} is not on ${base.name}: its plan must reach the default branch first.`);
    }
  }

  // What each branch holds, and what each slice's document says.
  const branches = [...refs.branches.values()];
  const refNames = new Map([[base.ref, base.name], ...branches.map((b) => [b.ref, b.name])]);
  const specs = [];
  // Each path is asked for in both folders, and each folder for itself, so that the number of git calls stays the same.
  const want = (ref, key, file) => specs.push(...foldersOf(key).map((folder) => `${ref}:${folder}/${file}`));
  for (const key of known) {
    const slice = key.split('/')[1];
    for (const ref of refNames.keys()) specs.push(...foldersOf(key).map((folder) => `${ref}:${folder}`));
    want(base.ref, key, `UC-${slice}.md`);
    for (const ref of refNames.keys()) {
      want(ref, key, 'tasks.md');
      want(ref, key, 'ARCHIVED.md');
    }
    const own = refs.branches.get(queue.featBranch(key));
    if (own) want(own.ref, key, 'decisions.md');
  }
  const { blobs, trees } = readObjects(cwd, specs);
  const heldFolders = (ref, key) => foldersOf(key).filter((folder) => trees.has(`${ref}:${folder}`));
  for (const key of known) {
    for (const [ref, name] of refNames) if (heldFolders(ref, key).length > 1) reportDoubled(key, name);
  }
  // A ref that holds both folders answers nothing about the slice.
  const read = (ref, key, file) => {
    const held = heldFolders(ref, key);
    return held.length === 1 ? blobs.get(`${ref}:${held[0]}/${file}`) ?? null : null;
  };
  const documentOf = (key) => read(base.ref, key, `UC-${key.split('/')[1]}.md`) ?? '';

  const added = new Map();
  for (const entry of needs) {
    const key = keyOf(entry.slice, null, known);
    if (!key || !known.has(key)) {
      fail('unknown', `--needs names "${entry.slice}", which is not one slice on ${base.name}.`);
      continue;
    }
    added.set(key, [...(added.get(key) ?? []), ...entry.needs.map((n) => keyOf(n, key.split('/')[0], known) ?? n)]);
  }
  const needsMap = new Map();
  for (const key of known) {
    const line = readDependsOn(documentOf(key));
    const written = (line ?? []).filter(Boolean).map((n) => keyOf(n, key.split('/')[0], known));
    needsMap.set(key, {
      source: added.has(key) ? '--needs' : line === null ? 'missing' : 'line',
      names: [...new Set([...written, ...(added.get(key) ?? [])])],
    });
  }

  const graph = new Map(gitText(cwd, ['log', '--format=%H %P', '--branches', '--not', base.ref]).split('\n').filter(Boolean)
    .map((line) => line.split(' ').filter(Boolean)).map(([sha, ...parents]) => [sha, parents]));
  const build = readBuildWorktree(cwd, listSessions, warnings);
  const buildSlices = [...known].filter((key) => queue.featBranch(key) === build.branch);
  build.slice = buildSlices.find((key) => requested.has(key)) ?? buildSlices[0] ?? null;

  // Which slices are merged or ready.
  const holdsRecord = (b, key) => read(b.ref, key, 'ARCHIVED.md') !== null && read(b.ref, key, 'tasks.md') === null;
  const merged = new Set([...known].filter((key) => holdsRecord(base, key)));
  const ready = new Map();
  const wipRecord = new Map();
  for (const key of known) {
    if (merged.has(key)) continue;
    const own = queue.featBranch(key);
    const holders = branches.filter((b) => holdsRecord(b, key));
    if (holders.some((b) => b.name === own && queue.isWip(b.subject))) {
      wipRecord.set(key, own);
      continue;
    }
    const lowest = queue.lowestHolder(holders.filter((b) => !queue.isWip(b.subject)), own, graph);
    if (lowest) ready.set(key, lowest);
  }

  // The needs of a merged or ready slice no longer order anything.
  const needsOf = (key) => (merged.has(key) || ready.has(key) ? [] : needsMap.get(key)?.names ?? []);
  const scope = new Set(requested);
  if (build.slice && build.uncommitted.length && !build.working) scope.add(build.slice);
  for (const key of scope) for (const need of needsMap.get(key)?.names ?? []) if (known.has(need) && !merged.has(key) && !ready.has(key)) scope.add(need);

  const cycle = queue.findCycle([...scope], needsOf);
  if (cycle) fail('cycle', `The "Depends on:" lines form a cycle: ${cycle.join(' needs ')}.`);

  // Another local branch that holds more ticked tasks than the default branch and feat/<slice> do -> { branch, ticked } or null.
  const tickedElsewhere = (key) => {
    const own = queue.featBranch(key);
    const tasksOn = (ref) => read(ref, key, 'tasks.md') ?? '';
    const ownRef = refs.branches.get(own)?.ref;
    const baseline = Math.max(queue.ticked(tasksOn(base.ref)), ownRef ? queue.ticked(tasksOn(ownRef)) : 0);
    for (const b of branches.filter((other) => other.name !== own)) {
      if (holdsRecord(b, key)) return { branch: b.name, ticked: 'all, it is archived there' };
      const count = queue.ticked(tasksOn(b.ref));
      if (count > baseline) return { branch: b.name, ticked: count };
    }
    return null;
  };

  const slices = new Map();
  for (const key of scope) {
    const [backlog, slice] = key.split('/');
    const own = refs.branches.get(queue.featBranch(key));
    const reasonFile = build.exists ? readText(path.join(build.path, REASONS_DIR, `${backlog}--${slice}.txt`)) : null; // written empty when the slice starts again
    let uncommittedAnswers = null;
    if (build.branch === queue.featBranch(key)) {
      const inBuild = slicePath(path.join(build.path, data, backlog, 'slices'), slice);
      if (inBuild.error) reportDoubled(key, 'the build worktree');
      else uncommittedAnswers = readText(path.join(inBuild.dir, 'decisions.md'));
    }
    const answers = queue.answeredQuestions(own && read(own.ref, key, 'decisions.md'), uncommittedAnswers);
    const openDecisions = merged.has(key) || ready.has(key) ? [] : queue.tbcDecisions(documentOf(key)).filter((d) => !queue.isAnswered(d, answers));
    const need = needsMap.get(key);
    const unmet = needsOf(key).filter((n) => !merged.has(n) && !ready.has(n));

    const state = queue.stateOf({
      merged: merged.has(key),
      readyBranch: ready.get(key)?.name,
      working: build.working && build.branch === queue.featBranch(key),
      checkedOutIn: own?.worktree && normal(own.worktree) !== normal(build.path) ? { branch: own.name, path: own.worktree } : null,
      moreTicked: tickedElsewhere(key),
      reasonFile: doubled.has(key) ? 'it has a folder in both places' : (reasonFile ?? '').trim(),
      wipRecord: wipRecord.get(key),
      unmet,
      needsMissing: need.source === 'missing',
      openDecisions: openDecisions.length,
    });
    slices.set(key, {
      name: key,
      backlog,
      slice,
      requested: requested.has(key),
      ...state,
      needs: need,
      branch: ready.get(key)?.name ?? queue.featBranch(key),
      branchExists: ready.has(key) || !!own,
      startFrom: null,
      missingFromBranch: [],
      uncommittedInBuildWorktree: build.slice === key && build.uncommitted.length > 0,
      openDecisions,
      preconditions: need.source === 'missing' && !merged.has(key) && !ready.has(key) ? queue.sectionLines(documentOf(key), '## Preconditions').join('\n').trim() : null,
      ready: null,
    });
  }

  // The order: what is lined up and can be reached by building the slices lined up before it.
  const isMet = (key) => merged.has(key) || ready.has(key);
  const resumed = build.slice && build.uncommitted.length && !build.working && slices.has(build.slice) && !isMet(build.slice) ? build.slice : null;
  const candidates = [...scope].filter((key) => (requested.has(key) || key === resumed) && !['merged', 'ready', 'being built', 'built elsewhere'].includes(slices.get(key).state));
  const order = cycle ? [] : queue.runOrder(queue.satisfiable(candidates, needsOf, isMet), needsOf, resumed);

  // Starting points.
  const conflicts = [];
  const tipOf = (name) => refs.branches.get(name)?.tip;
  const contains = (a, b) => {
    if (queue.allNeeds(a, (k) => needsMap.get(k)?.names ?? []).has(b)) return true;
    const top = tipOf(slices.get(a).branch);
    const low = tipOf(slices.get(b).branch);
    return !!top && !!low && (top === low || queue.reachable(graph, top).has(low) || !graph.has(low));
  };
  for (const key of order) {
    const entry = slices.get(key);
    const open = needsOf(key).filter((n) => !merged.has(n));
    const start = queue.startingNeed(open, contains);
    if (start.conflict) conflicts.push({ slice: key, needs: start.conflict });
    else entry.startFrom = start.from ? slices.get(start.from).branch : base.name;
    const own = tipOf(queue.featBranch(key));
    if (own) {
      const reach = queue.reachable(graph, own);
      entry.missingFromBranch = open.filter((n) => graph.has(tipOf(slices.get(n).branch)) && !reach.has(tipOf(slices.get(n).branch)));
    }
  }

  // The facts of each ready slice, and the ready branches, lowest first.
  const readyKeys = [...scope].filter((key) => ready.has(key));
  const readyNeeds = (key) => needsMap.get(key).names.filter((n) => ready.has(n));
  const height = new Map(readyKeys.map((key) => [key, queue.reachable(graph, ready.get(key).tip).size]));
  const stackCycle = queue.findCycle(readyKeys, readyNeeds);
  const byHeight = [...readyKeys].sort((a, b) => height.get(a) - height.get(b));
  const stacked = stackCycle ? byHeight : queue.runOrder(byHeight, readyNeeds);
  // The nearest ready branch below this one; after a lower branch moved, the branch of a needed slice; else the default branch.
  const baseOf = (key) => {
    const { name, tip } = ready.get(key);
    const reach = queue.reachable(graph, tip);
    const below = stacked.map((k) => ready.get(k)).filter((b) => b.tip !== tip && reach.has(b.tip))
      .sort((a, b) => queue.reachable(graph, a.tip).size - queue.reachable(graph, b.tip).size);
    const needed = readyNeeds(key).map((k) => ready.get(k)).filter((b) => b.name !== name);
    return (below.at(-1) ?? needed.at(-1))?.name ?? base.name;
  };
  for (const key of readyKeys) {
    const branch = ready.get(key);
    const record = queue.parseArchived(read(branch.ref, key, 'ARCHIVED.md'));
    let movedAfterTest = null;
    if (record.testedCommit) {
      try {
        git(cwd, ['merge-base', '--is-ancestor', record.testedCommit, branch.tip]);
        movedAfterTest = false;
      } catch {
        movedAfterTest = true;
      }
    }
    slices.get(key).ready = { base: baseOf(key), ...record, movedAfterTest };
  }

  // Two copies stop the run only for a slice it touches: one asked for, one in the build worktree, or one that these need,
  // merged and ready needs included.
  const touched = new Set([...scope, build.slice].filter(Boolean));
  for (const key of touched) for (const need of needsMap.get(key)?.names ?? []) if (known.has(need)) touched.add(need);
  for (const [key, where] of doubled) {
    const message = `${key} has a folder in both places, ${foldersOf(key).join(' and ')}, on: ${where.join(', ')}. Keep one of them.`;
    if (touched.has(key)) fail('two-copies', message);
    else warnings.push(message);
  }

  const branchNames = new Map();
  for (const key of order) branchNames.set(queue.featBranch(key), [...(branchNames.get(queue.featBranch(key)) ?? []), key]);
  for (const [branch, keys] of branchNames) if (keys.length > 1) fail('same-branch', `${keys.join(' and ')} would both be built on ${branch}; run them one run at a time.`);

  return {
    defaultBranch: base.name,
    dataFolder: data,
    buildWorktree: build,
    slices: [...slices.values()],
    order: errors.some((e) => e.kind !== 'not-on-default') ? [] : order,
    readyStack: [...new Set(stacked.map((key) => ready.get(key).name))],
    conflicts,
    overlaps: queue.overlaps(order, (key) => read(base.ref, key, 'tasks.md') ?? '', needsOf),
    errors,
    warnings,
  };
}

const ARCHIVE_CHOICE = 'archive:';

export function formatQueue(result) {
  const lines = [`default branch: ${result.defaultBranch ?? 'not found'}`, `build worktree: ${result.buildWorktree.path}${result.buildWorktree.exists ? ` (${result.buildWorktree.branch ?? 'no branch'})` : ' (not created)'}`];
  if (result.buildWorktree.working) lines.push('a session is working in the build worktree');
  if (result.buildWorktree.uncommitted.length) lines.push(`uncommitted in the build worktree: ${result.buildWorktree.uncommitted.join(', ')}`);
  for (const s of result.slices) {
    lines.push('', `${s.name}: ${s.state}${s.reason ? ` - ${s.reason}` : ''}${s.requested ? '' : ' (needed, not asked for)'}`);
    lines.push(`  needs: ${s.needs.names.join(', ') || 'none'} (${s.needs.source})`);
    lines.push(`  branch: ${s.branch}${s.branchExists ? '' : ' (new)'}${s.startFrom ? `, starts from ${s.startFrom}` : ''}`);
    if (s.missingFromBranch.length) lines.push(`  the branch lacks the commits of: ${s.missingFromBranch.join(', ')}`);
    for (const d of s.openDecisions) lines.push(`  open: ${d.id ? `${d.id} ` : ''}${d.text}`);
    if (s.preconditions !== null) lines.push('  preconditions:', ...s.preconditions.split('\n').map((l) => `    ${l}`));
    if (s.ready) {
      lines.push(`  base: ${s.ready.base}`);
      lines.push(`  tested commit: ${s.ready.testedCommit ?? 'not recorded'}${s.ready.movedAfterTest ? ' (tested before the branch moved)' : ''}`);
      lines.push(`  validation: ${s.ready.validation ? `${s.ready.validation.run} run, ${s.ready.validation.claims}` : 'not recorded'}`);
      for (const limit of s.ready.knownLimits) lines.push(`  known limit: ${limit}`);
      // Archive's own bookkeeping lines are only counted: a record holds dozens of them.
      const choices = s.ready.decisions.filter((d) => d.startsWith(ARCHIVE_CHOICE));
      for (const decision of s.ready.decisions.filter((d) => !d.startsWith(ARCHIVE_CHOICE))) lines.push(`  decided without review: ${decision}`);
      if (choices.length) lines.push(`  archive choices: ${choices.length} (see ARCHIVED.md)`);
    }
  }
  lines.push('', `run order: ${result.order.join(', ') || 'nothing to start'}`);
  if (result.readyStack.length) lines.push(`ready branches, lowest first: ${result.readyStack.join(' ')}`);
  for (const c of result.conflicts) lines.push(`no one branch holds what ${c.slice} needs; add a "Depends on" between: ${c.needs.join(', ')}`);
  for (const o of result.overlaps) lines.push(`${o.slices.join(' and ')} name the same files: ${o.paths.join(', ')}`);
  for (const w of result.warnings) lines.push(`warning: ${w}`);
  for (const e of result.errors) lines.push(`error: ${e.message}`);
  return lines.join('\n');
}

const USAGE = 'Usage: node read-slice-queue.mjs [<backlog> | <backlog>/<slice> ...] [--needs <slice>=<slice>,...] [--json]';

export function parseArgs(args) {
  const out = { names: [], needs: [], json: false };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--json') out.json = true;
    else if (args[i] === '--needs') {
      const m = /^([^=]+)=(.*)$/.exec(args[++i] ?? '');
      if (!m) return null;
      out.needs.push({ slice: m[1].trim(), needs: m[2].split(',').map((n) => n.trim()).filter(Boolean) });
    } else if (args[i].startsWith('--')) return null;
    else out.names.push(args[i]);
  }
  return out;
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
    result = readSliceQueue(args);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  console.log(args.json ? JSON.stringify(result, null, 2) : formatQueue(result));
  process.exitCode = result.errors.some((e) => e.kind !== 'not-on-default') ? 1 : 0;
}
