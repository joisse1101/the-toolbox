#!/usr/bin/env node
// Prints the finished rows of /jois-session-status: slices, planning and OpenSpec changes, read from git and the project's
// files. It writes nothing and does not fetch.
// Usage, from the project folder:
//   node <skill folder>/read-status.mjs [slice:<backlog>/<slice> | backlog:<backlog> | feature:<backlog>/<Feature> | change:<name> ...]
// No name means everything. It exits 0 when the report could be built, also with missing sources, and 2 on a wrong call.
// Slices and planning use the scripts of the installed jois-story-plan skill, so that their rules live in one place.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildReport, formatReport, missionLines, parseName } from './status-rows.mjs';

const USAGE = 'Usage: node read-status.mjs [slice:<backlog>/<slice> | backlog:<backlog> | feature:<backlog>/<Feature> | change:<name> ...]';
const PLAN_SKILL = 'jois-story-plan';
const MISSION_FILE = '.scratch/orchestrate/mission.md';
const CHANGES = 'openspec/changes';
const ARCHIVE = 'archive';
const ARCHIVED_CHANGE = /^(\d{4}-\d{2}-\d{2})-(.+)$/;
const WIP_SUBJECT = /^(?:[a-z]+(?:\([^)]*\))?!?:\s*)?wip\b[\s,:-]*/i;
const TICKBOX = /^\s*- \[([ xX])\]/;
const DEPENDS = /^Depends on:(.*)$/m;

const cwd = process.cwd();
const notes = [];
// Asynchronous, so that the git processes run side by side: starting one is the slow part of the report.
const git = (args, input) => new Promise((resolve, reject) => {
  const options = { cwd, encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 };
  const child = execFile('git', ['--no-optional-locks', ...args], options, (err, stdout, stderr) => (err ? reject(Object.assign(err, { stderr })) : resolve(stdout)));
  // A git that stops early breaks the pipe; the callback above reports why it stopped.
  child.stdin.on('error', () => {});
  child.stdin.end(input);
});
const gitText = async (args) => (await git(args)).toString('utf8');
const reasonOf = (err) => String(err.stderr?.toString().trim() || err.message).split('\n')[0];

// null when the file is not there; any other failure is the caller's to report.
function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return null;
    throw err;
  }
}

function folders(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

function countTasks(text) {
  const marks = String(text ?? '').split(/\r?\n/).map((line) => TICKBOX.exec(line)?.[1]).filter(Boolean);
  return { done: marks.filter((m) => m !== ' ').length, total: marks.length };
}

// The branches, and the default one -> null outside a git repository.
async function readRepository() {
  try {
    const format = ['%(refname)', '%(worktreepath)', '%(symref)', '%(contents:subject)'].join('%00');
    const [places, refs] = await Promise.all([
      gitText(['rev-parse', '--show-prefix', '--show-toplevel']),
      gitText(['for-each-ref', `--format=${format}`, 'refs/heads', 'refs/remotes']),
    ]);
    // Not trimmed as a whole: the prefix line is empty at the repository root.
    const [prefix, top] = places.split('\n').map((line) => line.trim());
    const branches = new Map();
    const remote = new Set();
    let originHead = null;
    for (const line of refs.split('\n').filter(Boolean)) {
      const [ref, worktree, symref, subject] = line.split('\0');
      if (ref === 'refs/remotes/origin/HEAD') originHead = symref;
      else if (ref.startsWith('refs/heads/')) branches.set(ref.slice('refs/heads/'.length), { ref, worktree, subject });
      else remote.add(ref);
    }
    const local = ['main', 'master'].find((name) => branches.has(name));
    const baseRef = [originHead, 'refs/remotes/origin/main', 'refs/remotes/origin/master'].find((ref) => remote.has(ref)) ?? (local ? `refs/heads/${local}` : null);
    // A remote-tracking ref is the sign of a remote that costs no further git call.
    if (remote.size) notes.push('merged work is known as of the last fetch');
    if (!baseRef) notes.push('no default branch was found, so nothing counts as merged');
    return { prefix, top, branches, baseRef };
  } catch (err) {
    notes.push(`git could not be read, so branches are not part of this report: ${reasonOf(err)}`);
    return null;
  }
}

// Many `<ref>:<path>` objects with one git call -> Map spec -> { type, data }. A missing object is not in it.
async function readObjects(specs) {
  const found = new Map();
  if (specs.length === 0) return found;
  const out = await git(['cat-file', '--batch'], `${specs.join('\n')}\n`);
  let at = 0;
  for (const spec of specs) {
    const end = out.indexOf(10, at);
    const header = /^([0-9a-f]+) (blob|tree|commit|tag) (\d+)$/.exec(out.toString('utf8', at, end));
    at = end + 1;
    if (!header) continue;
    const [, sha, type, size] = header;
    found.set(spec, { type, data: out.subarray(at, at + Number(size)), idBytes: sha.length / 2 });
    at += Number(size) + 1;
  }
  return found;
}

// The names of the folders in a tree object: entries are `<mode> <name>\0<object id>`, and a folder's mode is 40000.
function treeFolders(object) {
  if (object?.type !== 'tree') return [];
  const names = [];
  const { data, idBytes } = object;
  for (let at = 0; at < data.length;) {
    const end = data.indexOf(0, at);
    const entry = data.toString('utf8', at, end);
    const space = entry.indexOf(' ');
    if (entry.slice(0, space) === '40000') names.push(entry.slice(space + 1));
    at = end + 1 + idBytes;
  }
  return names;
}

// Folder names of an archive folder -> Map change name -> { folder, date }.
function archivedChanges(names) {
  const found = new Map();
  for (const folder of [...names].sort()) {
    const m = ARCHIVED_CHANGE.exec(folder);
    if (m) found.set(m[2], { folder, date: m[1] });
  }
  return found;
}

const isOpenChange = (name) => name !== ARCHIVE;

async function readChanges(repo) {
  const root = path.join(cwd, CHANGES);
  const inFolder = { open: new Set(folders(root).filter(isOpenChange)), archive: archivedChanges(folders(path.join(root, ARCHIVE))) };
  const tree = `${repo?.prefix ?? ''}${CHANGES}`;
  const featured = [...(repo?.branches ?? [])].filter(([name]) => name.startsWith('feat/')).map(([name, branch]) => ({ name: name.slice('feat/'.length), branch: name, ...branch }));
  const baseSpec = repo?.baseRef ? `${repo.baseRef}:${tree}` : null;
  const trees = await readObjects([
    ...(baseSpec ? [baseSpec, `${baseSpec}/${ARCHIVE}`] : []),
    ...featured.flatMap((b) => [`${b.ref}:${tree}/${b.name}`, `${b.ref}:${tree}/${ARCHIVE}`]),
  ]);
  const base = { open: new Set(treeFolders(trees.get(baseSpec)).filter(isOpenChange)), archive: archivedChanges(treeFolders(trees.get(`${baseSpec}/${ARCHIVE}`))) };
  const branches = new Map(featured.map((b) => [b.name, {
    ...b,
    holds: trees.has(`${b.ref}:${tree}/${b.name}`),
    archived: archivedChanges(treeFolders(trees.get(`${b.ref}:${tree}/${ARCHIVE}`))).get(b.name),
  }]));

  const names = new Set([
    ...base.open, ...base.archive.keys(), ...inFolder.open, ...inFolder.archive.keys(),
    ...[...branches.values()].filter((b) => b.holds || b.archived).map((b) => b.name),
  ]);
  // Each change with its state and where its files are read from; the first rule that holds.
  const changes = [...names].map((name) => {
    const branch = branches.get(name);
    const wip = WIP_SUBJECT.exec(branch?.subject ?? '');
    const stopped = () => ({ name, state: 'blocked', branch: branch.branch, stage: branch.subject.slice(wip[0].length) });
    if (base.archive.has(name)) return { name, state: 'merged', date: base.archive.get(name).date };
    if (branch?.archived) return wip ? stopped() : { name, state: 'done', branch: branch.branch, date: branch.archived.date };
    if (branch?.holds) {
      const change = wip ? stopped() : { name, state: 'progress', branch: branch.branch };
      return { ...change, worktree: branch.worktree, spec: `${branch.ref}:${tree}/${name}` };
    }
    if (inFolder.archive.has(name)) return { name, state: 'done', branch: null, date: inFolder.archive.get(name).date };
    if (inFolder.open.has(name)) return { name, state: 'folder', worktree: repo?.top ?? cwd, inFolder: true };
    return { name, state: 'folder', spec: `${baseSpec}/${name}` };
  });

  const files = await readObjects(changes.filter((c) => c.spec).flatMap((c) => [`${c.spec}/proposal.md`, `${c.spec}/tasks.md`]));
  return changes.map(({ worktree, spec, inFolder: local, ...change }) => {
    if (!spec && !local) return change;
    const read = (file) => {
      const onDisk = local ? path.join(root, change.name, file) : worktree && path.join(worktree, repo.prefix, CHANGES, change.name, file);
      return (onDisk ? readText(onDisk) : null) ?? files.get(`${spec}/${file}`)?.data.toString('utf8') ?? null;
    };
    const depends = (DEPENDS.exec(read('proposal.md') ?? '')?.[1] ?? '').split(',').map((d) => d.trim().replace(/`/g, '')).filter((d) => d && d.toLowerCase() !== 'none');
    return { ...change, tasks: countTasks(read('tasks.md')), depends };
  });
}

// The installed jois-story-plan skill: beside this skill, in the project, or in the home folder.
async function loadPlanSkill() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const places = [path.join(here, '..', PLAN_SKILL), path.join(cwd, '.claude', 'skills', PLAN_SKILL), path.join(os.homedir(), '.claude', 'skills', PLAN_SKILL)];
  const folder = places.find((place) => fs.existsSync(path.join(place, 'read-slice-queue.mjs')));
  const need = `slices and planning need the skill ${PLAN_SKILL}`;
  if (!folder) {
    notes.push(`${need}, which is not installed; install it with Install-Toolkit.ps1`);
    return null;
  }
  const wanted = {
    'read-slice-queue.mjs': ['readSliceQueue'],
    'slice-folders.mjs': ['listSlices', 'slicePlaces'],
    'lib/backlog/model.mjs': ['loadBacklog', 'groupByEpic'],
    'lib/storage/backlog-paths.mjs': ['listBacklogs', 'backlogFile', 'PLANS_DIR'],
    'lib/skill-support/backlog-initials.mjs': ['initialsOf'],
    'lib/design/design-index-csv.mjs': ['parseDesignIndexCsv'],
    'lib/skill-support/design-index.mjs': ['designStates'],
  };
  try {
    const plan = {};
    for (const [file, names] of Object.entries(wanted)) {
      const module = await import(pathToFileURL(path.join(folder, file)).href);
      for (const name of names) {
        if (module[name] === undefined) throw new Error(`${file} has no ${name}`);
        plan[name] = module[name];
      }
    }
    return plan;
  } catch (err) {
    notes.push(`${need}, and the installed one could not be loaded (${reasonOf(err)}); reinstall it with Install-Toolkit.ps1`);
    return null;
  }
}

// The commit order of the merged slices -> Map `<backlog>/<slice>` -> 0 for the newest record.
async function recordAges(repo, dataFolder) {
  const ages = new Map();
  const added = await gitText(['log', '-z', '-M', '--diff-filter=A', '--name-only', '--format=', repo.baseRef, '--', `:(top)${dataFolder}`]);
  for (const file of added.split('\0')) {
    const m = /([^/]+)\/slices\/(?:archived\/)?([^/]+)\/ARCHIVED\.md$/.exec(file);
    if (m && !ages.has(`${m[1]}/${m[2]}`)) ages.set(`${m[1]}/${m[2]}`, ages.size);
  }
  return ages;
}

// `queue` is what readSliceQueue answered; `ages` answers what recordAges read, or throws its failure.
function sliceRows(plan, repo, queue, ages) {
  const dataDir = path.join(cwd, plan.PLANS_DIR);
  for (const warning of queue.warnings) {
    notes.push(warning.startsWith('The Claude sessions could not be listed') ? 'the Claude sessions could not be listed, so a running slice may be shown as not running' : warning);
  }
  for (const error of queue.errors.filter((e) => e.kind !== 'not-on-default')) notes.push(error.message);
  const canPickSlice = queue.errors.every((e) => e.kind === 'not-on-default');
  if (!queue.defaultBranch) return { slices: [], canPickSlice, defaultBranch: null };

  const age = ages();
  const tasksIn = (worktree, { backlog, slice }) => {
    if (!worktree) return null;
    const places = plan.slicePlaces(path.join(worktree, queue.dataFolder, backlog, 'slices'), slice);
    const text = readText(path.join(places.open, 'tasks.md')) ?? readText(path.join(places.archived, 'tasks.md'));
    return text === null ? null : countTasks(text);
  };
  const slices = queue.slices.map((s) => {
    const worktree = s.state === 'being built' ? queue.buildWorktree.path : s.state === 'built elsewhere' ? repo.branches.get(s.branch)?.worktree : null;
    return { backlog: s.backlog, slice: s.slice, state: s.state, reason: s.reason, branch: s.branch, tasks: tasksIn(worktree, s), order: queue.order.indexOf(s.name), age: age.get(s.name) ?? age.size };
  });

  const known = new Set(queue.slices.map((s) => s.name));
  const local = new Set();
  for (const backlog of folders(dataDir)) {
    const root = path.join(dataDir, backlog, 'slices');
    for (const slice of plan.listSlices(root)) {
      const { open, archived } = plan.slicePlaces(root, slice);
      if (![open, archived].some((dir) => fs.existsSync(path.join(dir, 'tasks.md')))) continue;
      local.add(`${backlog}/${slice}`);
      if (!known.has(`${backlog}/${slice}`)) slices.push({ backlog, slice, state: 'not-on-default', order: -1 });
    }
  }
  const elsewhere = queue.errors.filter((e) => e.kind === 'not-on-default' && !local.has(e.message.split(' is not on ')[0])).length;
  if (elsewhere) notes.push(`slices only on other branches, not on ${queue.defaultBranch}: ${elsewhere}`);
  return { slices, canPickSlice, defaultBranch: queue.defaultBranch };
}

// The design states that let a story be planned, as the plan skill's freeze writer decides it.
const PLANNABLE = new Set(['complete', 'no-design-needed']);

function readFeatures(plan) {
  const dataDir = path.join(cwd, plan.PLANS_DIR);
  return plan.listBacklogs(dataDir).flatMap((backlog) => {
    let stories;
    try {
      const csv = fs.readFileSync(plan.backlogFile(dataDir, backlog, 'backlog'), 'utf8');
      stories = plan.loadBacklog(csv, { initials: plan.initialsOf(dataDir, backlog) }).stories;
    } catch (err) {
      notes.push(`the backlog ${backlog} could not be read: ${reasonOf(err)}`);
      return [];
    }
    let designs = null;
    try {
      const index = readText(plan.backlogFile(dataDir, backlog, 'design-index'));
      designs = plan.designStates(plan.parseDesignIndexCsv(index ?? ''), stories);
    } catch (err) {
      notes.push(`the design index of ${backlog} could not be read: ${reasonOf(err)}`);
    }
    return plan.groupByEpic(stories).flatMap((epic) => epic.features.map((f) => ({
      backlog,
      epic: epic.epic,
      feature: f.feature,
      designKnown: designs !== null,
      stories: f.stories.map((s) => ({ frozen: s.frozen, designed: PLANNABLE.has(designs?.get(s.id)?.state) })),
    })));
  });
}

// A part that cannot be read becomes a note and leaves the others standing.
function part(what, read, fallback) {
  try {
    return read();
  } catch (err) {
    notes.push(`${what} could not be read: ${reasonOf(err)}`);
    return fallback;
  }
}

// A started read -> a promise of a function that returns its value or throws its failure, so that a failure waits for part()
// instead of being an unhandled rejection.
const later = (reading) => reading.then((value) => () => value, (err) => () => {
  throw err;
});

const two = (n) => String(n).padStart(2, '0');
const localTime = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;

async function main(args) {
  const names = args.map(parseName);
  if (names.includes(null)) {
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const mission = part('the mission file', () => missionLines(readText(path.join(cwd, MISSION_FILE))), []);
  const hasPlans = fs.existsSync(path.join(cwd, '.plans'));
  // A project without a data folder has no slices and no planning, so the plan skill is not missed.
  const [repo, plan] = await Promise.all([readRepository(), hasPlans ? loadPlanSkill() : null]);

  // Started before the queue reader, which blocks this process: these git processes run meanwhile.
  const readingChanges = later(readChanges(repo));
  const readingAges = plan && repo?.baseRef ? later(recordAges(repo, `${repo.prefix}${plan.PLANS_DIR}`)) : later(Promise.resolve(new Map()));
  // One turn of the event loop, so that git has its whole input before the loop is blocked.
  await new Promise(setImmediate);

  let sliceFacts = { slices: [], canPickSlice: false, defaultBranch: null };
  let features = [];
  if (hasPlans) {
    const queue = plan && part('the slices', () => plan.readSliceQueue({ cwd }), null);
    const ages = await readingAges;
    sliceFacts = queue ? part('the slices', () => sliceRows(plan, repo, queue, ages), { slices: null }) : { slices: null };
    features = plan ? part('the planning', () => readFeatures(plan), null) : null;
  }
  const changes = part('the OpenSpec changes', await readingChanges, []);
  // The session has no clock of its own, so the report's time comes from here.
  console.log(`as of: ${localTime(new Date())}\n`);
  console.log(formatReport(buildReport({ names, ...sliceFacts, features, changes }), { mission, notes }));
}

await main(process.argv.slice(2));
