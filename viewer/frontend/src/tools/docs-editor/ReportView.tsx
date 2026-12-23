import { useMemo } from 'react';
import type { Comment } from '#shared/docs/comments.ts';
import { placeComments } from './comment-marks.ts';
import { ReportMarkdown, buildReportText } from './report-markdown.ts';
import type { ShownReport } from './report-reload.ts';
import styles from './docs-editor.module.css';

// The open report's name, what went wrong with the last read, and the rendered text with the commented parts highlighted.
export default function ReportView({ name, shown, comments }: { name: string; shown: ShownReport | null; comments?: readonly Comment[] }) {
  const content = shown?.content ?? null;
  const error = shown?.error ?? null;
  const reportText = useMemo(() => (content === null ? null : buildReportText(content)), [content]);
  const marks = useMemo(() => {
    const unresolved = comments?.filter((comment) => comment.report === name && comment.status !== 'resolved') ?? [];
    return reportText === null ? [] : placeComments(reportText, unresolved).marks;
  }, [reportText, comments, name]);
  return (
    <>
      <section className="card">
        <h2 className={`${styles.mono} ${styles.flush}`}>{name}</h2>
      </section>
      {error !== null && content !== null && <p className={`warning ${styles.flush}`} role="status">The report could not be reloaded. {error}</p>}
      {error !== null && content === null && <p className={`error ${styles.flush}`} role="alert">The report could not be read. {error}</p>}
      {error === null && content === null && <p className={`muted ${styles.flush}`} role="status">Reading the report…</p>}
      {content !== null && (
        <article className={styles.sheet} aria-label="Rendered Markdown">
          <ReportMarkdown content={content} marks={marks} />
        </article>
      )}
    </>
  );
}
