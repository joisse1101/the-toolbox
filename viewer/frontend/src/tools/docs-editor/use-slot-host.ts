import { useCallback, useState } from 'react';

/**
 * One element for the comment box that lives as long as its owner. Render the box into `host` with `createPortal` and pass
 * `slotRef` to `ReportMarkdown`, which puts `host` in the report's slot. A portal whose container changes starts over;
 * this container stays, so the box keeps its state when the slot is made again or moves.
 */
export function useSlotHost() {
  const [host] = useState(() => document.createElement('div'));
  const slotRef = useCallback((slot: HTMLDivElement | null) => {
    if (!slot) return undefined;
    slot.appendChild(host);
    return () => host.remove();
  }, [host]);
  return { host, slotRef };
}
