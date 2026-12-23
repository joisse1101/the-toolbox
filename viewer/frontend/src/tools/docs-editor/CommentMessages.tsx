// What the page says about the comments above the report.
import { useState } from 'react';
import { openDocsFolder } from '#frontend/src/shared/api/docs.ts';
import { messageOf } from '#frontend/src/shared/api/files.ts';
import type { CommentNotice } from './comment-notice.ts';
import styles from './docs-editor.module.css';

/** The comments file cannot be read. `detail` is what the server says about it. */
export function UnreadableComments({ detail, onRetry }: { detail?: string; onRetry: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const openFolder = async () => {
    setError(null);
    try {
      await openDocsFolder();
    } catch (err) {
      setError(messageOf(err));
    }
  };
  return (
    <div className={`error ${styles.cardPart}`} role="alert">
      <div className={styles.measure}>
        <strong>✕ The comments file cannot be read.</strong> <span className={styles.mono}>.doc-comments.json</span> in the linked folder is not valid.
        {' '}Adding comments and handing over are off, so the file is not overwritten.
      </div>
      {detail && <div className={styles.quote}>{detail}</div>}
      <div className={styles.inline}>
        <button type="button" onClick={onRetry}>Try again</button>
        <button type="button" onClick={openFolder}>Open folder</button>
      </div>
      {error !== null && <div>✕ {error}</div>}
    </div>
  );
}

/** Claude addressed comments. Give it `key={notice.claude}`, so that the time is that of the latest change. */
export function NoticeCard({ notice }: { notice: CommentNotice }) {
  const [time] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const { claude, addressed, open, resolved } = notice;
  return (
    <div className="card" role="status">
      <strong>The file changed on disk at {time}.</strong> Claude addressed {claude} {claude === 1 ? 'comment' : 'comments'}.
      {' '}Now: {addressed} addressed, {open} open, {resolved} resolved.
    </div>
  );
}
