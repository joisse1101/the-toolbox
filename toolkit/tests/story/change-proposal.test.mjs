import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TEMP, git, write, commit, buildWorktree } from './helpers/slice-queue-repo.mjs';
import { changeRepo, propose, folder } from './helpers/change-queue-repo.mjs';
import { copyProposal, removeProposal } from '../../skills/jois-story-plan/change-proposal.mjs';

// Copying a proposal into the build worktree and removing the user's copy.

const SCRIPT = fileURLToPath(new URL('../../skills/jois-story-plan/change-proposal.mjs', import.meta.url));
const FOLDER = folder('add-a');

// Every file below the folder with its bytes; a link is listed and not followed.
const contents = (root) => (fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }) : []).flatMap((e) => {
  const file = path.join(root, e.name);
  if (e.isDirectory()) return contents(file);
  return [e.isFile() ? `${file}=${fs.readFileSync(file, 'base64')}` : file];
}).sort();

// A proposal in the user's checkout with a build worktree.
function proposed() {
  const root = changeRepo();
  const tree = buildWorktree(root);
  propose(root, 'add-a', { capabilities: ['login'] });
  return { root, tree };
}

// The user's untracked proposal and a branch whose commit holds it. It is made once and copied; it has no worktree, because a
// worktree's paths would not follow the copy.
let template;
let copies = 0;
function committed() {
  if (!template) {
    const { root, tree } = proposed();
    assert.equal(copyProposal({ cwd: root, name: 'add-a', to: tree }).ok, true);
    git(tree, 'switch', '-q', '-c', 'feat/add-a');
    commit(tree, 'docs(openspec): propose add-a');
    git(root, 'worktree', 'remove', '--force', '.trees/slice-queue');
    template = { root, hash: git(root, 'rev-parse', 'feat/add-a') };
  }
  const root = path.join(TEMP, `committed-${(copies += 1)}`);
  fs.cpSync(template.root, root, { recursive: true });
  return { root, hash: template.hash };
}

test('copy writes an untracked folder, leaves out an ignored file and keeps the bytes', () => {
  const { root, tree } = proposed();
  write(root, `${FOLDER}/notes.local`, 'mock');
  write(root, `${FOLDER}/design.md`, 'one\r\ntwo\r\n');

  const result = copyProposal({ cwd: root, name: 'add-a', to: tree });

  assert.equal(result.ok, true, result.text);
  for (const file of ['proposal.md', 'tasks.md', 'design.md', 'specs/login/spec.md']) {
    assert.deepEqual(fs.readFileSync(path.join(tree, FOLDER, file)), fs.readFileSync(path.join(root, FOLDER, file)));
  }
  assert.equal(fs.existsSync(path.join(tree, FOLDER, 'notes.local')), false);
});

test('copy writes a tracked folder', () => {
  const { root, tree } = proposed();
  commit(root, 'docs: propose');

  const result = copyProposal({ cwd: root, name: 'add-a', to: tree });

  assert.equal(result.ok, true, result.text);
  assert.equal(fs.existsSync(path.join(tree, FOLDER, 'specs/login/spec.md')), true);
});

test('copy finishes a copy that was interrupted', () => {
  const { root, tree } = proposed();
  write(tree, `${FOLDER}/tasks.md`, fs.readFileSync(path.join(root, FOLDER, 'tasks.md'), 'utf8'));

  const result = copyProposal({ cwd: root, name: 'add-a', to: tree });

  assert.equal(result.ok, true, result.text);
  assert.match(result.text, /Copied 2 of 3 files/);
  assert.equal(git(tree, 'status', '--porcelain', '--untracked-files=all').split('\n').length, 3);
});

test('copy writes nothing when the target holds a different file', () => {
  const { root, tree } = proposed();
  write(tree, `${FOLDER}/tasks.md`, 'other\n');

  const result = copyProposal({ cwd: root, name: 'add-a', to: tree });

  assert.equal(result.ok, false);
  assert.match(result.text, /tasks\.md/);
  assert.equal(fs.readFileSync(path.join(tree, FOLDER, 'tasks.md'), 'utf8'), 'other\n');
  assert.equal(fs.existsSync(path.join(tree, FOLDER, 'proposal.md')), false);
});

test('copy refuses a missing source, a link and a target that is not another worktree of the repository', () => {
  const { root, tree } = proposed();
  const other = changeRepo();
  const refused = (options) => {
    const result = copyProposal({ cwd: root, name: 'add-a', to: tree, ...options });
    assert.equal(result.ok, false, result.text);
    return result.text;
  };

  assert.match(refused({ name: 'add-none' }), /there is no folder/);
  assert.match(refused({ name: '../x' }), /not a change name/);
  assert.match(refused({ to: other }), /not in a worktree of this repository/);
  assert.match(refused({ to: root }), /your own checkout/);
  assert.match(refused({ to: path.join(root, 'mock') }), /your own checkout/);
  assert.match(refused({ to: path.join(tree, 'mock') }), /matches this one/);
  fs.symlinkSync(other, path.join(root, FOLDER, 'linked'), 'junction');
  assert.match(refused({}), /holds links/);
  assert.equal(fs.existsSync(path.join(tree, FOLDER)), false);
});

test('copy and remove work from a folder below the top of the repository', () => {
  const root = changeRepo();
  write(root, 'app/mock.txt', 'mock');
  commit(root, 'chore: app');
  const tree = buildWorktree(root);
  const cwd = path.join(root, 'app');
  const to = path.join(tree, 'app');
  write(cwd, `${FOLDER}/proposal.md`, 'mock\n');

  assert.equal(copyProposal({ cwd, name: 'add-a', to }).ok, true);
  commit(tree, 'docs(openspec): propose add-a');
  const result = removeProposal({ cwd, name: 'add-a', commit: git(tree, 'rev-parse', 'HEAD') });

  assert.equal(result.ok, true, result.text);
  assert.equal(fs.existsSync(path.join(cwd, FOLDER)), false);
});

test('remove deletes a folder that equals the commit, and nothing beside it', () => {
  const { root, hash } = committed();
  propose(root, 'add-b');
  fs.mkdirSync(path.join(root, FOLDER, 'empty'));

  const result = removeProposal({ cwd: root, name: 'add-a', commit: hash.slice(0, 7) });

  assert.equal(result.ok, true, result.text);
  assert.equal(fs.existsSync(path.join(root, FOLDER)), false);
  assert.equal(fs.existsSync(path.join(root, folder('add-b'), 'proposal.md')), true);
  assert.match(removeProposal({ cwd: root, name: 'add-a', commit: hash }).text, /already gone/);
});

test('remove treats a difference in line endings only as equal', () => {
  const { root, hash } = committed();
  const file = path.join(root, FOLDER, 'proposal.md');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\n/g, '\r\n'));
  assert.equal(git(root, 'config', 'core.autocrlf'), 'false');

  const result = removeProposal({ cwd: root, name: 'add-a', commit: hash });

  assert.equal(result.ok, true, result.text);
  assert.equal(fs.existsSync(path.join(root, FOLDER)), false);
});

// Each makes the folder unsafe to remove -> [what the answer says, the commit to give when it is not the proposal's].
const UNSAFE = {
  'an edited file': (root) => {
    write(root, `${FOLDER}/tasks.md`, 'edited\n');
    return [/tasks\.md differs from the commit/];
  },
  'an extra file': (root) => {
    write(root, `${FOLDER}/design.md`, 'mock\n');
    return [/design\.md is not in the commit/];
  },
  'a file of the commit that is gone': (root) => {
    fs.unlinkSync(path.join(root, FOLDER, 'tasks.md'));
    return [/tasks\.md is in the commit and not in the folder/];
  },
  'an ignored file': (root) => {
    write(root, `${FOLDER}/notes.local`, 'mock\n');
    return [/notes\.local is ignored by git/];
  },
  'a tracked file': (root) => {
    git(root, 'add', '--', `${FOLDER}/tasks.md`);
    git(root, 'commit', '-q', '-m', 'docs: tasks');
    return [/tasks\.md is tracked/];
  },
  'a staged file': (root) => {
    git(root, 'add', '--', `${FOLDER}/tasks.md`);
    return [/tasks\.md is staged/];
  },
  'a link': (root) => {
    const elsewhere = path.join(TEMP, 'elsewhere');
    write(elsewhere, 'kept.md', 'mock\n');
    fs.symlinkSync(elsewhere, path.join(root, FOLDER, 'linked'), 'junction');
    return [/linked is a link/];
  },
  'an unknown commit': () => [/there is no commit/, '0123456789abcdef'],
  'a commit that is no hash': () => [/not a commit hash/, 'HEAD'],
  'a commit without the folder': (root) => [/does not hold/, git(root, 'rev-parse', 'HEAD')],
};

for (const [what, make] of Object.entries(UNSAFE)) {
  test(`remove deletes nothing for ${what}`, () => {
    const { root, hash } = committed();
    const [says, given = hash] = make(root);
    const before = contents(path.join(root, 'openspec'));

    const result = removeProposal({ cwd: root, name: 'add-a', commit: given });

    assert.equal(result.ok, false);
    assert.match(result.text, says);
    assert.deepEqual(contents(path.join(root, 'openspec')), before);
  });
}

test('remove deletes nothing when the change folder is itself a link', () => {
  const { root, hash } = committed();
  const elsewhere = path.join(TEMP, 'moved-change');
  fs.renameSync(path.join(root, FOLDER), elsewhere);
  fs.symlinkSync(elsewhere, path.join(root, FOLDER), 'junction');
  const before = contents(elsewhere);

  const result = removeProposal({ cwd: root, name: 'add-a', commit: hash });

  assert.equal(result.ok, false);
  assert.match(result.text, /is a link/);
  assert.deepEqual(contents(elsewhere), before);
});

test('remove refuses a name that is no change name', () => {
  const { root, hash } = committed();
  const before = contents(path.join(root, 'openspec'));

  for (const name of ['../x', 'archive', 'Add-A', 'add-a/..']) assert.equal(removeProposal({ cwd: root, name, commit: hash }).ok, false, name);

  assert.deepEqual(contents(path.join(root, 'openspec')), before);
});

test('the command line exits 0 when done, 1 when it refuses and 2 on a wrong call', () => {
  const { root, hash } = committed();
  const run = (...args) => {
    try {
      execFileSync(process.execPath, [SCRIPT, ...args], { cwd: root, stdio: 'pipe' });
      return 0;
    } catch (err) {
      return err.status;
    }
  };

  assert.equal(run('remove', '../x', '--commit', hash), 1);
  assert.equal(run('remove', 'add-a', '--to', hash), 2);
  assert.equal(run('copy', 'add-a'), 2);
  assert.equal(run('remove', 'add-a', '--commit', hash), 0);
});
