import { useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';
import EmptyState from '#frontend/src/shared/ui/EmptyState.tsx';
import type { ReportEntry } from '#shared/types.ts';
import Outline from './Outline.tsx';
import ReportList from './ReportList.tsx';
import ReportView from './ReportView.tsx';
import { buildOutline } from './report-markdown.ts';
import { useReport } from './useReport.ts';
import styles from './docs-editor.module.css';

interface DocumentsTabProps {
  folder: string;
  reports: ReportEntry[];
  onChangeFolder: () => void;
  onRefresh: () => void;
}

// The list and outline beside the report that the address names (`?report=`).
export default function DocumentsTab({ folder, reports, onChangeFolder, onRefresh }: DocumentsTabProps) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('report');
  const first = reports[0]?.name ?? null;
  const name = requested ?? first;
  const isListed = reports.some((report) => report.name === name);
  const openName = isListed ? name : null;
  const shown = useReport(openName);
  const content = shown?.content ?? null;
  const outline = useMemo(() => (content === null ? [] : buildOutline(content)), [content]);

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

  if (first === null) {
    return (
      <section className="card">
        <EmptyState title="No Markdown files in this folder" help="The folder is linked, but it holds no .md files.">
          <div className={`${styles.quote} ${styles.mono}`}>{folder}</div>
          <div className={styles.inline}>
            <button type="button" className="primary" onClick={onChangeFolder}>Change folder</button>
            <button type="button" onClick={onRefresh}>Refresh</button>
          </div>
        </EmptyState>
      </section>
    );
  }

  return (
    <div className={styles.reader}>
      <aside className={styles.stack} aria-label="Documents and outline">
        <ReportList folder={folder} reports={reports} current={openName} onChangeFolder={onChangeFolder} onRefresh={onRefresh} />
        <Outline entries={outline} />
      </aside>
      <div className={`${styles.stack} ${styles.reportColumn}`} ref={reportColumn}>
        {openName === null ? (
          <section className="card">
            <p className={styles.flush} role="status">This report is no longer in the folder.</p>
          </section>
        ) : (
          <ReportView name={openName} shown={shown} />
        )}
      </div>
    </div>
  );
}
