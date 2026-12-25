// Small git repositories in a temp folder for the read-slice-queue tests. Each template is built once per test file, when a
// test first asks for it. A test that changes a repository works on a copy (`repo`); one that only reads uses the template
// itself (`shared`), which `read` proves unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readSliceQueue } from '../../../skills/jois-story-plan/read-slice-queue.mjs';

export const TEMP = fs.mkdtempSync(path.join(os.tmpdir(), 'slice-queue-'));
process.on('exit', () => fs.rmSync(TEMP, { recursive: true, force: true }));

export const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

export function write(root, file, text) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
}

export function commit(root, subject) {
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', subject);
}

export const dir = (slice, backlog = 'habits') => `.plans/${backlog}/slices/${slice}`;

export function document({ dependsOn = 'none', preconditions = '- The app runs.', decisions = '', questions = '' } = {}) {
  return [
    '# UC-mock', '', ...(dependsOn === null ? [] : [`Depends on: ${dependsOn}`, '']),
    '## Preconditions', '', preconditions, '',
    '## Design decisions', '', '| D id | Decision | Source |', '|---|---|---|', decisions, '',
    '## Open questions', '', '| Item | Blocking |', '|---|---|', questions, '',
  ].join('\n');
}

export const tasks = (done, file = 'src/mock.ts') => `# Tasks\n\n- [${done ? 'x' : ' '}] T-one Build ${file}\n- [ ] T-two Test it\n`;

export function plan(root, slice, options = {}) {
  write(root, `${dir(slice, options.backlog)}/UC-${slice}.md`, document(options));
  write(root, `${dir(slice, options.backlog)}/tasks.md`, tasks(false, options.file));
}

export const record = (tested) => [
  '# Archived', '', '## Decisions made without review', '', '- run: mock question | a or b | a | mock reason', '',
  '## Validation', '', '| | |', '|---|---|', `| Tested commit | \`${tested}\` |`, '| Run | full |', '| Claims | 3 met, 0 not met, 0 could not test |', '',
  '## Review', '', '### Known, not fixed', '', '- A mock limit.', '', '### Not fixed by design', '', '- none', '',
].join('\n');

// Reduces the slice of the working folder to its record.
export function archive(root, slice, tested = git(root, 'rev-parse', 'HEAD')) {
  write(root, `${dir(slice)}/ARCHIVED.md`, record(tested));
  for (const file of ['tasks.md', `UC-${slice}.md`]) fs.rmSync(path.join(root, dir(slice), file));
  commit(root, `docs(wiki): archive habits/${slice}`);
}

// Builds a slice to its record on a branch and returns to main.
export function build(root, slice, { branch = `feat/${slice}`, from = 'main' } = {}) {
  git(root, 'switch', '-q', '-c', branch, from);
  write(root, `src/${slice}.ts`, slice);
  commit(root, `feat: build ${slice}`);
  archive(root, slice);
  git(root, 'switch', '-q', 'main');
}

// Commits files on a new branch and returns to main.
export function onBranch(root, branch, files, subject = 'feat: work') {
  git(root, 'switch', '-q', '-c', branch);
  for (const [file, text] of Object.entries(files)) write(root, file, text);
  commit(root, subject);
  git(root, 'switch', '-q', 'main');
}

// planned: catalogue <- search, and export on its own, committed on main. catalogue: catalogue is ready on feat/catalogue.
// stack: search is ready too, on feat/search above it.
const TEMPLATES = {
  planned(root) {
    git(root, 'init', '-q', '-b', 'main', '--template=');
    // git's background maintenance would add and remove a lock file while a test compares two snapshots.
    for (const [key, value] of [['user.name', 'testuser'], ['user.email', 'testuser@example.com'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false'], ['maintenance.auto', 'false']]) git(root, 'config', key, value);
    write(root, '.gitignore', '.trees/\n.scratch/\n.plans/*/slices/*/decisions.md\n');
    plan(root, 'catalogue', { file: 'src/list.ts' });
    plan(root, 'search', { dependsOn: 'catalogue', file: 'src/search.ts' });
    plan(root, 'export', { file: 'src/list.ts' });
    commit(root, 'docs: plan slices');
  },
  catalogue: (root) => build(root, 'catalogue'),
  stack: (root) => build(root, 'search', { from: 'feat/catalogue' }),
};
const BEFORE = { catalogue: 'planned', stack: 'catalogue' };

export function shared(name = 'planned') {
  const root = path.join(TEMP, name);
  if (fs.existsSync(root)) return root;
  if (BEFORE[name]) fs.cpSync(shared(BEFORE[name]), root, { recursive: true });
  else fs.mkdirSync(root);
  TEMPLATES[name](root);
  return root;
}

let copies = 0;
export function repo(name = 'planned') {
  const root = path.join(TEMP, `repo-${(copies += 1)}`);
  fs.cpSync(shared(name), root, { recursive: true });
  return root;
}

export function buildWorktree(root, ...args) {
  git(root, 'worktree', 'add', '-q', ...(args.length ? args : ['--detach']), '.trees/slice-queue');
  return path.join(root, '.trees', 'slice-queue');
}

export const working = (cwd) => () => [{ id: 'mock-id', cwd, kind: 'background', name: 'mock', state: 'working' }];

// Every file of the repository, git's own included, so HEAD, the refs, the index and the working files are all compared. An
// object's name is its content, so objects are only listed.
export const snapshot = (root) => fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => path.join(e.parentPath, e.name)).sort()
  .map((file) => (file.includes(`${path.sep}objects${path.sep}`) ? file : `${file}=${fs.readFileSync(file, 'base64')}`));

export function read(root, options = {}) {
  const before = snapshot(root);
  const result = readSliceQueue({ cwd: root, listSessions: () => [], ...options });
  assert.deepEqual(snapshot(root), before, 'the read changed the repository');
  return result;
}

export const slice = (result, name) => result.slices.find((s) => s.name === `habits/${name}`);
export const states = (result) => Object.fromEntries(result.slices.map((s) => [s.slice, s.state]));
export const names = (result) => result.order.map((key) => key.split('/')[1]);
