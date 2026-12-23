import { useCallback, useEffect, useRef, useState } from 'react';
import { getDocs, linkDocsFolder } from '#frontend/src/shared/api/docs.ts';
import { messageOf } from '#frontend/src/shared/api/files.ts';
import type { DocsReply } from '#shared/types.ts';

// The linked folder and its reports, read on load, on `refresh` and whenever the page becomes visible again.
export function useDocsFolder() {
  const [docs, setDocs] = useState<DocsReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const newest = useRef(0); // the number of the newest request; an older answer is dropped

  const refresh = useCallback(async () => {
    const request = ++newest.current;
    try {
      const reply = await getDocs();
      if (request !== newest.current) return;
      setDocs(reply);
      setError(null);
    } catch (err) {
      if (request === newest.current) setError(messageOf(err));
    }
  }, []);

  // Resolves to null when the folder is linked, else to the reason it was refused.
  const link = useCallback(async (dir: string): Promise<string | null> => {
    try {
      const reply = await linkDocsFolder(dir);
      newest.current += 1;
      setDocs(reply);
      setError(null);
      return null;
    } catch (err) {
      return messageOf(err);
    }
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    void refresh();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [refresh]);

  return { docs, error, refresh, link };
}
