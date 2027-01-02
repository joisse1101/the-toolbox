import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { text as readAll } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { TEMP, git, write, commit, dir, tasks, plan, archive, build, onBranch, repo, shared, buildWorktree, snapshot } from './helpers/slice-queue-repo.mjs';

// The command line of /jois-session-status on real mock repositories, with the jois-story-plan skill of this repository.
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'jois-session-status');
const HOME = path.join(TEMP, 'mock-home');
fs.mkdirSync(HOME);

// The home folder and the session list are stand-ins, so no real user data is read and no real claude is started.
async function run(root, names = [], { claude = path.join(HOME, 'no-such-claude'), skill = SKILL } = {}) {
  const env = { ...process.env, HOME, USERPROFILE: HOME, SLICE_QUEUE_CLAUDE: claude };
  const child = spawn(process.execPath, [path.join(skill, 'read-status.mjs'), ...names], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = new Promise((resolve, reject) => child.on('error', reject).on('close', resolve));
  const [stdout, stderr, status] = await Promise.all([readAll(child.stdout), readAll(child.stderr), closed]);
  return { status, stdout, stderr };
}

async function report(root, names, options) {
  const result = await run(root, names, options);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

let stubs = 0;
function stub(source) {
  const file = path.join(TEMP, `status-claude-${(stubs += 1)}.mjs`);
  fs.writeFileSync(file, source);
  return file;
}

const changeFiles = (name, { dependsOn = 'none', done = false, at = name } = {}) => ({
  [`openspec/changes/${at}/proposal.md`]: `# Proposal\n\nDepends on: ${dependsOn}\n`,
  [`openspec/changes/${at}/tasks.md`]: tasks(done),
});
const writeChange = (root, name, options) => {
  for (const [file, text] of Object.entries(changeFiles(name, options))) write(root, file, text);
};

const row = (name, state, detail) => new RegExp(`^\\| ${name} \\| ${state} \\| ${detail} \\|$`, 'm');

// One repository with every case that only needs reading, and one run of the script that the tests of it share.
let running;
function everyCase() {
  running ??= (async () => {
    const root = repo();
    archive(root, 'export');
    build(root, 'catalogue');
    onBranch(root, 'mock-planning', { [`${dir('billing')}/tasks.md`]: tasks(false) });
    onBranch(root, 'feat/add-done', changeFiles('add-done', { at: 'archive/2026-01-01-add-done' }));
    onBranch(root, 'feat/add-stopped', changeFiles('add-stopped'), 'chore(add-stopped): wip, run stopped at apply');
    onBranch(root, 'feat/first', changeFiles('first', { done: true }));
    // Written last: the commits above add every file of the working folder.
    plan(root, 'accounts');
    writeChange(root, 'second', { dependsOn: 'first' });
    write(root, '.plans/habits/user-stories.csv', 'ID,Epic,Feature,Title,Frozen,No design\nB1-MOC-0001,Mock,Lists,One,Yes,\nB1-MOC-0002,Mock,Lists,Two,,Yes\n');
    return report(root);
  })();
  return running;
}

// Most of a test's time is the script's git calls, so a few run side by side.
describe('read-status.mjs', { concurrency: 4 }, () => {
  test('a slice with a working session in the build worktree is running, with the tasks ticked there', async () => {
    const root = repo();
    const worktree = buildWorktree(root, '-b', 'feat/catalogue');
    write(worktree, `${dir('catalogue')}/tasks.md`, tasks(true));
    const claude = stub(`console.log(${JSON.stringify(JSON.stringify([{ id: 'mock-id', cwd: worktree, state: 'working' }]))});\n`);

    const text = await report(root, [], { claude });

    assert.match(text, row('habits/catalogue', 'running', '1 of 2 tasks'));
    assert.match(text, row('habits/export', 'next', ''));
  });

  test('a slice whose branch is in another worktree is in progress, with the tasks of that worktree', async () => {
    const root = repo();
    const other = path.join(TEMP, 'other-worktree');
    git(root, 'worktree', 'add', '-q', '-b', 'feat/catalogue', other);
    write(other, `${dir('catalogue')}/tasks.md`, tasks(true));

    const text = await report(root);

    assert.match(text, row('habits/catalogue', 'in progress', '1 of 2 tasks'));
  });

  test('merged and unmerged slices say which they are, and one not on the default branch says so', async () => {
    const text = await everyCase();

    assert.match(text, row('habits/export', 'done', 'merged'));
    assert.match(text, row('habits/catalogue', 'done', 'on feat/catalogue, not merged'));
    assert.match(text, row('habits/accounts', 'not on main yet', 'its plan must reach main first'));
    assert.match(text, /^note: slices only on other branches, not on main: 1$/m);
  });

  test('a change archived on its branch is done and not merged', async () => {
    const text = await everyCase();

    assert.match(text, row('add-done', 'done', 'on feat/add-done, not merged'));
  });

  test('a change whose branch ends in a wip commit is blocked, with the stage of that commit', async () => {
    const text = await everyCase();

    assert.match(text, row('add-stopped', 'blocked', 'run stopped at apply on feat/add-stopped'));
  });

  test('a change in progress on its branch counts its tasks, and the one that depends on it is next and waits', async () => {
    const text = await everyCase();

    assert.match(text, row('first', 'in progress', '1 of 2 tasks'));
    assert.match(text, row('second', 'next', 'waits for first'));
  });

  test('a project with changes only has no slices and no planning, and no note about the plan skill', async () => {
    const root = repo();
    fs.rmSync(path.join(root, '.plans'), { recursive: true });
    writeChange(root, 'add-mock');
    commit(root, 'docs: propose add-mock');

    const text = await report(root);

    assert.match(text, row('add-mock', 'next', ''));
    assert.doesNotMatch(text, /## Slices|## Planning|jois-story-plan/);
  });

  test('the planning table comes from the backlog and its design index', async () => {
    const text = await everyCase();

    assert.match(text, row('habits/Lists', 'next', '1 of 2 stories; 1 of 1 open stories have a finished design or need none'));
  });

  test('only a finished design counts: a story with a gap, a changed one and one without a design do not', async () => {
    const root = repo();
    const story = (n, feature, title) => `B1-M-000${n},Mock,${feature},${title},"AC1: Given a, when b, then c\nAC2: Given d, when e, then f"\n`;
    const drawn = (n, title, second, artboard) => [
      `B1-M-000${n},${title},"Given a, when b, then c",main,${title.toLowerCase()}-main,desktop,mock-canvas\n`,
      `B1-M-000${n},${title},"${second}",main,${artboard},desktop,mock-canvas\n`,
    ].join('');
    write(root, '.plans/habits/user-stories.csv', [
      'ID,Epic,Feature,Title,User Acceptance Criteria\n',
      story(1, 'Lists', 'Finished'), story(2, 'Lists', 'Gapped'), story(3, 'Lists', 'Changed'), story(4, 'Lists', 'Bare'), story(5, 'Search', 'Ready'),
    ].join(''));
    write(root, '.plans/habits/design-index.csv', [
      'Story ID,Story,Criterion,Kind,Artboards,Viewports,Canvas\n',
      drawn(1, 'Finished', 'Given d, when e, then f', 'finished-more'),
      drawn(2, 'Gapped', 'Given d, when e, then f', ''),
      drawn(3, 'Changed', 'Given d, when e, then old', 'changed-more'),
      drawn(5, 'Ready', 'Given d, when e, then f', 'ready-more'),
    ].join(''));

    const text = await report(root);

    assert.match(text, row('habits/Lists', 'not planned', '1 of 4 open stories have a finished design or need none'));
    assert.match(text, row('habits/Search', 'next', '1 of 1 open stories have a finished design or need none'));
  });

  test('Plan skill is not installed: the report names it and still shows the changes', async () => {
    const root = repo();
    writeChange(root, 'add-mock');
    const alone = path.join(TEMP, 'alone', 'jois-session-status');
    fs.cpSync(SKILL, alone, { recursive: true });

    const text = await report(root, [], { skill: alone });

    assert.match(text, /^note: slices and planning need the skill jois-story-plan, which is not installed/m);
    assert.match(text, row('add-mock', 'next', ''));
    assert.doesNotMatch(text, /## Slices/);
  });

  test('Sessions cannot be listed: the report says a running slice may be shown as not running', async () => {
    const claude = stub('process.exit(1);\n');

    const text = await report(shared(), [], { claude });

    assert.match(text, /^note: the Claude sessions could not be listed, so a running slice may be shown as not running$/m);
    assert.match(text, /## Slices/);
  });

  test('an unknown name is named as not found and the rest is still shown', async () => {
    const text = await report(shared(), ['slice:habits/search', 'change:mock-none']);

    assert.match(text, row('habits/search', 'next', 'waiting for habits/catalogue'));
    assert.match(text, /^not found: change:mock-none$/m);
    assert.match(text, /^more: outside these names: 2 slices$/m);
  });

  test('a wrong call exits 2 with the usage', async () => {
    const result = await run(shared(), ['search']);

    assert.equal(result.status, 2);
    assert.match(result.stderr, /^Usage: node read-status\.mjs/);
  });

  test('Repository is unchanged: every file, git\'s own included, is the same after the report', async () => {
    const root = repo();
    // A remote-tracking ref, so that the report has a remote to speak of.
    git(root, 'update-ref', 'refs/remotes/origin/main', 'main');
    onBranch(root, 'feat/add-mock', changeFiles('add-mock'));
    const worktree = buildWorktree(root, '-b', 'feat/catalogue');
    write(worktree, `${dir('catalogue')}/tasks.md`, tasks(true));
    write(root, `${dir('export')}/tasks.md`, tasks(true));
    writeChange(root, 'second');
    write(root, '.scratch/orchestrate/mission.md', '# Mission\n\n## Goal\n\nMock goal.\n');
    const before = snapshot(root);

    const text = await report(root);

    assert.deepEqual(snapshot(root), before);
    assert.match(text, /^as of: \d{4}-\d\d-\d\d \d\d:\d\d\n/);
    assert.match(text, /^## Goal\nMock goal\.$/m);
    assert.match(text, /^note: merged work is known as of the last fetch$/m);
  });
});
