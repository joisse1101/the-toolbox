import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import {
  changeCommentStatus, deleteComment, deleteReply, resolveAddressedComments,
} from '#frontend/src/shared/api/docs.ts';
import type { Comment, Reply } from '#shared/docs/comments.ts';
import { COMMENTS_TAB_ID, cardTitleId, editButtonId, fieldId, replyButtonId } from './card-ids.ts';
import type { PrivateGuard, Refusal, TextKind } from './private-guard.ts';
import type { Actions } from './useActions.ts';
import { useFocusRequest } from './useFocusRequest.ts';
import type { useTextDrafts } from './useTextDrafts.ts';
import { editKey, replyEditKey, replyKey } from './typed-drafts.ts';

export const cardErrorKey = (commentId: string) => `card:${commentId}`;
export const RESOLVE_ALL_KEY = 'resolve-all';

// Everything the cards of the panel can do. Every write goes through `actions`, and every typed text through `guard`.
export function useCardControls(report: string, actions: Actions, text: ReturnType<typeof useTextDrafts>, guard: PrivateGuard) {
  const ask = useConfirm();
  const focus = useFocusRequest();
  const { run, clearError, holdBack } = actions;
  const { drafts, open, type, refuse, close } = text;

  const openBox = (key: string, comment: Comment, original: string, reply?: Reply) => {
    open(key, { text: original, original, comment, reply });
    focus(fieldId(key));
  };

  const save = async (key: string, kind: TextKind, request: (value: string) => ReturnType<PrivateGuard['addReply']>, commentId: string) => {
    const value = drafts[key]?.text;
    if (value === undefined || value.trim() === '') return;
    if (guard.check(value, kind)) {
      refuse(key);
      holdBack(key);
      return;
    }
    if (!(await run(key, () => request(value)))) return;
    close(key, value);
    focus(cardTitleId(commentId), COMMENTS_TAB_ID);
  };

  const cancel = (key: string, returnTo: string) => {
    close(key);
    clearError(key);
    focus(returnTo, COMMENTS_TAB_ID);
  };

  return {
    drafts,
    errors: actions.errors,
    type,
    /** Why the box's text is refused now; null before the first refused save and once the value is gone. */
    refusalOf(key: string, kind: TextKind): Refusal | null {
      const draft = drafts[key];
      return draft?.isRefused ? guard.check(draft.text, kind) : null;
    },
    openReply: (comment: Comment) => openBox(replyKey(comment.id), comment, ''),
    openEdit: (comment: Comment) => openBox(editKey(comment.id), comment, comment.text),
    openReplyEdit: (comment: Comment, reply: Reply) => openBox(replyEditKey(comment.id, reply.id), comment, reply.text, reply),
    cancelReply: (id: string) => cancel(replyKey(id), replyButtonId(id)),
    cancelEdit: (id: string) => cancel(editKey(id), editButtonId(id)),
    cancelReplyEdit: (id: string, replyId: string) => cancel(replyEditKey(id, replyId), cardTitleId(id)),
    saveReply: (id: string) => save(replyKey(id), 'reply', (value) => guard.addReply(id, value), id),
    saveEdit: (id: string) => save(editKey(id), 'comment', (value) => guard.changeCommentText(id, value), id),
    saveReplyEdit: (id: string, replyId: string) => save(replyEditKey(id, replyId), 'reply', (value) => guard.changeReply(id, replyId, value), id),
    async setStatus(id: string, status: 'open' | 'resolved') {
      if (await run(cardErrorKey(id), () => changeCommentStatus(id, status))) focus(cardTitleId(id), COMMENTS_TAB_ID);
    },
    async remove(comment: Comment) {
      const request = { title: `Delete comment ${comment.number}?`, message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true };
      if (!(await ask(request))) return;
      if (!(await run(cardErrorKey(comment.id), () => deleteComment(comment.id)))) return;
      for (const [key, draft] of Object.entries(drafts)) if (draft.comment.id === comment.id) close(key);
      focus(COMMENTS_TAB_ID);
    },
    async removeReply(comment: Comment, reply: Reply) {
      const request = { title: 'Delete this reply?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true };
      if (!(await ask(request))) return;
      if (!(await run(cardErrorKey(comment.id), () => deleteReply(comment.id, reply.id)))) return;
      close(replyEditKey(comment.id, reply.id));
      focus(cardTitleId(comment.id), COMMENTS_TAB_ID);
    },
    async resolveAll() {
      if (await run(RESOLVE_ALL_KEY, () => resolveAddressedComments(report))) focus(COMMENTS_TAB_ID);
    },
  };
}

export type CardControls = ReturnType<typeof useCardControls>;
