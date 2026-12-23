import { test, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestContext } from 'node:test';

import { COMMENTS_FILE, addComment, deleteComment, formatComments, recordAnswer } from '../../shared/docs/comments.ts';
import type { ActionResult, Comment } from '../../shared/docs/comments.ts';
import { readComments, updateComments } from '../../shared/skill-support/comments-file.ts';

// Mock comments in temp folders only.
const made: string[] = [];
after(() => made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

function tmp(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comments-file-'));
  made.push(dir);
  return dir;
}

const AT = '2026-01-01T00:00:00.000Z';
const fileOf = (dir: string) => path.join(dir, COMMENTS_FILE);
const add = (id: string) => (comments: Comment[]) =>
  addComment(comments, { id, report: 'week.md', quote: 'q', heading: '', before: '', after: '', text: id }, AT);

function done(result: ActionResult): Comment[] {
  assert.ok(result.ok, result.ok ? '' : result.refusal.message);
  return result.comments;
}

function assertUnreadable(result: ActionResult) {
  assert.equal(result.ok ? null : result.refusal.code, 'comments-unreadable');
}

test('a missing file counts as no comments, and the first action creates it', () => {
  const dir = tmp();
  assert.deepEqual(done(readComments(dir)), []);
  assert.equal(fs.existsSync(fileOf(dir)), false);
  done(updateComments(dir, add('c1')));
  assert.deepEqual(done(readComments(dir)).map((c) => c.id), ['c1']);
  assert.deepEqual(fs.readdirSync(dir), [COMMENTS_FILE]);
});

test('writes nothing when the action is refused', () => {
  const dir = tmp();
  const result = updateComments(dir, (comments) => deleteComment(comments, 'gone'));
  assert.equal(result.ok ? null : result.refusal.code, 'not-found');
  assert.equal(fs.existsSync(fileOf(dir)), false);
});

test('leaves a broken file as it was', () => {
  const dir = tmp();
  fs.writeFileSync(fileOf(dir), '{ broken');
  assertUnreadable(readComments(dir));
  assertUnreadable(updateComments(dir, add('c1')));
  assert.equal(fs.readFileSync(fileOf(dir), 'utf8'), '{ broken');
});

test('refuses a folder in place of the file', () => {
  const dir = tmp();
  fs.mkdirSync(fileOf(dir));
  assertUnreadable(updateComments(dir, add('c1')));
});

test('refuses a folder link that leads outside the folder', () => {
  const dir = tmp();
  const outside = tmp();
  // A junction needs no special right on Windows.
  fs.symlinkSync(outside, fileOf(dir), 'junction');
  const result = updateComments(dir, add('c1'));
  assert.ok(!result.ok && /leads outside/.test(result.refusal.message));
});

// A file link needs a right Windows does not give every user; a test that cannot make one is skipped with that reason.
function fileLink(t: TestContext, target: string, link: string): boolean {
  try {
    fs.symlinkSync(target, link, 'file');
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EPERM') throw err;
    t.skip('this user may not create file links (EPERM)');
    return false;
  }
}

test('refuses a file link to the outside and leaves its target alone', (t) => {
  const dir = tmp();
  const target = path.join(tmp(), 'other.json');
  fs.writeFileSync(target, formatComments([]));
  if (!fileLink(t, target, fileOf(dir))) return;
  assertUnreadable(updateComments(dir, add('c1')));
  assert.equal(fs.readFileSync(target, 'utf8'), formatComments([]));
});

test('keeps a change that another writer made between two actions', () => {
  const dir = tmp();
  done(updateComments(dir, add('c1')));
  // Another program writes the file on its own.
  const other = done(recordAnswer(done(readComments(dir)), 'c1', { replyId: 'r1', revision: 1, text: 'done' }, AT));
  fs.writeFileSync(fileOf(dir), formatComments(other));
  done(updateComments(dir, add('c2')));
  const comments = done(readComments(dir));
  assert.deepEqual(comments.map((c) => [c.id, c.status, c.replies.length]), [['c1', 'addressed', 1], ['c2', 'open', 0]]);
});

test('keeps the old file and throws when the write fails', () => {
  const dir = tmp();
  done(updateComments(dir, add('c1')));
  const before = fs.readFileSync(fileOf(dir), 'utf8');
  const rename = mock.method(fs, 'renameSync', () => {
    throw new Error('held');
  });
  try {
    assert.throws(() => updateComments(dir, add('c2')), /held \(is it open in another program\?\)/);
  } finally {
    rename.mock.restore();
  }
  assert.equal(fs.readFileSync(fileOf(dir), 'utf8'), before);
  assert.deepEqual(fs.readdirSync(dir), [COMMENTS_FILE]);
});
