import { useCallback, useState } from 'react';
import type { TextDraft, TextDrafts } from './typed-drafts.ts';

// The open reply and edit boxes with their typed text, above the cards so that a new read never clears it.
export function useTextDrafts() {
  const [drafts, setDrafts] = useState<TextDrafts>({});

  const open = useCallback((key: string, draft: TextDraft) => {
    setDrafts((before) => (before[key] ? before : { ...before, [key]: draft }));
  }, []);
  const type = useCallback((key: string, text: string) => {
    setDrafts((before) => (before[key] ? { ...before, [key]: { ...before[key], text } } : before));
  }, []);
  const refuse = useCallback((key: string) => {
    setDrafts((before) => (before[key] ? { ...before, [key]: { ...before[key], isRefused: true } } : before));
  }, []);
  /** Closes the box. With `sent`, only while it still holds that text. */
  const close = useCallback((key: string, sent?: string) => {
    setDrafts((before) => {
      if (!before[key] || (sent !== undefined && before[key].text !== sent)) return before;
      return Object.fromEntries(Object.entries(before).filter(([other]) => other !== key));
    });
  }, []);

  return { drafts, open, type, refuse, close };
}
