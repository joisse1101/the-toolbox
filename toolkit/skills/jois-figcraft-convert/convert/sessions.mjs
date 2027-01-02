// The browser sessions that the converter has open, so that a run that is stopped closes them: a session outlives the program that
// opened it. Windows gives a program that is ended by force no signal, so such a run still leaves its session.

import { openSession as open } from '../../jois-story-plan/canvas-export/browser.mjs';

const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'];
const opened = new Set();

export async function openSession(start = open) {
  // Kept from the start of the opening, which takes seconds, so that a signal in that time closes it too.
  const starting = start();
  opened.add(starting);
  try {
    const session = await starting;
    const close = async () => {
      await session.close();
      opened.delete(starting);
    };
    return { ...session, close };
  } catch (error) {
    opened.delete(starting);
    throw error;
  }
}

export async function closeSessions() {
  await Promise.all([...opened].map((starting) => starting.then((session) => session.close()).catch(() => {})));
  opened.clear();
}

export function closeOnSignal(target = process) {
  let stopping = false;
  for (const signal of SIGNALS) {
    target.on(signal, async () => {
      if (stopping) return;
      stopping = true;
      await closeSessions();
      target.exit(130);
    });
  }
}
