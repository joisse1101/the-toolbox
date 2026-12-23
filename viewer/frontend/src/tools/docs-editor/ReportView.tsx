import { ReportMarkdown } from './report-markdown.ts';
import type { ShownReport } from './report-reload.ts';
import styles from './docs-editor.module.css';

// The open report's name, what went wrong with the last read, and the rendered text.
export default function ReportView({ name, shown }: { name: string; shown: ShownReport | null }) {
  const content = shown?.content ?? null;
  const error = shown?.error ?? null;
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
          <ReportMarkdown content={content} />
        </article>
      )}
    </>
  );
}
