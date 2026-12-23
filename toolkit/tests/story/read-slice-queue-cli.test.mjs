import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { listClaudeSessions, formatQueue } from '../../skills/jois-story-plan/read-slice-queue.mjs';
import { isWip } from '../../skills/jois-story-plan/diagrams/slice-queue.js';
import { TEMP, git, write, commit, dir, tasks, plan, archive, onBranch, repo, snapshot, read, slice, states, names } from './helpers/slice-queue-repo.mjs';

// The command line, the text output, the default branch and the session list.
const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'jois-story-plan', 'read-slice-queue.mjs');

test('the command line exits 1 on git-ignored slices, on an unknown name and prints the object as JSON', () => {
  const root = repo();
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, SLICE_QUEUE_CLAUDE: path.join(root, 'no-such-claude') } });
  const before = snapshot(root);

  const good = run('habits', '--needs', 'export=catalogue', '--json');
  const unknown = run('mock-none');
  assert.deepEqual(snapshot(root), before);
  write(root, '.gitignore', '.plans/*/slices/accounts/\n');
  plan(root, 'accounts');
  const ignored = run('habits');

  assert.equal(good.status, 0, good.stderr);
  assert.deepEqual(JSON.parse(good.stdout).order, ['habits/catalogue', 'habits/export', 'habits/search']);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stdout, /There is no slice or backlog named "mock-none"/);
  assert.equal(ignored.status, 1);
  assert.match(ignored.stdout, /git-ignored/);
  assert.match(ignored.stdout, /run order: nothing to start/);
});

test('the sessions come from the named program, and a missing one means none', () => {
  const stub = path.join(TEMP, 'claude-stub.mjs');
  fs.writeFileSync(stub, "console.log(JSON.stringify([{ cwd: 'mock', state: 'working', args: process.argv.slice(2) }]));\n");

  assert.deepEqual(listClaudeSessions({ program: stub })[0].args, ['agents', '--json']);
  assert.deepEqual(listClaudeSessions({ program: path.join(TEMP, 'no-such-claude') }), []);
});

test('a slice committed only on a planning branch is not lined up', () => {
  const root = repo();
  onBranch(root, 'mock-planning', { [`${dir('accounts')}/tasks.md`]: tasks(false) });

  const named = read(root, { names: ['habits/accounts'] });
  const all = read(root);

  assert.equal(named.errors[0].kind, 'not-on-default');
  assert.match(named.errors[0].message, /must reach the default branch first/);
  assert.deepEqual(named.slices, []);
  assert.equal(all.errors[0].kind, 'not-on-default');
  assert.deepEqual(names(all), ['catalogue', 'export', 'search']);
});

test('the default branch is the one of origin when there is one', () => {
  const root = repo();
  git(root, 'update-ref', 'refs/remotes/origin/main', 'main');
  plan(root, 'accounts');
  commit(root, 'docs: plan accounts');

  const result = read(root, { names: ['habits/accounts', 'habits/export'] });

  assert.equal(result.defaultBranch, 'origin/main');
  assert.equal(result.errors[0].kind, 'not-on-default');
  assert.deepEqual(names(result), ['export']);
});

test('the states of one reading follow the table', () => {
  const root = repo('catalogue');
  archive(root, 'export');
  plan(root, 'accounts', { dependsOn: null });
  commit(root, 'docs: plan accounts');

  const result = read(root);

  assert.deepEqual(states(result), { accounts: 'needs the user', catalogue: 'ready', export: 'merged', search: 'can start' });
});

test('a slice name that holds "wip" is not a wip commit', () => {
  assert.equal(isWip('docs(wiki): archive habits/wip-limits'), false);
  assert.equal(isWip('chore(catalogue): wip, run stopped at apply'), true);
});

test('the text output of a ready slice counts the archive choices and prints the other decisions', () => {
  const root = repo('catalogue');
  git(root, 'switch', '-q', 'feat/catalogue');
  const archiveFile = path.join(root, dir('catalogue'), 'ARCHIVED.md');
  const bullets = ['- run: mock question | a or b | a | mock reason', '- archive: write mock.md | write or change | write | mock', '- archive: known limits | add or keep | keep | mock'];
  fs.writeFileSync(archiveFile, fs.readFileSync(archiveFile, 'utf8').replace(bullets[0], bullets.join('\n')));
  commit(root, 'docs: more decisions');
  git(root, 'switch', '-q', 'main');

  const result = read(root, { names: ['habits/catalogue'] });
  const text = formatQueue(result);

  assert.match(text, /^habits\/catalogue: ready$/m);
  assert.match(text, /^  base: main$/m);
  assert.match(text, /^  validation: full run, 3 met, 0 not met, 0 could not test$/m);
  assert.match(text, /^  known limit: A mock limit\.$/m);
  assert.match(text, /^  decided without review: run: mock question/m);
  assert.match(text, /^  archive choices: 2 \(see ARCHIVED\.md\)$/m);
  assert.doesNotMatch(text, /write mock\.md/);
  assert.equal(slice(result, 'catalogue').ready.decisions.length, 3);
});

test('without a default branch the JSON output names it in errors and the command exits 1', () => {
  const root = repo();
  git(root, 'branch', '-m', 'main', 'trunk');

  const run = spawnSync(process.execPath, [SCRIPT, '--json'], { cwd: root, encoding: 'utf8', env: { ...process.env, SLICE_QUEUE_CLAUDE: path.join(root, 'no-such-claude') } });
  const result = JSON.parse(run.stdout);

  assert.equal(run.status, 1);
  assert.equal(result.defaultBranch, null);
  assert.equal(result.errors[0].kind, 'no-default-branch');
  assert.match(result.errors[0].message, /No default branch was found/);
  assert.deepEqual(result.order, []);
});
