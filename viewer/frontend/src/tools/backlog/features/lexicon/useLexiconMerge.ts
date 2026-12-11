import { useCallback, useEffect, useState } from 'react';
import type { LexiconMergeStatus } from '#shared/types.ts';
import { FileApiError, lexiconMerge, lexiconMergePlan, messageOf } from '#frontend/src/shared/api/files.ts';
import type { MergeChoices } from './merge-choices.ts';
import { choicesToSend } from './merge-choices.ts';

export interface MergeNotice {
  kind: 'error' | 'info';
  text: string;
}

// What the Lexicon tab knows about the one-off merge of the per-backlog lexicons: the plan the server read (asked each time the tab
// opens, `active`), whether the data folder still waits for the merge, and the merge itself. `onMerged` reloads the lexicon and its
// suggestions; it is awaited before the plan is asked again, so the panel goes away only once the merged terms are on screen.
export function useLexiconMerge(active: boolean, onMerged: () => Promise<void>) {
  const [status, setStatus] = useState<LexiconMergeStatus | null>(null);
  const [notice, setNotice] = useState<MergeNotice | null>(null);
  const [working, setWorking] = useState(false);

  // Asks for the plan; a failure is shown and leaves the previous plan (or none) in place.
  const reload = useCallback(async (): Promise<boolean> => {
    try {
      setStatus(await lexiconMergePlan());
      return true;
    } catch (err) {
      setNotice({ kind: 'error', text: `Could not check for lexicons to merge: ${messageOf(err)}` });
      return false;
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    setNotice(null);
    reload();
  }, [active, reload]);

  // Sends the choices. A refusal (409: terms without a choice, or lexicons that changed since the plan) is shown with its reason
  // and the plan is asked again, because a changed plan has other versions to choose from.
  const merge = useCallback(async (fingerprint: string, choices: MergeChoices) => {
    setWorking(true);
    setNotice(null);
    try {
      const reply = await lexiconMerge(fingerprint, choicesToSend(status?.plan.conflicts ?? [], choices));
      await onMerged();
      if (reply.failed.length) {
        setNotice({ kind: 'error', text: `The merged lexicon is written, but ${reply.failed.map((f) => `${f.file} (${f.message})`).join(', ')} could not be finished. Fix that and choose Merge again.` });
      }
    } catch (err) {
      setNotice({ kind: 'error', text: messageOf(err) });
      if (!(err instanceof FileApiError) || err.status !== 409) return;
    } finally {
      setWorking(false);
    }
    await reload();
  }, [status, onMerged, reload]);

  return { status, notice, working, merge };
}
