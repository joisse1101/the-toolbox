import { NoticeCard, UnreadableComments } from './CommentMessages.tsx';
import { lostText } from './placeholder-fields.ts';
import type { useReport } from './useReport.ts';
import styles from './docs-editor.module.css';

interface ReportNoticesProps {
  data: ReturnType<typeof useReport>;
  /** How many values have no place in the report. */
  lostCount: number;
}

// The warnings and Claude's notice between the report's header and its text.
export default function ReportNotices({ data, lostCount }: ReportNoticesProps) {
  const { comments, commentsError, gitTracked, notice, refresh } = data;
  const isUnreadable = comments?.status === 'unreadable';
  return (
    <>
      {lostCount > 0 && (
        <div className="warning" role="status"><strong>⚠ The file changed on disk.</strong> {lostText(lostCount)} See the Placeholders panel.</div>
      )}
      {isUnreadable && <UnreadableComments detail={comments?.message} onRetry={refresh} />}
      {commentsError !== null && <p className={`warning ${styles.flush}`} role="status">The comments could not be read. {commentsError}</p>}
      {gitTracked === true && (
        <p className={`warning ${styles.flush}`} role="status">⚠ Git tracks .doc-comments.json in this folder, so your comments can be committed.</p>
      )}
      {notice && !isUnreadable && <NoticeCard key={notice.claude} notice={notice} />}
    </>
  );
}
