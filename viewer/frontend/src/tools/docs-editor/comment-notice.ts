// What the page says about the comments after a new read of them, and how many are open in each report. Pure.

import type { Comment, CommentStatus } from '#shared/docs/comments.ts';
import type { CommentsReply } from '#shared/types.ts';

export interface CommentNotice {
  report: string;
  /** The comments Claude addressed since the notice first showed. `claude` is how many they are. */
  ids: string[];
  claude: number;
  /** The report's comments by status now. */
  addressed: number;
  open: number;
  resolved: number;
}

/**
 * The notice for the open report after its comments changed from `before` to `after`. Only Claude can make a comment
 * addressed, so the user's own writes add nothing. `before` is null on the first read, which gives no notice. An earlier
 * `notice` of the same report grows; `notice` itself is returned when nothing in it changes.
 */
export function nextNotice(notice: CommentNotice | null, before: readonly Comment[] | null, after: readonly Comment[], report: string): CommentNotice | null {
  const earlier = notice?.report === report ? notice : null;
  if (before === null) return earlier;
  const mine = after.filter((comment) => comment.report === report);
  const wasAddressed = new Set(before.filter((comment) => comment.status === 'addressed').map((comment) => comment.id));
  const added = mine
    .filter((comment) => comment.status === 'addressed' && !wasAddressed.has(comment.id) && !earlier?.ids.includes(comment.id))
    .map((comment) => comment.id);
  const ids = [...(earlier?.ids ?? []), ...added];
  if (!ids.length) return null;
  const count = (status: CommentStatus) => mine.filter((comment) => comment.status === status).length;
  const totals = { addressed: count('addressed'), open: count('open'), resolved: count('resolved') };
  const isSame = earlier !== null && !added.length
    && earlier.addressed === totals.addressed && earlier.open === totals.open && earlier.resolved === totals.resolved;
  return isSame ? earlier : { report, ids, claude: ids.length, ...totals };
}

/**
 * Open comments by report name; a report that is not in the map has none. null when there is no count to show: before the
 * first read, and when the comments file cannot be read.
 */
export function openCounts(reply: CommentsReply | null): ReadonlyMap<string, number> | null {
  if (reply?.status !== 'ok') return null;
  const counts = new Map<string, number>();
  for (const { report, status } of reply.comments) {
    if (status === 'open') counts.set(report, (counts.get(report) ?? 0) + 1);
  }
  return counts;
}

export const openCountText = (count: number): string => `${count} open ${count === 1 ? 'comment' : 'comments'}`;
