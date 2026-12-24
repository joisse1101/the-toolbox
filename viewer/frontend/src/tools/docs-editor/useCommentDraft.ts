import { useCallback, useState } from 'react';
import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';
import { draftAfterReload, draftAfterSelection, openDraft } from './comment-draft.ts';
import type { CommentDraft } from './comment-draft.ts';

// The comment box's state for the report `name`, checked against `reportText` on every new read of the report.
export function useCommentDraft(name: string, reportText: ReportText | null) {
  const [draft, setDraft] = useState<CommentDraft | null>(null);
  const checked = draft && reportText ? draftAfterReload(draft, name, reportText) : draft;
  if (checked !== draft) setDraft(checked);

  /** Opens the box, or gives a box that lost its text the new one. */
  const select = useCallback((text: ReportText, range: TextRange) => {
    setDraft((before) => (before ? draftAfterSelection(before, text, range) : openDraft(name, text, range)));
  }, [name]);
  const type = useCallback((text: string) => setDraft((before) => before && { ...before, text }), []);
  const refuse = useCallback(() => setDraft((before) => before && { ...before, isRefused: true }), []);
  /** Closes the box. With `sent`, only while it still holds that text. */
  const close = useCallback((sent?: string) => {
    setDraft((before) => (sent === undefined || before?.text === sent ? null : before));
  }, []);

  return { draft: checked, select, type, refuse, close };
}
