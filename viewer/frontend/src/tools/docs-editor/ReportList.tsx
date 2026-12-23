import { Link } from 'react-router';
import type { ReportEntry } from '#shared/types.ts';
import { openCountText } from './comment-notice.ts';
import { changeFolderId } from './DocsTabs.tsx';
import styles from './docs-editor.module.css';

interface ReportListProps {
  folder: string;
  reports: ReportEntry[];
  /** The open report. */
  current: string | null;
  /** Open comments by report name; null when there is no count to show. */
  counts: ReadonlyMap<string, number> | null;
  /** The user picked a report in the list. */
  onChoose: (name: string) => void;
  onChangeFolder: () => void;
  onRefresh: () => void;
}

export default function ReportList({ folder, reports, current, counts, onChoose, onChangeFolder, onRefresh }: ReportListProps) {
  return (
    <section className={`card ${styles.stack}`}>
      <div>
        <h2 className={styles.flush}>Documents</h2>
        <div className={`${styles.quote} ${styles.mono}`}>{folder}</div>
      </div>
      <ul className={styles.sideList}>
        {reports.map(({ name }) => (
          <li key={name}>
            <Link to={{ search: `?${new URLSearchParams({ report: name })}` }} aria-current={name === current ? 'page' : undefined} onClick={() => onChoose(name)}>
              <span className={styles.mono}>{name}</span>
              {counts && <span className={styles.count}>{openCountText(counts.get(name) ?? 0)}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <div className={styles.inline}>
        <button type="button" id={changeFolderId('documents')} onClick={onChangeFolder}>Change folder</button>
        <button type="button" onClick={onRefresh}>Refresh</button>
      </div>
    </section>
  );
}
