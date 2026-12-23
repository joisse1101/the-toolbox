// What the page knows of the comments after a read or a write of them. Pure: useReport.ts holds the state.

import { nextNotice } from './comment-notice.ts';
import type { CommentNotice } from './comment-notice.ts';
import type { CommentsReply } from '#shared/types.ts';

export interface CommentsState {
  /** The last answer, without `gitTracked`. null until the first one. */
  reply: CommentsReply | null;
  /** Why the last read failed; null after a successful one. */
  error: string | null;
  /** Whether git tracks the comments file, as the last write said; null before the first write. */
  gitTracked: boolean | null;
  notice: CommentNotice | null;
}

export const NO_COMMENTS: CommentsState = { reply: null, error: null, gitTracked: null, notice: null };

export type CommentsResult = { ok: true; reply: CommentsReply } | { ok: false; message: string };

// The new state for an answer. The earlier reply object is kept when nothing in it differs.
function withReply(state: CommentsState, report: string | null, answer: CommentsReply): CommentsState {
  const { status, comments, message } = answer;
  const reply: CommentsReply = { status, comments, ...(message === undefined ? {} : { message }) };
  const before = state.reply;
  if (before && JSON.stringify(before) === JSON.stringify(reply)) return state;
  const earlier = before?.status === 'ok' ? before.comments : null;
  const notice = report === null || status !== 'ok' ? state.notice : nextNotice(state.notice, earlier, comments, report);
  return { ...state, reply, notice };
}

/** A failed read keeps the comments last read. When nothing changes, `state` itself is returned. */
export function afterCommentsRead(state: CommentsState, report: string | null, result: CommentsResult): CommentsState {
  if (!result.ok) return state.error === result.message ? state : { ...state, error: result.message };
  const next = withReply(state, report, result.reply);
  return next.error === null ? next : { ...next, error: null };
}

/** A write answers with the comments as the file holds them now, so they replace the shown ones. */
export function afterWrite(state: CommentsState, report: string | null, reply: CommentsReply): CommentsState {
  const next = withReply(state, report, reply);
  return { ...next, error: null, gitTracked: reply.gitTracked === true };
}

/**
 * Tells which read answers are older than a write. `read()` is called when a read is sent and returns a check for its
 * answer: false when a write was under way or started or ended since. `write()` returns the call that ends the write.
 */
export function createWriteGate() {
  let changes = 0;
  let pending = 0;
  return {
    write() {
      changes += 1;
      pending += 1;
      return () => {
        changes += 1;
        pending -= 1;
      };
    },
    read() {
      const sent = changes;
      return () => pending === 0 && changes === sent;
    },
  };
}
