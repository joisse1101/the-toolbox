// The replies and edits being typed, and which cards the panel shows for them. Pure: useTextDrafts.ts holds the state.

import type { Comment, Reply } from '#shared/docs/comments.ts';

export interface TextDraft {
  text: string;
  /** What the box held when it opened. */
  original: string;
  /** The comment, and the reply being edited, as they were when the box opened, to show them if they are deleted. */
  comment: Comment;
  reply?: Reply;
  /** A save was refused for a private value, so the text is checked as it is typed. */
  isRefused?: boolean;
}

export type TextDrafts = Readonly<Record<string, TextDraft>>;

export const replyKey = (commentId: string) => `reply:${commentId}`;
export const editKey = (commentId: string) => `edit:${commentId}`;
export const replyEditKey = (commentId: string, replyId: string) => `reply-edit:${commentId}:${replyId}`;

export const isTyped = ({ text, original }: Pick<TextDraft, 'text' | 'original'>): boolean => text.trim() !== original.trim();

export interface Card {
  comment: Comment;
  /** The comment is no longer in the file, and is shown for the text typed on it. */
  isGone: boolean;
}

/** The cards in number order: the resolved comments only when asked for or while something is being typed on them. */
export function cardsOf(comments: readonly Comment[], drafts: TextDrafts, showResolved: boolean): Card[] {
  const open = Object.values(drafts);
  const typedOn = new Set(open.map((draft) => draft.comment.id));
  const cards: Card[] = comments
    .filter((comment) => showResolved || comment.status !== 'resolved' || typedOn.has(comment.id))
    .map((comment) => ({ comment, isGone: false }));
  const present = new Set(comments.map((comment) => comment.id));
  for (const { comment } of open) {
    if (present.has(comment.id)) continue;
    present.add(comment.id);
    cards.push({ comment, isGone: true });
  }
  return cards.sort((a, b) => a.comment.number - b.comment.number);
}

/** The comment's replies, and those that were deleted while being edited. */
export function repliesOf(comment: Comment, drafts: TextDrafts): Reply[] {
  const gone = Object.values(drafts).flatMap((draft) =>
    draft.comment.id === comment.id && draft.reply && !comment.replies.some((reply) => reply.id === draft.reply?.id) ? [draft.reply] : [],
  );
  return gone.length ? [...comment.replies, ...gone] : comment.replies;
}
