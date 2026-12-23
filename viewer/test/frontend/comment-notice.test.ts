import test from 'node:test';
import assert from 'node:assert/strict';
import type { Comment, CommentStatus } from '#shared/docs/comments.ts';
import { nextNotice, openCounts } from '#frontend/src/tools/docs-editor/comment-notice.ts';
import { NO_COMMENTS, afterCommentsRead, afterWrite, createWriteGate } from '#frontend/src/tools/docs-editor/comments-reload.ts';

const comment = (id: string, status: CommentStatus, report = 'week.md'): Comment => ({
  id, report, number: 1, quote: 'q', heading: '', before: '', after: '', text: 't', status, revision: 1,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', replies: [],
});
const ok = (...comments: Comment[]) => ({ status: 'ok' as const, comments });
const read = (...comments: Comment[]) => ({ ok: true as const, reply: ok(...comments) });

test('the notice counts the comments addressed between two reads, with the totals', () => {
  const before = [comment('a', 'open'), comment('b', 'open'), comment('c', 'open'), comment('d', 'resolved'), comment('x', 'open', 'other.md')];
  const after = [comment('a', 'addressed'), comment('b', 'addressed'), comment('c', 'open'), comment('d', 'resolved'), comment('x', 'addressed', 'other.md')];

  assert.deepEqual(nextNotice(null, before, after, 'week.md'), { report: 'week.md', ids: ['a', 'b'], claude: 2, addressed: 2, open: 1, resolved: 1 });
});

test('there is no notice on the first read, for the user\'s own changes or for another report', () => {
  const addressed = [comment('a', 'addressed')];

  assert.equal(nextNotice(null, null, addressed, 'week.md'), null);
  assert.equal(nextNotice(null, addressed, [comment('a', 'resolved')], 'week.md'), null);
  assert.equal(nextNotice(null, [comment('a', 'addressed')], [comment('a', 'open'), comment('b', 'open')], 'week.md'), null);
  assert.equal(nextNotice(null, [comment('a', 'open', 'other.md')], [comment('a', 'addressed', 'other.md')], 'week.md'), null);
});

test('a notice grows with later answers, follows the totals and stays the same object when nothing changes', () => {
  const first = nextNotice(null, [comment('a', 'open'), comment('b', 'open')], [comment('a', 'addressed'), comment('b', 'open')], 'week.md');
  const same = nextNotice(first, [comment('a', 'addressed'), comment('b', 'open')], [comment('a', 'addressed'), comment('b', 'open')], 'week.md');
  const grown = nextNotice(first, [comment('a', 'addressed'), comment('b', 'open')], [comment('a', 'resolved'), comment('b', 'addressed')], 'week.md');

  assert.equal(same, first);
  assert.deepEqual(grown, { report: 'week.md', ids: ['a', 'b'], claude: 2, addressed: 1, open: 0, resolved: 1 });
});

test('open comments are counted per report, and not at all for an unreadable file', () => {
  const counts = openCounts(ok(comment('a', 'open'), comment('b', 'open'), comment('c', 'resolved'), comment('d', 'addressed', 'other.md')));

  assert.equal(counts?.get('week.md'), 2);
  assert.equal(counts?.get('other.md'), undefined);
  assert.equal(openCounts({ status: 'unreadable', comments: [] }), null);
  assert.equal(openCounts(null), null);
});

test('an unchanged or failed read keeps the state and the comments', () => {
  const state = afterCommentsRead(NO_COMMENTS, 'week.md', read(comment('a', 'open')));
  const failed = afterCommentsRead(state, 'week.md', { ok: false, message: 'gone' });

  assert.equal(state.notice, null);
  assert.equal(afterCommentsRead(state, 'week.md', read(comment('a', 'open'))), state);
  assert.equal(failed.reply, state.reply);
  assert.equal(failed.error, 'gone');
  assert.equal(afterCommentsRead(failed, 'week.md', { ok: false, message: 'gone' }), failed);
  assert.equal(afterCommentsRead(failed, 'week.md', read(comment('a', 'open'))).error, null);
});

test('a write replaces the comments and says whether git tracks the file', () => {
  const state = afterCommentsRead(NO_COMMENTS, 'week.md', read(comment('a', 'open')));
  const written = afterWrite(state, 'week.md', { ...ok(comment('a', 'resolved')), gitTracked: true });
  const later = afterCommentsRead(written, 'week.md', read(comment('a', 'resolved')));

  assert.equal(written.reply?.comments[0].status, 'resolved');
  assert.equal(written.notice, null);
  assert.equal(written.gitTracked, true);
  assert.equal(later, written);
});

test('a file that was unreadable gives no notice when it is read again', () => {
  const broken = afterCommentsRead(NO_COMMENTS, 'week.md', { ok: true, reply: { status: 'unreadable', comments: [], message: 'broken' } });

  assert.equal(afterCommentsRead(broken, 'week.md', read(comment('a', 'addressed'))).notice, null);
});

test('an answer to a read that was sent before or during a write is dropped', () => {
  const gate = createWriteGate();
  const beforeWrite = gate.read();
  const done = gate.write();
  const duringWrite = gate.read();

  assert.equal(beforeWrite(), false);
  assert.equal(duringWrite(), false);
  done();
  assert.equal(beforeWrite(), false);
  assert.equal(duringWrite(), false);
  assert.equal(gate.read()(), true);
});
