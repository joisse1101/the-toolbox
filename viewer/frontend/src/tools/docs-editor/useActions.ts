import { useCallback, useRef, useState } from 'react';
import { messageOf } from '#frontend/src/shared/api/files.ts';
import type { CommentsReply } from '#shared/types.ts';

export type SaveState = 'saving' | 'saved' | 'failed';
/** null when there is nothing to say: a text was refused, so nothing was sent. */
export type ShownSaveState = SaveState | null;
export type Write = (request: () => Promise<CommentsReply>) => Promise<CommentsReply>;

// The comment requests of the controls. Each control has a key: its request is not sent again while one is under way, and
// the reason it failed is kept under that key.
export function useActions(write: Write, onSave: (state: ShownSaveState) => void) {
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const running = useRef(new Set<string>());

  const clearError = useCallback((key: string) => {
    setErrors((before) => Object.fromEntries(Object.entries(before).filter(([other]) => other !== key)));
  }, []);

  /** For a text that is not sent: what an earlier save said no longer applies to it. */
  const holdBack = useCallback((key: string) => {
    clearError(key);
    onSave(null);
  }, [clearError, onSave]);

  /** Resolves to the answer, or to null when the request failed or one for `key` was under way. */
  const run = useCallback(async (key: string, request: () => Promise<CommentsReply>) => {
    if (running.current.has(key)) return null;
    running.current.add(key);
    clearError(key);
    onSave('saving');
    try {
      const reply = await write(request);
      onSave('saved');
      return reply;
    } catch (err) {
      setErrors((before) => ({ ...before, [key]: messageOf(err) }));
      onSave('failed');
      return null;
    } finally {
      running.current.delete(key);
    }
  }, [write, onSave, clearError]);

  return { errors, run, clearError, holdBack };
}

export type Actions = ReturnType<typeof useActions>;
