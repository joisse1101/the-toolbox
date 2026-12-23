import { useCallback, useEffect, useRef, useState } from 'react';
import { getComments, readReport } from '#frontend/src/shared/api/docs.ts';
import { messageOf } from '#frontend/src/shared/api/files.ts';
import type { CommentsReply } from '#shared/types.ts';
import { NO_COMMENTS, afterCommentsRead, afterWrite, createWriteGate } from './comments-reload.ts';
import type { CommentsResult } from './comments-reload.ts';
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

async function readComments(): Promise<CommentsResult> {
  try {
    return { ok: true, reply: await getComments() };
  } catch (err) {
    return { ok: false, message: messageOf(err) };
  }
}

// The report `name` and the comments of all reports, read now and again every POLL_MS while the page is visible. The next
// read is only planned once the last one has answered, so reads never overlap. With no name only the comments are read.
export function useReport(name: string | null) {
  const [shown, setShown] = useState<ShownReport | null>(null);
  const [state, setState] = useState(NO_COMMENTS);
  const [gate] = useState(createWriteGate);
  const openName = useRef(name);
  const pollNow = useRef<() => void>(() => {});

  useEffect(() => {
    openName.current = name;
    let stopped = false; // an answer that arrives after this is for an earlier report
    let reading = false;
    let isAgain = false; // a refresh was asked for while a read was under way
    let timer: number | undefined;

    const poll = async () => {
      if (reading) return;
      reading = true;
      window.clearTimeout(timer);
      const isCurrent = gate.read();
      const [report, comments] = await Promise.all([name === null ? null : read(name), readComments()]);
      reading = false;
      if (stopped) return;
      if (name !== null && report) setShown((before) => afterRead(before, name, report));
      if (isCurrent()) setState((before) => afterCommentsRead(before, name, comments));
      if (isAgain) {
        isAgain = false;
        void poll();
      } else if (document.visibilityState === 'visible') timer = window.setTimeout(poll, POLL_MS);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void poll();
      else window.clearTimeout(timer);
    };

    pollNow.current = () => {
      if (reading) isAgain = true;
      else void poll();
    };
    void poll();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      setState((before) => (before.notice ? { ...before, notice: null } : before));
    };
  }, [name, gate]);

  /** Reads again at once, for Try again. */
  const refresh = useCallback(() => pollNow.current(), []);
  const dismissNotice = useCallback(() => setState((before) => (before.notice ? { ...before, notice: null } : before)), []);

  /** Sends one of the comment requests and shows its answer. A failed request throws, after asking for a new read. */
  const write = useCallback(async (request: () => Promise<CommentsReply>) => {
    const done = gate.write();
    try {
      const reply = await request();
      setState((before) => afterWrite(before, openName.current, reply));
      done();
      return reply;
    } catch (err) {
      done();
      pollNow.current();
      throw err;
    }
  }, [gate]);

  return {
    /** null until the first answer for this report, and with no name. */
    shown: shown?.name === name ? shown : null,
    comments: state.reply,
    commentsError: state.error,
    gitTracked: state.gitTracked,
    notice: state.notice?.report === name ? state.notice : null,
    dismissNotice,
    refresh,
    write,
  };
}
