import { useEffect, useSyncExternalStore } from 'react';
import { getPrograms } from '#frontend/src/shared/api/docs.ts';
import type { ProgramsReply } from '#shared/types.ts';

interface Programs {
  /** The last answer; null before the first one. */
  found: ProgramsReply | null;
  /** The server could not be asked, so nothing is known to be missing. */
  isFailed: boolean;
}

// Kept across reports, until the page is loaded again.
let programs: Programs = { found: null, isFailed: false };
let asked = 0;
let isAsking = false;
const listeners = new Set<() => void>();

function set(next: Programs) {
  programs = next;
  listeners.forEach((listener) => listener());
}

/** Asks the server again and gives what is known then. Only the answer to the last question counts. */
export async function checkPrograms(): Promise<ProgramsReply | null> {
  asked += 1;
  const question = asked;
  isAsking = true;
  let next: Programs;
  try {
    next = { found: await getPrograms(), isFailed: false };
  } catch {
    next = { found: programs.found, isFailed: true };
  }
  if (question !== asked) return programs.found;
  isAsking = false;
  set(next);
  return next.found;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Which programs that make files the server finds. Asked when first used. */
export function usePrograms(): Programs {
  const state = useSyncExternalStore(subscribe, () => programs);
  useEffect(() => {
    if (!programs.found && !isAsking) void checkPrograms();
  }, []);
  return state;
}
