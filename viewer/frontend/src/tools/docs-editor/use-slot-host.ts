import { useCallback, useLayoutEffect, useState } from 'react';

/**
 * One element for the comment box that lives as long as its owner. Render the box into `host` with `createPortal` and pass
 * `slotRef` to `ReportMarkdown`, which puts `host` in the report's slot. A portal whose container changes starts over;
 * this container stays, so the box keeps its state when the slot is made again or moves.
 *
 * Moving an element takes the focus from what is in it, so a render that moves `host` gives the focus back. For that the
 * component that calls this hook must be the one that renders the slot.
 */
export function useSlotHost() {
  const [host] = useState(() => document.createElement('div'));
  const slotRef = useCallback((slot: HTMLDivElement | null) => {
    if (!slot) return undefined;
    slot.appendChild(host);
    return () => host.remove();
  }, [host]);

  // Read while rendering, before the page changes.
  const focused = host.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
  useLayoutEffect(() => {
    if (focused && host.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
  });

  return { host, slotRef };
}
