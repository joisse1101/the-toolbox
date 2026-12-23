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

export const BUILD_WORKTREE = '.trees/slice-queue';
const REASONS_DIR = '.scratch/slice-queue';
const SLICE_PATH = /^([^/]+)\/slices\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(tasks\.md|ARCHIVED\.md)$/;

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

// The text of many `<ref>:<path>` objects with two git calls -> Map spec -> text (absent when missing).
function readBlobs(cwd, specs) {
  const found = new Map();
  if (specs.length === 0) return found;
  const shaOf = new Map();
  gitText(cwd, ['cat-file', '--batch-check'], `${specs.join('\n')}\n`).split('\n').forEach((line, i) => {
    const m = /^([0-9a-f]{40,}) blob \d+$/.exec(line);
    if (m) shaOf.set(specs[i], m[1]);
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
  for (const [spec, sha] of shaOf) found.set(spec, texts.get(sha));
  return found;
}

function workingTreeSlices(dataDir) {
  const dirs = (dir) => {
    try {
      return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    } catch {
      return [];
    }
  };
  return dirs(dataDir).flatMap((backlog) => dirs(path.join(dataDir, backlog, 'slices'))
    .filter((slice) => fs.existsSync(path.join(dataDir, backlog, 'slices', slice, 'tasks.md')))
    .map((slice) => `${backlog}/${slice}`));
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
  const fileOf = (key, file) => {
    const [backlog, slice] = key.split('/');
    return `${data}/${backlog}/slices/${slice}/${file}`;
  };

  // The slices of the default branch: with a task list, or reduced to their record.
  const onDefault = new Map();
  for (const file of gitText(cwd, ['ls-tree', '-r', '-z', '--name-only', '--full-tree', base.ref, '--', data]).split('\0')) {
    const m = SLICE_PATH.exec(file.slice(data.length + 1));
    if (!m) continue;
    const key = `${m[1]}/${m[2]}`;
    onDefault.set(key, { ...onDefault.get(key), [m[3]]: true });
  }
  const known = new Set(onDefault.keys());

  // Slices that only the working folder or another branch holds: their plans have not reached the default branch.
  const elsewhere = new Set(workingTreeSlices(dataDir).filter((key) => !known.has(key)));
  const ignored = ignoredPaths(cwd, [...elsewhere].map((key) => fileOf(key, 'tasks.md').slice(prefix.length)));
  if (ignored.length) fail('ignored', `The slices are git-ignored (${ignored.join(', ')}). They must be tracked in git, because the build worktree does not hold ignored files.`);
  const logged = gitText(cwd, ['log', '-z', '--name-only', '--format=', '--branches', '--not', base.ref, '--', `:(top)${data}`]);
  for (const file of logged.split('\0')) {
    const m = SLICE_PATH.exec(file.trim().slice(data.length + 1));
    if (m && !known.has(`${m[1]}/${m[2]}`)) elsewhere.add(`${m[1]}/${m[2]}`);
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
  const specs = [];
  for (const key of known) {
    const slice = key.split('/')[1];
    specs.push(`${base.ref}:${fileOf(key, `UC-${slice}.md`)}`, `${base.ref}:${fileOf(key, 'tasks.md')}`);
    for (const b of branches) specs.push(`${b.ref}:${fileOf(key, 'tasks.md')}`, `${b.ref}:${fileOf(key, 'ARCHIVED.md')}`);
    const own = refs.branches.get(queue.featBranch(key));
    if (own) specs.push(`${own.ref}:${fileOf(key, 'decisions.md')}`);
  }
  const blobs = readBlobs(cwd, specs);
  const read = (ref, key, file) => blobs.get(`${ref}:${fileOf(key, file)}`) ?? null;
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
  const merged = new Set([...known].filter((key) => onDefault.get(key)['ARCHIVED.md'] && !onDefault.get(key)['tasks.md']));
  const holdsRecord = (b, key) => read(b.ref, key, 'ARCHIVED.md') !== null && read(b.ref, key, 'tasks.md') === null;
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
    const uncommittedAnswers = build.branch === queue.featBranch(key) ? readText(path.join(build.path, fileOf(key, 'decisions.md'))) : null;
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
      reasonFile: (reasonFile ?? '').trim(),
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
