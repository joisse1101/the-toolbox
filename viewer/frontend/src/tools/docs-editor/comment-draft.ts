// The comment that is being typed in the comment box, and what a new read of the report or a new selection does to it.
// Pure: useCommentDraft.ts holds the state.

import { findQuote } from '#shared/docs/find-quote.ts';
import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';
import { quoteOf } from './comment-marks.ts';

export interface CommentDraft extends ReturnType<typeof quoteOf> {
  report: string;
  text: string;
  /** The selected text is no longer in the report. Only a new selection ends this. */
  isLost: boolean;
  /** A save was refused for a private value, so the text is checked as it is typed. */
  isRefused?: boolean;
}

export function openDraft(report: string, text: ReportText, range: TextRange): CommentDraft {
  return { report, ...quoteOf(text, range), text: '', isLost: false };
}

/** Where the draft's text is in the report, or null when it is not there. */
export function draftRange(text: ReportText, draft: Pick<CommentDraft, 'quote' | 'heading' | 'before' | 'after'>): TextRange | null {
  const { quote, heading, before, after } = draft;
  return findQuote(text, { quote, heading, before, after, replies: [] });
}

/**
 * The draft after the report `report` was read as `text`. Another report drops it. While the text is still there the
 * stored words around it follow the report; `draft` itself is returned when nothing changes.
 */
export function draftAfterReload(draft: CommentDraft, report: string, text: ReportText): CommentDraft | null {
  if (draft.report !== report) return null;
  if (draft.isLost) return draft;
  const range = draftRange(text, draft);
  if (!range) return { ...draft, isLost: true };
  const found = quoteOf(text, range);
  const isSame = found.quote === draft.quote && found.heading === draft.heading && found.before === draft.before && found.after === draft.after;
  return isSame ? draft : { ...draft, ...found };
}

/** A selection is taken over only while the text is lost, and the typed text stays. */
export function draftAfterSelection(draft: CommentDraft, text: ReportText, range: TextRange): CommentDraft {
  return draft.isLost ? { ...draft, ...quoteOf(text, range), isLost: false } : draft;
}
