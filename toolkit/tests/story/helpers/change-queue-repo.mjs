// Small git repositories with OpenSpec changes for the read-change-queue tests, on the helpers of the slice queue's. Every test
// works on its own copy of one template.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TEMP, git, write, commit, snapshot, buildWorktree } from './slice-queue-repo.mjs';
import { readChangeQueue } from '../../../skills/jois-story-plan/read-change-queue.mjs';

export const folder = (name) => `openspec/changes/${name}`;
export const archived = (name) => `openspec/changes/archive/2026-01-02-${name}`;

export function files(name, { needs = 'none', capabilities = [], at = folder(name) } = {}) {
  return {
    [`${at}/proposal.md`]: `# Proposal\n\n${needs === null ? '' : `Depends on: ${needs}\n\n`}## Why\n\nMock.\n`,
    [`${at}/tasks.md`]: '- [ ] 1.1 Mock\n',
    ...Object.fromEntries(capabilities.map((c) => [`${at}/specs/${c}/spec.md`, '# Spec Delta\n'])),
  };
}

// Writes an active change into the working folder, uncommitted.
export function propose(root, name, options) {
  for (const [file, text] of Object.entries(files(name, options))) write(root, file, text);
}

// A repository with one commit on main and no change.
function template() {
  const root = path.join(TEMP, 'change-template');
  if (fs.existsSync(root)) return root;
  fs.mkdirSync(root);
  git(root, 'init', '-q', '-b', 'main', '--template=');
  for (const [key, value] of [['user.name', 'testuser'], ['user.email', 'testuser@example.com'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false'], ['maintenance.auto', 'false']]) git(root, 'config', key, value);
  write(root, '.gitignore', '.trees/\n.scratch/\n*.local\n');
  commit(root, 'chore: start');
  return root;
}

let copies = 0;
export function changeRepo() {
  const root = path.join(TEMP, `change-repo-${(copies += 1)}`);
  fs.cpSync(template(), root, { recursive: true });
  return root;
}

// Commits files on a branch, made from `from` when it is new, and returns to main. Untracked files stay where they are.
export function commitOn(root, branch, changed, subject = 'feat: mock work', from = 'main') {
  const isNew = git(root, 'branch', '--list', branch) === '';
  git(root, 'switch', '-q', ...(isNew ? ['-c', branch, from] : [branch]));
  for (const [file, text] of Object.entries(changed)) write(root, file, text);
  git(root, 'add', '--', ...Object.keys(changed));
  git(root, 'commit', '-q', '-m', subject);
  git(root, 'switch', '-q', 'main');
}

// feat/<name> holds the archived change, so it is ready unless the subject says wip.
export function buildOn(root, name, { from = 'main', needs = 'none', subject = `feat: build ${name}`, extra = {} } = {}) {
  commitOn(root, `feat/${name}`, { ...files(name, { needs, at: archived(name) }), ...extra }, subject, from);
}

// The build worktree on an existing branch.
export function buildTreeOn(root, branch) {
  const tree = buildWorktree(root);
  git(tree, 'switch', '-q', branch);
  return tree;
}

export function read(root, options = {}) {
  const before = snapshot(root);
  const result = readChangeQueue({ cwd: root, listSessions: () => [], ...options });
  assert.deepEqual(snapshot(root), before, 'the read changed the repository');
  return result;
}

export const change = (result, name) => result.changes.find((c) => c.name === name);
export const kinds = (result) => result.errors.map((e) => e.kind);
