#!/usr/bin/env node
// Says where each OpenSpec change stands for /jois-code:run-changes: its state, what it needs, its branch and starting point,
// the facts of the check message and of the ready list, and the order to run in. It reads git and writes nothing, and it does
// not fetch (the caller does).
// Usage:
//   node <skill folder>/read-change-queue.mjs [<name> ...] [--json]
// No name means every change that is active in the current folder, on the default branch or held by its feat/<name> branch,
// and not merged. onStart says that a change without its own branch is already on its starting point. The openspec folder is the one in the current folder. It exits 1 on an error that stops and 2 on a wrong call.
// Claude sessions come from `claude agents --json`; SLICE_QUEUE_CLAUDE names another program (a .js or .mjs file runs with node).

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { dependsOnLines } from './diagrams/document.js';
import * as queue from './diagrams/slice-queue.js';
import { gitText, readText, normal, listClaudeSessions, readRefs, defaultBranch, readObjects, readTreeEntries, readBuildWorktree, compareWithCommit } from './queue-git.mjs';

const REASONS_DIR = '.scratch/change-queue';
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ARCHIVE_FOLDER = /^\d{4}-\d{2}-\d{2}-(.+)$/;
const FEAT = 'feat/';
// A change in one of these states is not started by this run.
const NOT_STARTED = ['merged', 'ready', 'being built', 'built elsewhere'];

// "archive" is the folder of the archived changes, so it names no change.
export const isName = (name) => NAME.test(name) && name !== 'archive';

// The changes a proposal says it needs: every name of every line that starts with "Depends on:".
export function neededChanges(proposal) {
  const lines = String(proposal ?? '').split(/\r?\n/).filter((line) => line.startsWith('Depends on:'));
  return [...new Set(dependsOnLines(lines.join('\n')).flatMap((line) => line.names).filter(Boolean))];
}

// Pairs of changes where neither needs the other and both hold a delta spec for one capability.
export function sharedCapabilities(names, capabilitiesOf, needsOf) {
  const found = [];
  names.forEach((a, i) => {
    for (const b of names.slice(i + 1)) {
      if (queue.allNeeds(a, needsOf).has(b) || queue.allNeeds(b, needsOf).has(a)) continue;
      const capabilities = capabilitiesOf(a).filter((c) => capabilitiesOf(b).includes(c)).sort();
      if (capabilities.length) found.push({ changes: [a, b], capabilities });
    }
  });
  return found;
}

const isFolder = (folder) => fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory() ?? false;

function listFolders(folder) {
  if (!isFolder(folder)) return [];
  return fs.readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
}

// The files of the user's copy that the branch does not hold in the same form -> paths below the change folder.
function differingFiles(cwd, ref, branchFolder, copyFolder) {
  const { edited, extra, links } = compareWithCommit(cwd, ref, branchFolder, copyFolder);
  return [...edited, ...extra, ...links].sort();
}

// The user's checkout: what the build does not contain.
function readUserCheckout(cwd, baseRef, changesFolder) {
  const status = gitText(cwd, ['--no-optional-locks', 'status', '--porcelain', '-z', '--untracked-files=all', '--no-renames']);
  return {
    branch: gitText(cwd, ['branch', '--show-current']).trim() || null,
    uncommitted: status.split('\0').filter(Boolean).map((entry) => entry.slice(3)).filter((file) => !file.startsWith(`${changesFolder}/`)),
    commitsNotOnDefault: Number(gitText(cwd, ['rev-list', '--count', `${baseRef}..HEAD`]).trim()),
  };
}

// The commits that the default branch lacks, newest first -> Map sha -> { parents, short, subject }.
function readCommits(cwd, baseRef) {
  const out = gitText(cwd, ['log', '--topo-order', '--format=%H%x00%h%x00%P%x00%s', '--branches', '--not', baseRef]);
  return new Map(out.split('\n').filter(Boolean).map((line) => {
    const [sha, short, parents, subject] = line.split('\0');
    return [sha, { short, subject, parents: parents.split(' ').filter(Boolean) }];
  }));
}

// -> the object that --json prints.
export function readChangeQueue({ cwd = process.cwd(), names = [], listSessions = listClaudeSessions } = {}) {
  const errors = [];
  const warnings = [];
  const fail = (kind, message) => errors.push({ kind, message });

  const prefix = gitText(cwd, ['rev-parse', '--show-prefix']).trim();
  const openspecFolder = `${prefix}openspec`;
  const changesFolder = `${openspecFolder}/changes`;
  const refs = readRefs(cwd);
  const base = defaultBranch(refs);
  const build = readBuildWorktree(cwd, listSessions, warnings);
  // The build worktree is shared with the slice queue, which names what it builds differently.
  delete build.slice;
  build.change = null;
  if (!base) {
    fail('no-default-branch', 'No default branch was found: there is no origin branch, no main and no master.');
    return { defaultBranch: null, openspecFolder, buildWorktree: build, changes: [], order: [], readyStack: [], sharedCapabilities: [], userCheckout: null, errors, warnings };
  }

  // What the current folder, the default branch and each feat/<name> branch hold.
  const workingChanges = path.join(cwd, 'openspec', 'changes');
  const inWorkingFolder = new Set(listFolders(workingChanges).filter(isName));
  const ownBranches = new Map([...refs.branches.values()]
    .filter((b) => b.name.startsWith(FEAT) && isName(b.name.slice(FEAT.length)))
    .map((b) => [b.name.slice(FEAT.length), b]));
  const trees = readTreeEntries(cwd, [base.ref, ...[...ownBranches.values()].map((b) => b.ref)]
    .flatMap((ref) => [`${ref}:${changesFolder}`, `${ref}:${changesFolder}/archive`]));
  const foldersIn = (spec) => (trees.get(spec) ?? []).filter((e) => e.isFolder).map((e) => e.name);
  const archivedOn = (ref, name) => {
    const folder = foldersIn(`${ref}:${changesFolder}/archive`).filter((f) => ARCHIVE_FOLDER.exec(f)?.[1] === name).sort().at(-1);
    return folder ? `${changesFolder}/archive/${folder}` : null;
  };
  const activeOnBranch = (name) => ownBranches.has(name) && foldersIn(`${ownBranches.get(name).ref}:${changesFolder}`).includes(name);
  const onDefault = new Set(foldersIn(`${base.ref}:${changesFolder}`).filter(isName));
  const archivedOnBranch = (name) => (ownBranches.has(name) ? archivedOn(ownBranches.get(name).ref, name) : null);
  // The change's folder on its own branch, archived or active, else null.
  const branchFolder = (name) => archivedOnBranch(name) ?? (activeOnBranch(name) ? `${changesFolder}/${name}` : null);
  const isMerged = (name) => isName(name) && !!archivedOn(base.ref, name);
  const exists = (name) => inWorkingFolder.has(name) || onDefault.has(name) || isMerged(name) || (isName(name) && !!branchFolder(name));

  const known = new Set([...inWorkingFolder, ...onDefault, ...[...ownBranches.keys()].filter(branchFolder)]);
  const isReady = (name) => !isMerged(name) && !!archivedOnBranch(name) && !queue.isWip(ownBranches.get(name).subject);
  const isMet = (name) => isMerged(name) || isReady(name);

  // Each proposal is read from the change's branch when it holds the change, else from the default branch, which the change
  // then starts with, else from the current folder.
  const unmerged = [...known].filter((name) => !isMerged(name));
  const onBranchSpec = (name, file) => `${ownBranches.get(name).ref}:${branchFolder(name)}/${file}`;
  const onDefaultSpec = (name) => `${base.ref}:${changesFolder}/${name}/proposal.md`;
  const { blobs } = readObjects(cwd, [
    ...unmerged.filter(branchFolder).flatMap((name) => [onBranchSpec(name, 'proposal.md'), onBranchSpec(name, 'decisions.md')]),
    ...unmerged.filter((name) => onDefault.has(name)).map(onDefaultSpec),
  ]);
  const proposalOf = (name) => {
    if (branchFolder(name)) return blobs.get(onBranchSpec(name, 'proposal.md'));
    if (onDefault.has(name)) return blobs.get(onDefaultSpec(name));
    return readText(path.join(workingChanges, name, 'proposal.md'));
  };
  const needs = new Map(unmerged.map((name) => [name, neededChanges(proposalOf(name))]));
  const needsOfLine = (name) => needs.get(name) ?? [];
  // The needs of a merged or ready change no longer order anything.
  const needsOf = (name) => (isMet(name) ? [] : needsOfLine(name));

  const requested = new Set();
  if (names.length) {
    for (const name of names) {
      if (isName(name) && exists(name)) requested.add(name);
      else fail('unknown', `There is no change named "${name}".`);
    }
  } else {
    for (const name of [...known].sort()) if (!isMerged(name)) requested.add(name);
  }
  const scope = new Set(requested);
  for (const name of scope) {
    for (const need of needsOf(name)) if (exists(need) && (names.length || !isMerged(need))) scope.add(need);
  }

  for (const name of requested) {
    for (const need of needsOf(name)) {
      if (!exists(need)) fail('unmet', `${name} depends on ${need}, which does not exist.`);
      else if (names.length && !requested.has(need) && !isMet(need)) fail('unmet', `${name} depends on ${need}, which is not named and is neither merged nor ready.`);
    }
  }
  const commits = readCommits(cwd, base.ref);
  const graph = new Map([...commits].map(([sha, commit]) => [sha, commit.parents]));
  // A branch without the change and without commits of its own was left before the proposal commit: its change is new.
  const hasNoOwnCommits = (name) => {
    const tip = ownBranches.get(name)?.tip;
    return !!tip && !branchFolder(name) && (!graph.has(tip) || needsOfLine(name).some((need) => ownBranches.get(need)?.tip === tip));
  };
  for (const name of scope) {
    if (!isMerged(name) && ownBranches.has(name) && !branchFolder(name) && !hasNoOwnCommits(name)) fail('foreign-branch', `The branch ${FEAT}${name} exists and does not hold the change ${name}.`);
  }
  const cycle = queue.findCycle([...scope], needsOf);
  if (cycle) fail('cycle', `The "Depends on:" lines form a cycle: ${cycle.join(' needs ')}.`);

  const buildChange = build.branch?.startsWith(FEAT) ? build.branch.slice(FEAT.length) : null;
  build.change = buildChange !== null && exists(buildChange) ? buildChange : null;

  const changes = new Map();
  const wipArchived = new Set();
  for (const name of scope) {
    const branch = `${FEAT}${name}`;
    const own = ownBranches.get(name);
    const merged = isMerged(name);
    const wipSubject = !merged && !!own && !hasNoOwnCommits(name) && queue.isWip(own.subject);
    if (!merged && wipSubject && archivedOnBranch(name)) wipArchived.add(name);
    const reasonFile = build.exists ? (readText(path.join(build.path, REASONS_DIR, `${name}.txt`)) ?? '').trim() : '';
    const state = queue.stateOf({
      merged,
      readyBranch: isReady(name) ? branch : null,
      working: build.working && build.branch === branch,
      checkedOutIn: own?.worktree && normal(own.worktree) !== normal(build.path) ? { branch, path: own.worktree } : null,
      reasonFile,
      wipRecord: wipArchived.has(name),
      unmet: needsOf(name).filter((need) => !isMet(need)),
    });
    if (state.state === 'blocked' && !reasonFile) state.reason = `${branch} holds the archived change, but its newest commit is a wip commit: finish it there with a commit`;
    changes.set(name, {
      name,
      requested: requested.has(name),
      ...state,
      needs: needsOfLine(name),
      branch,
      branchExists: !!own,
      onBranch: activeOnBranch(name),
      startFrom: null,
      onStart: false,
      missingFromBranch: [],
      copy: { exists: inWorkingFolder.has(name), differs: [] },
      wip: wipSubject && !isReady(name) ? `${commits.get(own.tip)?.short ?? own.tip.slice(0, 7)} ${own.subject}` : null,
      ready: null,
    });
  }

  // The order: what is named and can be reached by building the changes lined up before it.
  const inOrder = (name) => requested.has(name) && !NOT_STARTED.includes(changes.get(name).state) && !wipArchived.has(name);
  const candidates = [...scope].filter(inOrder);
  const resumed = build.uncommitted.length && !build.working && candidates.includes(build.change) ? build.change : null;
  const order = cycle ? [] : queue.runOrder(queue.satisfiable(candidates, needsOf, isMet), needsOf, resumed);

  const tipOf = (name) => ownBranches.get(name)?.tip;
  const contains = (a, b) => {
    if (queue.allNeeds(a, needsOfLine).has(b)) return true;
    const top = tipOf(a);
    const low = tipOf(b);
    return !!top && !!low && (top === low || queue.reachable(graph, top).has(low) || !graph.has(low));
  };
  for (const name of order) {
    const change = changes.get(name);
    const open = needsOf(name).filter((need) => !isMerged(need));
    const start = queue.startingNeed(open, contains);
    if (start.conflict) fail('conflict', `No one branch holds what ${name} needs; add a "Depends on:" line between: ${start.conflict.join(', ')}.`);
    else change.startFrom = start.from ? `${FEAT}${start.from}` : base.name;
    if (tipOf(name)) {
      const reach = queue.reachable(graph, tipOf(name));
      change.missingFromBranch = open.filter((need) => graph.has(tipOf(need)) && !reach.has(tipOf(need)));
    }
  }

  // A starting branch that this run has yet to create will hold what its own starting point holds.
  const refOfStart = (startFrom) => {
    if (startFrom === base.name) return base.ref;
    const need = startFrom.slice(FEAT.length);
    if (ownBranches.has(need)) return ownBranches.get(need).ref;
    const before = changes.get(need)?.startFrom;
    return before ? refOfStart(before) : null;
  };
  // Where the build of a change takes its folder from: its own branch, else a starting point that holds it.
  const sourceOf = new Map();
  for (const change of changes.values()) {
    const { name } = change;
    if (branchFolder(name)) {
      sourceOf.set(name, { ref: ownBranches.get(name).ref, folder: branchFolder(name) });
    } else if (!ownBranches.has(name) && change.startFrom) {
      const ref = refOfStart(change.startFrom);
      change.onStart = !!ref && foldersIn(`${ref}:${changesFolder}`).includes(name);
      if (change.onStart) sourceOf.set(name, { ref, folder: `${changesFolder}/${name}` });
    }
    const source = sourceOf.get(name);
    if (change.copy.exists && change.state !== 'merged' && source) {
      change.copy.differs = differingFiles(cwd, source.ref, source.folder, `${changesFolder}/${name}`.slice(prefix.length));
    }
  }

  const ready = new Map([...scope].filter(isReady).map((name) => [name, ownBranches.get(name)]));
  const { stacked, baseOf } = queue.stackReady(ready, (name) => needsOfLine(name).filter((need) => ready.has(need)), graph, base.name);
  const tipOfBranch = new Map([...ready.values()].map((b) => [b.name, b.tip]));
  for (const [name, own] of ready) {
    const onto = baseOf(name);
    const below = queue.reachable(graph, tipOfBranch.get(onto));
    const reach = queue.reachable(graph, own.tip);
    changes.get(name).ready = {
      base: onto,
      commits: [...commits].filter(([sha]) => reach.has(sha) && !below.has(sha)).map(([, c]) => `${c.short} ${c.subject}`),
      decisions: queue.bullets(String(blobs.get(onBranchSpec(name, 'decisions.md')) ?? '').split(/\r?\n/)),
    };
  }

  const specsSpec = (name) => `${sourceOf.get(name).ref}:${sourceOf.get(name).folder}/specs`;
  const specTrees = readTreeEntries(cwd, order.filter((name) => sourceOf.has(name)).map(specsSpec));
  const capabilitiesOf = (name) => (sourceOf.has(name)
    ? (specTrees.get(specsSpec(name)) ?? []).filter((e) => e.isFolder).map((e) => e.name)
    : listFolders(path.join(workingChanges, name, 'specs')));

  return {
    defaultBranch: base.name,
    openspecFolder,
    buildWorktree: build,
    changes: [...changes.values()],
    order: errors.length ? [] : order,
    readyStack: stacked.map((name) => ready.get(name).name),
    sharedCapabilities: sharedCapabilities(order, capabilitiesOf, needsOf),
    userCheckout: readUserCheckout(cwd, base.ref, changesFolder),
    errors,
    warnings,
  };
}

export function formatQueue(result) {
  const { buildWorktree: build, userCheckout: user } = result;
  const lines = [`default branch: ${result.defaultBranch ?? 'not found'}`, `build worktree: ${build.path}${build.exists ? ` (${build.branch ?? 'no branch'})` : ' (not created)'}`];
  if (build.working) lines.push('a session is working in the build worktree');
  if (build.uncommitted.length) lines.push(`uncommitted in the build worktree: ${build.uncommitted.join(', ')}`);
  for (const c of result.changes) {
    lines.push('', `${c.name}: ${c.state}${c.reason ? ` - ${c.reason}` : ''}${c.requested ? '' : ' (needed, not asked for)'}`);
    lines.push(`  needs: ${c.needs.join(', ') || 'none'}`);
    lines.push(`  branch: ${c.branch}${c.branchExists ? '' : ' (new)'}${c.startFrom ? `, starts from ${c.startFrom}` : ''}`);
    if (c.onStart) lines.push('  the starting point already holds the change');
    if (c.missingFromBranch.length) lines.push(`  the branch lacks the commits of: ${c.missingFromBranch.join(', ')}`);
    if (c.copy.differs.length) lines.push(`  your copy differs from the branch: ${c.copy.differs.join(', ')}`);
    if (c.wip) lines.push(`  wip commit: ${c.wip}`);
    if (c.ready) {
      lines.push(`  base: ${c.ready.base}`);
      for (const commit of c.ready.commits) lines.push(`  commit: ${commit}`);
      for (const decision of c.ready.decisions) lines.push(`  decided: ${decision}`);
    }
  }
  lines.push('', `run order: ${result.order.join(', ') || 'nothing to start'}`);
  if (result.readyStack.length) lines.push(`ready branches, lowest first: ${result.readyStack.join(' ')}`);
  for (const pair of result.sharedCapabilities) lines.push(`${pair.changes.join(' and ')} change the same specs, a likely merge conflict: ${pair.capabilities.join(', ')}`);
  if (user?.uncommitted.length) lines.push(`uncommitted in your checkout, not part of the build: ${user.uncommitted.join(', ')}`);
  if (user?.commitsNotOnDefault) lines.push(`commits of your checkout that ${result.defaultBranch} lacks, not part of the build: ${user.commitsNotOnDefault}`);
  for (const w of result.warnings) lines.push(`warning: ${w}`);
  for (const e of result.errors) lines.push(`error: ${e.message}`);
  return lines.join('\n');
}

const USAGE = 'Usage: node read-change-queue.mjs [<name> ...] [--json]';

export function parseArgs(args) {
  const out = { names: [], json: false };
  for (const arg of args) {
    if (arg === '--json') out.json = true;
    else if (arg.startsWith('-')) return null;
    else out.names.push(arg);
  }
  out.names = [...new Set(out.names)];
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
    result = readChangeQueue(args);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  console.log(args.json ? JSON.stringify(result, null, 2) : formatQueue(result));
  process.exitCode = result.errors.length ? 1 : 0;
}
