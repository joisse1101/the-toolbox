import { useCallback, useEffect, useRef, useState } from 'react';
import { createFileStore, messageOf } from '#frontend/src/shared/api/files.ts';
import { parseDesignIndexCsv } from '#shared/design/design-index-csv.ts';
import type { DesignIndexRow } from '#shared/design/design-index-csv.ts';

const store = createFileStore('design-index');
const NO_ROWS: DesignIndexRow[] = [];

interface Answer { name: string | null; rows: DesignIndexRow[]; error: string | null }

const NO_ANSWER: Answer = { name: null, rows: NO_ROWS, error: null };

// The rows of the open backlog's design-index.csv, read when the backlog changes and whenever `reload` is called (the backlog
// tool calls it on tab focus). A missing file reads as empty text, which is no rows and no error. A file that cannot be read or
// parsed gives no rows and one message that names the file and the reason. `loaded` is false until a read of the open backlog
// has answered; a later read keeps the earlier answer until it answers. The file is never written.
export function useDesignIndex(current: string | null) {
  const [answer, setAnswer] = useState<Answer>(NO_ANSWER);
  // The newest request wins, so a slow read of a backlog the user has left cannot overwrite the open one.
  const latest = useRef(0);
  const mounted = useRef(false);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    if (!current) {
      setAnswer(NO_ANSWER);
      return;
    }
    let next: Answer;
    try {
      const text = await store.read(current);
      next = { name: current, rows: text.trim() ? parseDesignIndexCsv(text) : NO_ROWS, error: null };
    } catch (err) {
      next = { name: current, rows: NO_ROWS, error: `design-index.csv could not be read: ${messageOf(err)}` };
    }
    if (mounted.current && request === latest.current) setAnswer(next);
  }, [current]);

  useEffect(() => {
    void reload(); // a change of backlog starts a newer request, which drops the older one
  }, [reload]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; }; // after unmount no read may set state
  }, []);

  const loaded = current !== null && answer.name === current;
  const { rows, error } = loaded ? answer : NO_ANSWER; // never another backlog's answer
  return { rows, error, loaded, reload };
}

export type DesignIndex = ReturnType<typeof useDesignIndex>;
