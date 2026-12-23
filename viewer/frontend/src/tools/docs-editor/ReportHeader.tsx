import type { ReactNode } from 'react';
import ViewSwitch from './ViewSwitch.tsx';
import { openCountText } from './comment-notice.ts';
import { toFillText } from './placeholder-fields.ts';
import type { ShownView } from './placeholder-fields.ts';
import styles from './docs-editor.module.css';

interface ReportHeaderProps {
  name: string;
  /** Open comments of this report; null when there is no count to show. */
  open: number | null;
  isUnreadable: boolean;
  /** Placeholders left to fill; null before the report is read. */
  unfilled: number | null;
  view: ShownView;
  onView: (view: ShownView) => void;
  onHandOver: () => void;
  /** The button that makes a file, after the others. */
  generate: ReactNode;
}

export default function ReportHeader({ name, open, isUnreadable, unfilled, view, onView, onHandOver, generate }: ReportHeaderProps) {
  let reason: string | undefined;
  if (isUnreadable) reason = 'The comments file cannot be read';
  else if (open === null) reason = 'The comments are not read yet';
  else if (open === 0) reason = 'There are no open comments';
  let comments: string | null = null;
  if (open !== null) comments = openCountText(open);
  else if (isUnreadable) comments = 'Comments unavailable';
  const line = [comments, unfilled === null ? null : toFillText(unfilled)].filter((part) => part !== null).join(' · ');
  return (
    <section className={`card ${styles.cardPart} ${styles.headCard}`}>
      <div className={styles.headBar}>
        <h2 className={`${styles.mono} ${styles.flush}`}>{name}</h2>
        <div className={styles.inline}>
          <ViewSwitch view={view} onChoose={onView} />
          <button type="button" disabled={reason !== undefined} title={reason} onClick={onHandOver}>
            {reason === undefined ? `Hand to Claude (${open})` : 'Hand to Claude'}
          </button>
          {generate}
        </div>
      </div>
      {line !== '' && <div className={styles.quote}>{line}</div>}
    </section>
  );
}
