import { useEffect, useRef, useState } from 'react';
import type { FocusEvent } from 'react';
import { DESIGN_INDEX_STATUSES, STORY_STATUSES, statusClass, statusLabel } from './story-status.ts';
import type { StoryStatus } from './story-status.ts';
import { statusFilterText } from './story-table.ts';
import StatusWord from './StatusWord.tsx';

// The Status filter: a button that opens a list of the statuses with tick boxes. The list closes on Escape (focus goes back
// to the button), on a pointer press outside and when keyboard focus leaves it. While the design index cannot be read, the
// statuses it decides are disabled and keep their ticks.
export default function StatusFilter({ ticked, designReadable, onChange }: {
  ticked: readonly StoryStatus[]; designReadable: boolean; onChange: (ticked: StoryStatus[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const names = STORY_STATUSES.filter((s) => ticked.includes(s)).map(statusLabel).join(', ') || 'All';

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current!.contains(e.target as Node)) setOpen(false);
    };
    // On the document, because a press on the list's own padding leaves focus on the page.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current!.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Only focus that moves to another element closes the list: a press on plain text has none, and Safari gives no focus to a
  // clicked box.
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  };
  const toggle = (status: StoryStatus, on: boolean) => onChange(on ? [...ticked, status] : ticked.filter((s) => s !== status));

  return (
    <div className="status-filter" ref={root} onBlur={onBlur}>
      <label htmlFor="filterStatus">Status</label>
      <button
        type="button" id="filterStatus" className="status-filter-button" ref={button} aria-expanded={open} aria-controls="filterStatusList"
        aria-label={`Status filter: ${names}`} onClick={() => setOpen((cur) => !cur)}
      >
        <span className="status-filter-text">{statusFilterText(ticked)}</span>
        <span aria-hidden="true">▾</span>
      </button>
      <fieldset id="filterStatusList" className="status-filter-list" hidden={!open}>
        <legend className="sr-only">Show stories with these statuses</legend>
        {STORY_STATUSES.map((status) => {
          const unknown = !designReadable && DESIGN_INDEX_STATUSES.includes(status);
          return (
            <label key={status} className="status-option">
              <input
                type="checkbox" checked={ticked.includes(status)} disabled={unknown} aria-describedby={unknown ? 'filterStatusNote' : undefined}
                onChange={(e) => toggle(status, e.target.checked)}
              />
              <span className={statusClass(status)}><StatusWord status={status} /></span>
            </label>
          );
        })}
        {!designReadable && <p id="filterStatusNote" className="status-filter-note muted">The disabled statuses are unavailable until design-index.csv can be read.</p>}
      </fieldset>
    </div>
  );
}
