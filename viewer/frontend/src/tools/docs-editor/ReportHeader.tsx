import { openCountText } from './comment-notice.ts';
import styles from './docs-editor.module.css';

interface ReportHeaderProps {
  name: string;
  /** Open comments of this report; null when there is no count to show. */
  open: number | null;
  isUnreadable: boolean;
  onHandOver: () => void;
}

export default function ReportHeader({ name, open, isUnreadable, onHandOver }: ReportHeaderProps) {
  let reason: string | undefined;
  if (isUnreadable) reason = 'The comments file cannot be read';
  else if (open === null) reason = 'The comments are not read yet';
  else if (open === 0) reason = 'There are no open comments';
  return (
    <section className={`card ${styles.cardPart}`}>
      <div className={styles.headBar}>
        <h2 className={`${styles.mono} ${styles.flush}`}>{name}</h2>
        <button type="button" disabled={reason !== undefined} title={reason} onClick={onHandOver}>
          {reason === undefined ? `Hand to Claude (${open})` : 'Hand to Claude'}
        </button>
      </div>
      {(isUnreadable || open !== null) && <div className={styles.quote}>{open === null ? 'Comments unavailable' : openCountText(open)}</div>}
    </section>
  );
}
