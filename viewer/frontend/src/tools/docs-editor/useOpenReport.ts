import { useEffect, useState } from 'react';
import type { SetURLSearchParams } from 'react-router';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';

const DISCARD = {
  title: 'Open another report?',
  message: 'What you typed is not saved and will be lost.',
  confirmLabel: 'Discard',
  danger: true,
};

/**
 * The report to show for the report the address names (`wanted`). With typed text the earlier report stays until the
 * user agrees to lose it, and on Cancel the address goes back to it. This also covers the browser's Back button.
 */
export function useOpenReport(wanted: string | null, isTyping: boolean, setParams: SetURLSearchParams) {
  const ask = useConfirm();
  const [name, setName] = useState(wanted);
  if (wanted !== name && !isTyping) setName(wanted);
  const isAsking = wanted !== name && isTyping;

  useEffect(() => {
    if (!isAsking) return undefined;
    let isStale = false; // the address changed again before the answer
    void ask(DISCARD).then((yes) => {
      if (isStale) return;
      if (yes) setName(wanted);
      else setParams(name === null ? {} : { report: name }, { replace: true });
    });
    return () => { isStale = true; };
  }, [isAsking, wanted, name, ask, setParams]);

  return name;
}
