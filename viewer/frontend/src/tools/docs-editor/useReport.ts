import { useEffect, useState } from 'react';
import { readReport } from '#frontend/src/shared/api/docs.ts';
import { messageOf } from '#frontend/src/shared/api/files.ts';
import { afterRead } from './report-reload.ts';
import type { ReadResult, ShownReport } from './report-reload.ts';

const POLL_MS = 3000;

async function read(name: string): Promise<ReadResult> {
  try {
    return { ok: true, content: (await readReport(name)).content };
  } catch (err) {
    return { ok: false, message: messageOf(err) };
  }
}

// The report `name`, read now and again every POLL_MS while the page is visible. The next read is only planned once the
// last one has answered, so reads never overlap. null until the first answer, and with no name.
export function useReport(name: string | null): ShownReport | null {
  const [shown, setShown] = useState<ShownReport | null>(null);

  useEffect(() => {
    if (name === null) return undefined;
    let stopped = false; // an answer that arrives after this is for an earlier report
    let reading = false;
    let timer: number | undefined;

    const poll = async () => {
      if (reading) return;
      reading = true;
      window.clearTimeout(timer);
      const result = await read(name);
      reading = false;
      if (stopped) return;
      setShown((before) => afterRead(before, name, result));
      if (document.visibilityState === 'visible') timer = window.setTimeout(poll, POLL_MS);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void poll();
      else window.clearTimeout(timer);
    };

    void poll();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [name]);

  return shown?.name === name ? shown : null;
}
