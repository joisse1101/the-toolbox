import { Link } from 'react-router';
import type { ReportEntry } from '#shared/types.ts';
import styles from './docs-editor.module.css';

interface ReportListProps {
  folder: string;
  reports: ReportEntry[];
  /** The open report. */
  current: string | null;
  onChangeFolder: () => void;
  onRefresh: () => void;
}

export default function ReportList({ folder, reports, current, onChangeFolder, onRefresh }: ReportListProps) {
  return (
    <section className={`card ${styles.stack}`}>
      <div>
        <h2 className={styles.flush}>Documents</h2>
        <div className={`${styles.quote} ${styles.mono}`}>{folder}</div>
      </div>
      <ul className={styles.sideList}>
        {reports.map(({ name }) => (
          <li key={name}>
            <Link to={{ search: `?${new URLSearchParams({ report: name })}` }} aria-current={name === current ? 'page' : undefined}>
              <span className={styles.mono}>{name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className={styles.inline}>
        <button type="button" onClick={onChangeFolder}>Change folder</button>
        <button type="button" onClick={onRefresh}>Refresh</button>
      </div>
    </section>
  );
}
