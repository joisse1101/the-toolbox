import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import {
  addReply, changeCommentStatus, changeCommentText, changeReply, deleteComment, deleteReply, resolveAddressedComments,
} from '#frontend/src/shared/api/docs.ts';
import type { Comment, Reply } from '#shared/docs/comments.ts';
import { PANEL_HEADING_ID, cardTitleId, editButtonId, fieldId, replyButtonId } from './card-ids.ts';
import type { Actions } from './useActions.ts';
import { useFocusRequest } from './useFocusRequest.ts';
import type { useTextDrafts } from './useTextDrafts.ts';
import { editKey, replyEditKey, replyKey } from './typed-drafts.ts';

export const cardErrorKey = (commentId: string) => `card:${commentId}`;
export const RESOLVE_ALL_KEY = 'resolve-all';

// Everything the cards of the panel can do. Every write goes through `actions`.
export function useCardControls(report: string, actions: Actions, text: ReturnType<typeof useTextDrafts>) {
  const ask = useConfirm();
  const focus = useFocusRequest();
  const { run, clearError } = actions;
  const { drafts, open, type, close } = text;

  const openBox = (key: string, comment: Comment, original: string, reply?: Reply) => {
    open(key, { text: original, original, comment, reply });
    focus(fieldId(key));
  };

  const save = async (key: string, request: (value: string) => ReturnType<typeof addReply>, commentId: string) => {
    const value = drafts[key]?.text;
    if (value === undefined || value.trim() === '') return;
    if (!(await run(key, () => request(value)))) return;
    close(key, value);
    focus(cardTitleId(commentId), PANEL_HEADING_ID);
  };

  const cancel = (key: string, returnTo: string) => {
    close(key);
    clearError(key);
    focus(returnTo, PANEL_HEADING_ID);
  };

  return {
    drafts,
    errors: actions.errors,
    type,
    openReply: (comment: Comment) => openBox(replyKey(comment.id), comment, ''),
    openEdit: (comment: Comment) => openBox(editKey(comment.id), comment, comment.text),
    openReplyEdit: (comment: Comment, reply: Reply) => openBox(replyEditKey(comment.id, reply.id), comment, reply.text, reply),
    cancelReply: (id: string) => cancel(replyKey(id), replyButtonId(id)),
    cancelEdit: (id: string) => cancel(editKey(id), editButtonId(id)),
    cancelReplyEdit: (id: string, replyId: string) => cancel(replyEditKey(id, replyId), cardTitleId(id)),
    saveReply: (id: string) => save(replyKey(id), (value) => addReply(id, value), id),
    saveEdit: (id: string) => save(editKey(id), (value) => changeCommentText(id, value), id),
    saveReplyEdit: (id: string, replyId: string) => save(replyEditKey(id, replyId), (value) => changeReply(id, replyId, value), id),
    async setStatus(id: string, status: 'open' | 'resolved') {
      if (await run(cardErrorKey(id), () => changeCommentStatus(id, status))) focus(cardTitleId(id), PANEL_HEADING_ID);
    },
    async remove(comment: Comment) {
      const request = { title: `Delete comment ${comment.number}?`, message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true };
      if (!(await ask(request))) return;
      if (!(await run(cardErrorKey(comment.id), () => deleteComment(comment.id)))) return;
      for (const [key, draft] of Object.entries(drafts)) if (draft.comment.id === comment.id) close(key);
      focus(PANEL_HEADING_ID);
    },
    async removeReply(comment: Comment, reply: Reply) {
      const request = { title: 'Delete this reply?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true };
      if (!(await ask(request))) return;
      if (!(await run(cardErrorKey(comment.id), () => deleteReply(comment.id, reply.id)))) return;
      close(replyEditKey(comment.id, reply.id));
      focus(cardTitleId(comment.id), PANEL_HEADING_ID);
    },
    async resolveAll() {
      if (await run(RESOLVE_ALL_KEY, () => resolveAddressedComments(report))) focus(PANEL_HEADING_ID);
    },
  };
}

export type CardControls = ReturnType<typeof useCardControls>;
