import { useCallback, useEffect, useRef, useState } from 'react';
import { createFileStore, messageOf } from '#frontend/src/shared/api/files.ts';
import { parseDesignIndexCsv } from '#shared/design/design-index-csv.ts';
import type { DesignIndexRow } from '#shared/design/design-index-csv.ts';

const store = createFileStore('design-index');
const NO_ROWS: DesignIndexRow[] = [];

// The rows of the open backlog's design-index.csv, read when the backlog changes and whenever `reload` is called (the backlog
// tool calls it on tab focus). A missing file reads as empty text, which is no rows and no error. A file that cannot be read or
// parsed gives no rows and one message that names the file and the reason. The file is never written.
export function useDesignIndex(current: string | null) {
  const [state, setState] = useState<{ rows: DesignIndexRow[]; error: string | null }>({ rows: NO_ROWS, error: null });
  // The newest request wins, so a slow read of a backlog the user has left cannot overwrite the open one.
  const latest = useRef(0);
  const mounted = useRef(false);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    if (!current) {
      setState({ rows: NO_ROWS, error: null });
      return;
    }
    let next: { rows: DesignIndexRow[]; error: string | null };
    try {
      const text = await store.read(current);
      next = { rows: text.trim() ? parseDesignIndexCsv(text) : NO_ROWS, error: null };
    } catch (err) {
      next = { rows: NO_ROWS, error: `design-index.csv could not be read: ${messageOf(err)}` };
    }
    if (mounted.current && request === latest.current) setState(next);
  }, [current]);

  useEffect(() => {
    void reload(); // a change of backlog starts a newer request, which drops the older one
  }, [reload]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; }; // after unmount no read may set state
  }, []);

  return { rows: state.rows, error: state.error, reload };
}
