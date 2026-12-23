// The only way from the tool to the four requests that send text the user typed. Each one checks the text first, so a
// text that holds a private value is never sent. The caller says where the values are read from.

import { addComment, addReply, changeCommentText, changeReply } from '#frontend/src/shared/api/docs.ts';
import { privateValuesOf } from '#shared/docs/placeholder-values.ts';
import { findPrivateValue, replacePrivateValue } from '#shared/docs/private-values.ts';
import type { PrivateValue } from '#shared/docs/private-values.ts';
import type { CommentsReply, NewCommentRequest } from '#shared/types.ts';
import type { ValuesStore } from './values-store.ts';

export interface GuardedValue extends PrivateValue {
  /** Where a [TBC] value is. */
  label?: string;
  /** The report the value is saved for, when it is not the open one. */
  report?: string;
}

/** What the text is, as the message calls it. */
export type TextKind = 'comment' | 'reply';

export interface Refusal {
  /** Why the text is not saved. It never holds the value. */
  message: string;
  placeholder: string;
  /** The text with the placeholder written in place of the value. */
  replaced: string;
}

export class RefusedTextError extends Error {}

/**
 * The values of the open report and then of every other listed report of the folder, as the store holds them now. A
 * report whose saved values cannot be read adds none.
 */
export function valuesToCheck(store: Pick<ValuesStore, 'read'>, folder: string, openReport: string, listed: readonly string[]): GuardedValue[] {
  return [openReport, ...listed.filter((name) => name !== openReport)].flatMap((name) => {
    const saved = store.read(folder, name);
    if (saved.status !== 'ok') return [];
    const values = privateValuesOf(saved.entry);
    return name === openReport ? values : values.map((item) => ({ ...item, report: name }));
  });
}

function messageFor(kind: TextKind, { placeholder, label, report }: GuardedValue): string {
  const where = label === undefined ? '' : ` (${label})`;
  const source = report === undefined ? '' : ` in ${report}`;
  return `Your ${kind} holds your value for ${placeholder}${where}${source}. Comments are written to a file in the folder, so write ${placeholder} instead.`;
}

/** `values` is called at each check, so that a value saved a moment ago counts. */
export function createPrivateGuard(values: () => readonly GuardedValue[]) {
  const check = (text: string, kind: TextKind): Refusal | null => {
    const match = findPrivateValue(text, values());
    if (!match) return null;
    return { message: messageFor(kind, match.found), placeholder: match.found.placeholder, replaced: replacePrivateValue(text, match) };
  };

  const send = (text: string, kind: TextKind, request: () => Promise<CommentsReply>): Promise<CommentsReply> => {
    const refusal = check(text, kind);
    return refusal ? Promise.reject(new RefusedTextError(refusal.message)) : request();
  };

  return {
    check,
    addComment: (comment: NewCommentRequest) => send(comment.text, 'comment', () => addComment(comment)),
    changeCommentText: (id: string, text: string) => send(text, 'comment', () => changeCommentText(id, text)),
    addReply: (id: string, text: string) => send(text, 'reply', () => addReply(id, text)),
    changeReply: (id: string, replyId: string, text: string) => send(text, 'reply', () => changeReply(id, replyId, text)),
  };
}

export type PrivateGuard = ReturnType<typeof createPrivateGuard>;
