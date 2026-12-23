import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  COMMENTS_FILE, addComment, addReply, commentedText, deleteComment, deleteReply, editComment, editReply, formatComments,
  parseComments, recordAnswer, resolveAddressed, setStatus,
} from '../../shared/docs/comments.ts';
import type { ActionResult, Comment, CommentStatus, Reply } from '../../shared/docs/comments.ts';

const AT = '2026-01-01T00:00:00.000Z';
const LATER = '2026-01-02T00:00:00.000Z';

const userReply: Reply = { id: 'r1', author: 'user', text: 'also this', at: AT };
const claudeReply: Reply = { id: 'r2', author: 'claude', text: 'done', at: AT, change: { before: 'old', after: 'new' } };

function comment(fields: Partial<Comment> = {}): Comment {
  return {
    id: 'c1', report: 'week.md', number: 1, quote: 'old', heading: 'Status', before: 'the ', after: ' plan', text: 'fix',
    status: 'open', revision: 2, createdAt: AT, updatedAt: AT, replies: [], ...fields,
  };
}

function done(result: ActionResult): Comment[] {
  assert.ok(result.ok, result.ok ? '' : result.refusal.message);
  return result.comments;
}

const codeOf = (result: ActionResult) => (result.ok ? null : result.refusal.code);
const only = (result: ActionResult) => done(result)[0];
const STATUSES: CommentStatus[] = ['open', 'addressed', 'resolved'];

test('adds an open comment with revision 1 and the number after the highest one of its report', () => {
  const comments = [comment({ number: 3 }), comment({ id: 'c2', report: 'other.md', number: 9 })];
  const added = done(addComment(comments, { id: 'c3', report: 'week.md', quote: 'q', heading: '', before: '', after: '', text: 't' }, LATER))[2];
  assert.deepEqual([added.number, added.status, added.revision, added.createdAt, added.replies], [4, 'open', 1, LATER, []]);
});

test('keeps the numbers of the others after a delete and counts on from the highest', () => {
  const comments = [comment(), comment({ id: 'c2', number: 2 }), comment({ id: 'c3', number: 3 })];
  const left = done(deleteComment(comments, 'c2'));
  assert.deepEqual(left.map((c) => c.number), [1, 3]);
  const added = done(addComment(left, { id: 'c4', report: 'week.md', quote: 'q', heading: '', before: '', after: '', text: 't' }, LATER));
  assert.equal(added[2].number, 4);
});

test('edits and deletes an open comment, which stays open', () => {
  const edited = only(editComment([comment()], 'c1', 'changed', LATER));
  assert.deepEqual([edited.text, edited.status, edited.revision, edited.updatedAt], ['changed', 'open', 3, LATER]);
  assert.deepEqual(done(deleteComment([comment()], 'c1')), []);
});

test('refuses to edit or delete a comment that is not open', () => {
  for (const status of ['addressed', 'resolved'] as const) {
    assert.equal(codeOf(editComment([comment({ status })], 'c1', 'x', LATER)), 'not-open');
    assert.equal(codeOf(deleteComment([comment({ status })], 'c1')), 'not-open');
  }
});

test('a reply opens a comment of any status', () => {
  for (const status of STATUSES) {
    const replied = only(addReply([comment({ status })], 'c1', { id: 'r9', text: 'more' }, LATER));
    assert.deepEqual([replied.status, replied.revision], ['open', 3]);
    assert.deepEqual(replied.replies, [{ id: 'r9', author: 'user', text: 'more', at: LATER }]);
  }
});

test('edits and deletes an own reply at any status and leaves the status', () => {
  for (const status of STATUSES) {
    const comments = [comment({ status, replies: [userReply, claudeReply] })];
    const edited = only(editReply(comments, 'c1', 'r1', 'changed', LATER));
    assert.deepEqual([edited.status, edited.revision, edited.replies[0].text], [status, 3, 'changed']);
    const removed = only(deleteReply(comments, 'c1', 'r1', LATER));
    assert.deepEqual([removed.status, removed.revision, removed.replies], [status, 3, [claudeReply]]);
  }
});

test("refuses to edit or delete Claude's reply", () => {
  const comments = [comment({ replies: [claudeReply] })];
  assert.equal(codeOf(editReply(comments, 'c1', 'r2', 'x', LATER)), 'not-yours');
  assert.equal(codeOf(deleteReply(comments, 'c1', 'r2', LATER)), 'not-yours');
});

test('resolves an open or addressed comment', () => {
  for (const status of ['open', 'addressed'] as const) {
    const resolved = only(setStatus([comment({ status })], 'c1', 'resolved', LATER));
    assert.deepEqual([resolved.status, resolved.revision], ['resolved', 3]);
  }
});

test('reopens an addressed or resolved comment', () => {
  for (const status of ['addressed', 'resolved'] as const) {
    const reopened = only(setStatus([comment({ status })], 'c1', 'open', LATER));
    assert.deepEqual([reopened.status, reopened.revision], ['open', 3]);
  }
});

test('changes nothing when the comment already has the status', () => {
  const comments = [comment({ status: 'resolved' })];
  assert.equal(done(setStatus(comments, 'c1', 'resolved', LATER)), comments);
});

test('resolves all addressed comments of one report and no other comment', () => {
  const comments = [
    comment({ status: 'addressed' }), comment({ id: 'c2', status: 'open' }),
    comment({ id: 'c3', status: 'addressed' }), comment({ id: 'c4', report: 'other.md', status: 'addressed' }),
  ];
  const after = done(resolveAddressed(comments, 'week.md', LATER));
  assert.deepEqual(after.map((c) => c.status), ['resolved', 'open', 'resolved', 'addressed']);
  assert.deepEqual(after.map((c) => c.revision), [3, 2, 3, 2]);
});

test("Claude's answer addresses an open comment with the revision as read and keeps the revision", () => {
  const answered = only(recordAnswer([comment()], 'c1', { replyId: 'r3', revision: 2, text: 'done', after: 'new' }, LATER));
  assert.deepEqual([answered.status, answered.revision], ['addressed', 2]);
  assert.deepEqual(answered.replies, [{ id: 'r3', author: 'claude', text: 'done', at: LATER, change: { before: 'old', after: 'new' } }]);
});

test("a second edit takes Claude's last new text as the text before", () => {
  const answered = only(recordAnswer([comment({ replies: [claudeReply] })], 'c1', { replyId: 'r3', revision: 2, text: 'done', after: '' }, LATER));
  assert.deepEqual(answered.replies[1].change, { before: 'new', after: '' });
  assert.equal(commentedText(answered), '');
});

test("stores Claude's answer and leaves the status when the revision has changed", () => {
  const answered = only(recordAnswer([comment({ revision: 3 })], 'c1', { replyId: 'r3', revision: 2, text: 'done' }, LATER));
  assert.deepEqual([answered.status, answered.revision, answered.replies.length], ['open', 3, 1]);
});

test("Claude's question never changes the status", () => {
  for (const status of STATUSES) {
    const asked = only(recordAnswer([comment({ status })], 'c1', { replyId: 'r3', revision: 2, text: 'which?', question: true }, LATER));
    assert.deepEqual([asked.status, asked.revision], [status, 2]);
    assert.deepEqual(asked.replies[0], { id: 'r3', author: 'claude', text: 'which?', at: LATER, question: true });
  }
});

test('answers not found for a comment or reply that is gone', () => {
  const results = [
    editComment([], 'c1', 'x', AT), deleteComment([], 'c1'), addReply([], 'c1', { id: 'r', text: 'x' }, AT),
    setStatus([], 'c1', 'open', AT), recordAnswer([], 'c1', { replyId: 'r', revision: 1, text: 'x' }, AT),
    editReply([comment()], 'c1', 'r1', 'x', AT), deleteReply([comment()], 'c1', 'r1', AT),
  ];
  for (const result of results) assert.equal(codeOf(result), 'not-found');
});

test('does not change the comments it was given', () => {
  const comments = [comment({ replies: [userReply] })];
  const copy = structuredClone(comments);
  addReply(comments, 'c1', { id: 'r9', text: 'x' }, LATER);
  editReply(comments, 'c1', 'r1', 'x', LATER);
  resolveAddressed(comments, 'week.md', LATER);
  assert.deepEqual(comments, copy);
});

test('reads back what it writes, with and without a byte order mark', () => {
  const comments = [comment({ replies: [userReply, claudeReply, { id: 'r3', author: 'claude', text: '?', at: AT, question: true }] })];
  const text = formatComments(comments);
  assert.match(text, /\n  "version": 1,/);
  assert.deepEqual(done(parseComments(text)), comments);
  assert.deepEqual(done(parseComments(`\uFEFF${text}`)), comments);
});

test('refuses text that is broken, of another version or lacks a field', () => {
  const withComment = (value: unknown) => JSON.stringify({ version: 1, comments: [value] });
  const lacking: Partial<Comment> = comment();
  delete lacking.revision;
  const bad = [
    '{ not json', '[]', 'null', JSON.stringify({ version: 2, comments: [] }), JSON.stringify({ version: 1 }),
    withComment(lacking), withComment({ ...comment(), status: 'done' }), withComment({ ...comment(), number: '1' }),
    withComment({ ...comment(), replies: [{ ...userReply, author: 'bob' }] }),
    withComment({ ...comment(), replies: [{ ...claudeReply, change: { before: 'x' } }] }),
    withComment({ ...comment(), replies: [{ ...claudeReply, question: 'yes' }] }),
  ];
  for (const text of bad) {
    const result = parseComments(text);
    assert.equal(codeOf(result), 'comments-unreadable', text);
    assert.ok(!result.ok && result.refusal.message.includes(COMMENTS_FILE));
  }
});
