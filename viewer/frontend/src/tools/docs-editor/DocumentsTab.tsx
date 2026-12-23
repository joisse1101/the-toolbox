import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import EmptyState from '#frontend/src/shared/ui/EmptyState.tsx';
import type { ReportEntry } from '#shared/types.ts';
import { changeFolderId } from './DocsTabs.tsx';
import Outline from './Outline.tsx';
import ReportList from './ReportList.tsx';
import ReportArea from './ReportArea.tsx';
import { openCounts } from './comment-notice.ts';
import { buildOutline } from './report-markdown.ts';
import { placesOf } from './report-places.ts';
import type { ShownSaveState } from './useActions.ts';
import { useOpenReport } from './useOpenReport.ts';
import { useReport } from './useReport.ts';
import { useUnfilledCounts } from './useUnfilledCounts.ts';
import styles from './docs-editor.module.css';

// Whether the top of `element` is on screen, in the upper third.
function isNearTop(element: HTMLElement) {
  const { top } = element.getBoundingClientRect();
  return top >= 0 && top <= window.innerHeight / 3;
}

interface DocumentsTabProps {
  folder: string;
  reports: ReportEntry[];
  onChangeFolder: () => void;
  onRefresh: () => void;
  onSave: (state: ShownSaveState) => void;
  /** Whether a comment, reply or edit is typed and not saved. */
  isTyping: boolean;
  onTyped: (typed: boolean) => void;
}

// The list and outline, the report that the address names (`?report=`), and its comments.
export default function DocumentsTab({ folder, reports, onChangeFolder, onRefresh, onSave, isTyping, onTyped }: DocumentsTabProps) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('report');
  const first = reports[0]?.name ?? null;
  const name = useOpenReport(requested ?? first, isTyping, setParams);
  const isListed = reports.some((report) => report.name === name);
  // With typed text a report that left the folder stays open, so that the text is not lost.
  const openName = isListed || isTyping ? name : null;
  const data = useReport(openName);
  const { shown, comments } = data;
  const content = shown?.content ?? null;
  const outline = useMemo(() => (content === null ? [] : buildOutline(content)), [content]);
  const places = useMemo(() => (content === null ? null : placesOf(content)), [content]);
  const unfilled = useUnfilledCounts(folder, reports, openName, places);

  // The first report, opened by default, is named in the address without adding a history entry.
  useEffect(() => {
    if (requested === null && first !== null) setParams({ report: first }, { replace: true });
  }, [requested, first, setParams]);

  // Another report starts at its top. A reload of the same one leaves the scroll alone.
  const reportColumn = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const column = reportColumn.current;
    if (column && column.getBoundingClientRect().top < 0) column.scrollIntoView();
  }, [openName]);

  // A report picked in the list is brought into view, which matters when the columns are stacked. This waits for the
  // first answer, because the outline above the report changes the height when it arrives.
  const [choice, setChoice] = useState<{ name: string } | null>(null);
  const handledChoice = useRef<{ name: string } | null>(null);
  const hasAnswer = shown !== null;
  useEffect(() => {
    const column = reportColumn.current;
    if (!column || !choice || choice === handledChoice.current || choice.name !== openName || !hasAnswer) return;
    handledChoice.current = choice;
    if (!isNearTop(column)) column.scrollIntoView();
  }, [choice, openName, hasAnswer]);

  if (first === null && !isTyping) {
    return (
      <section className="card">
        <EmptyState title="No Markdown files in this folder" help="The folder is linked, but it holds no .md files.">
          <div className={`${styles.quote} ${styles.mono}`}>{folder}</div>
          <div className={styles.inline}>
            <button type="button" className="primary" id={changeFolderId('documents')} onClick={onChangeFolder}>Change folder</button>
            <button type="button" onClick={onRefresh}>Refresh</button>
          </div>
        </EmptyState>
      </section>
    );
  }

  return (
    <div className={styles.reader}>
      <aside className={styles.stack} aria-label="Documents and outline">
        <ReportList folder={folder} reports={reports} current={openName} counts={openCounts(comments)} unfilled={unfilled} onChoose={(chosen) => setChoice({ name: chosen })} onChangeFolder={onChangeFolder} onRefresh={onRefresh} />
        <Outline entries={outline} />
      </aside>
      {openName === null ? (
        <div className={`${styles.stack} ${styles.reportColumn}`} ref={reportColumn}>
          <section className="card">
            <p className={styles.flush} role="status">This report is no longer in the folder.</p>
          </section>
        </div>
      ) : (
        <ReportArea
          key={openName} folder={folder} name={openName} reportNames={reports.map((report) => report.name)} places={places} data={data} columnRef={reportColumn} onSave={onSave} onTyped={onTyped}
        />
      )}
    </div>
  );
}
