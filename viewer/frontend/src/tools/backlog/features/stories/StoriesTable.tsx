import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { storyIssues, storyLabel } from '#shared/backlog/model.ts';
import { issueClass, rowTooltip } from '#frontend/src/tools/backlog/shared/issues.ts';
import StateMark from '#frontend/src/shared/ui/StateMark.tsx';
import ResizeHandle from '#frontend/src/shared/ui/ResizeHandle.tsx';
import { COLUMNS, CHECK_WIDTH, COLUMN_LIMITS } from './storiesColumns.ts';
import type { Column } from './storiesColumns.ts';
import type { SortDir } from './story-table.ts';
import type { Story } from '#shared/types.ts';
import { hasGapWarning, statusClass, statusTooltip } from './story-status.ts';
import type { StatusEntry } from './story-status.ts';
import StatusWord from './StatusWord.tsx';

const TIP_GAP = 4; // the gap between the cell and its tooltip (space-1)
const TIP_EDGE = 12; // the least room kept between the tooltip and the window edge
const TIP_CLOSE_DELAY_MS = 150; // lets the pointer cross the gap from the mark into the tooltip

// The Status cell: the status's word with an icon, and a warning sign beside a planned story whose design has gaps. The mark
// takes keyboard focus. Its tooltip is a manual popover (top layer), so the cell's `overflow: hidden` cannot clip it; it shows
// on hover and focus. It hides on blur and Escape, and shortly after the pointer leaves the mark or the tooltip, so the pointer
// can move into the tooltip to read or select text.
function StatusCell({ entry }: { entry: StatusEntry | undefined }) {
  const [open, setOpen] = useState(false);
  const mark = useRef<HTMLSpanElement>(null);
  const tipEl = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const tipId = useId();

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const openTip = () => {
    cancelClose();
    setOpen(true);
  };
  const closeSoon = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), TIP_CLOSE_DELAY_MS);
  };
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useLayoutEffect(() => {
    const markEl = mark.current;
    const tip = tipEl.current;
    if (!open || !markEl || !tip) return;
    tip.showPopover();
    // Anchored under the cell and right-aligned to it, kept inside the window.
    const rect = (markEl.closest('td') ?? markEl).getBoundingClientRect();
    const fitsBelow = rect.bottom + TIP_GAP + tip.offsetHeight <= window.innerHeight;
    const top = fitsBelow ? rect.bottom + TIP_GAP : Math.max(0, rect.top - TIP_GAP - tip.offsetHeight);
    const left = Math.max(0, Math.min(rect.right - tip.offsetWidth, window.innerWidth - tip.offsetWidth - TIP_EDGE));
    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    // Keyboard focus can scroll the table to its cell, and that scroll event arrives after this effect: listening from the
    // next frame on keeps it from closing the tooltip it has just opened.
    const listen = window.requestAnimationFrame(() => window.addEventListener('scroll', close, true));
    window.addEventListener('resize', close);
    return () => {
      window.cancelAnimationFrame(listen);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      tip.hidePopover();
    };
  }, [open]);

  // An empty title stops this cell inheriting the row's title (the completeness reasons), so the browser's native tooltip
  // does not show beside this one, and a blank cell has none at all.
  if (!entry) return <td title="" />;
  const tip = statusTooltip(entry);
  return (
    <td title="">
      <span
        ref={mark} className={`status-mark ${statusClass(entry.status)}`} tabIndex={0} aria-describedby={tipId}
        onMouseEnter={openTip} onMouseLeave={closeSoon} onFocus={openTip} onClick={openTip} onBlur={() => { cancelClose(); setOpen(false); }}
      >
        <StatusWord status={entry.status} />
        {hasGapWarning(entry) && (
          <span className="status-warning">
            <span aria-hidden="true">{'⚠'}</span><span className="sr-only">Warning: the design has gaps</span>
          </span>
        )}
      </span>
      <div ref={tipEl} id={tipId} className="status-tip" role="tooltip" popover="manual" onMouseEnter={cancelClose} onMouseLeave={() => { cancelClose(); setOpen(false); }}>
        <p className={`status-tip-summary ${statusClass(entry.status)}`}>{tip.summary}</p>
        {tip.sections.map((section) => (
          <div key={section.heading} className="status-tip-section">
            <p className={section.items.length > 0 ? 'status-tip-heading' : undefined}>{section.heading}</p>
            {section.items.length > 0 && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}
          </div>
        ))}
        <p className="status-tip-next">{tip.next}</p>
      </div>
    </td>
  );
}

const FROZEN_TICK_HINT = 'A frozen story cannot be changed in bulk';

// A cell's tooltip: its full text (the cell may be cut off), then the row's completeness reasons.
const cellTitle = (text: string, rowTip: string | undefined) => [text, rowTip].filter(Boolean).join('\n\n') || undefined;

// The read-only table: tick column, sortable headers with resize handles, one row per story.
// `wrapRef`, `tableRef` and `selectAllRef` are the refs StoriesTab measures and updates.
export default function StoriesTable({ rows, statuses, tickable, problems, checked, shownChecked, sort, widthOf, wrapRef, tableRef, selectAllRef, onSort, onResize, onCommitWidths, onFit, onCheckAll, onTick, onOpen }: {
  rows: Story[]; statuses: ReadonlyMap<number, StatusEntry>; tickable: number[]; problems: ReadonlyMap<number, string[]>; checked: ReadonlySet<number>; shownChecked: number;
  sort: { key: string; dir: SortDir } | null; widthOf: (column: Column) => number;
  wrapRef: RefObject<HTMLDivElement | null>; tableRef: RefObject<HTMLTableElement | null>; selectAllRef: RefObject<HTMLInputElement | null>;
  onSort: (key: string) => void; onResize: (key: string, width: number) => void; onCommitWidths: () => void; onFit: (key: string) => void;
  onCheckAll: (on: boolean, ids: number[]) => void; onTick: (id: number, on: boolean, shift: boolean) => void; onOpen: (id: number) => void;
}) {
  return (
    <div className="table-wrap" ref={wrapRef}>
      <table className="stories-table" ref={tableRef}>
        <colgroup>
          <col style={{ width: CHECK_WIDTH }} />
          {COLUMNS.map((column) => <col key={column.key} style={{ width: widthOf(column) }} />)}
        </colgroup>
        <thead>
          <tr>
            <th className="check">
              <input
                type="checkbox" id="selectAll" aria-label="Select all stories" ref={selectAllRef}
                checked={tickable.length > 0 && shownChecked === tickable.length} disabled={!tickable.length}
                onChange={(e) => onCheckAll(e.target.checked, tickable)}
              />
            </th>
            {COLUMNS.map((column) => {
              const { key, label, className, fixed } = column;
              const sorted = sort?.key === key;
              const sortState = sorted ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none';
              return (
                <th key={key} className={className} aria-sort={sortState}>
                  <button type="button" className="link-btn" onClick={() => onSort(key)} title={`Sort by ${label}`}>
                    {label}
                    {sorted && <span className="sort-arrow" aria-hidden="true">{sort!.dir === 'asc' ? '▲' : '▼'}</span>}
                  </button>
                  {!fixed && (
                    <ResizeHandle
                      className="column-handle" label={`Resize the ${label} column`} value={widthOf(column)} {...COLUMN_LIMITS}
                      onChange={(w) => onResize(key, w)} onCommit={onCommitWidths} onReset={() => onFit(key)}
                    />
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody id="storiesBody">
          {rows.map((s) => {
            const { errors, warnings } = storyIssues(s, problems.get(s.id));
            const on = checked.has(s.id);
            const tip = rowTooltip(s, errors, warnings);
            return (
              <tr key={s.id} className={[issueClass(errors, warnings), on ? 'checked' : ''].join(' ').trim()} title={tip}>
                <td className="check">
                  <input
                    type="checkbox" aria-label={`Select ${storyLabel(s)}`} checked={on}
                    disabled={s.frozen} title={s.frozen ? FROZEN_TICK_HINT : undefined}
                    onChange={() => {}}
                    onClick={(e) => onTick(s.id, e.currentTarget.checked, e.shiftKey)}
                  />
                </td>
                <td title={cellTitle(s.code, tip)}>{s.frozen && <span className="frozen-mark" title="Frozen: reference only, read-only" aria-label="Frozen">{'❄'}</span>}{s.code}</td>
                <td title={cellTitle(s.epic, tip)}>{s.epic}</td>
                <td title={cellTitle(s.feature, tip)}>{s.feature}</td>
                <td title={cellTitle(storyLabel(s), tip)}><button type="button" className="link-btn" onClick={() => onOpen(s.id)}><StateMark kind={issueClass(errors, warnings)} iconOnly />{storyLabel(s)}</button></td>
                <td className="num">{s.points}</td>
                <td title={cellTitle(s.dependsOn.join(', '), tip)}>{s.dependsOn.join(', ')}</td>
                <StatusCell entry={statuses.get(s.id)} />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
