import EmptyState from '#frontend/src/shared/ui/EmptyState.tsx';
import type { Comment } from '#shared/docs/comments.ts';
import CommentCard from './CommentCard.tsx';
import { PANEL_HEADING_ID } from './card-ids.ts';
import { cardsOf } from './typed-drafts.ts';
import { RESOLVE_ALL_KEY } from './useCardControls.ts';
import type { CardControls } from './useCardControls.ts';
import styles from './docs-editor.module.css';

interface CommentPanelProps {
  /** The open report's comments; null before the first read. */
  comments: readonly Comment[] | null;
  isUnreadable: boolean;
  lost: ReadonlySet<string>;
  currentId: string | null;
  showResolved: boolean;
  onShowResolved: (show: boolean) => void;
  onChoose: (id: string) => void;
  controls: CardControls;
}

function PanelBody({ comments, lost, currentId, showResolved, onShowResolved, onChoose, controls }: CommentPanelProps & { comments: readonly Comment[] }) {
  const cards = cardsOf(comments, controls.drafts, showResolved);
  const count = (status: Comment['status']) => comments.filter((comment) => comment.status === status).length;
  const addressed = count('addressed');
  const resolved = count('resolved');
  const error = controls.errors[RESOLVE_ALL_KEY];
  if (!comments.length && !cards.length) return <EmptyState title="No comments yet" help="Select text in the document to comment on it." />;
  return (
    <>
      {addressed > 0 && (
        <div className={styles.headBar}>
          <span className={styles.quote}>{addressed} addressed · {count('open')} open</span>
          <button type="button" onClick={controls.resolveAll}>Resolve all addressed</button>
        </div>
      )}
      {error !== undefined && <div className="error" role="alert">✕ {error}</div>}
      {cards.map(({ comment, isGone }) => (
        <CommentCard
          key={comment.id} comment={comment} isGone={isGone} isCurrent={comment.id === currentId} isLost={lost.has(comment.id)}
          onChoose={onChoose} controls={controls}
        />
      ))}
      <div className={styles.inline}>
        <button type="button" aria-pressed={showResolved} disabled={!resolved && !showResolved} onClick={() => onShowResolved(!showResolved)}>
          {showResolved ? 'Hide resolved' : `Show resolved (${resolved})`}
        </button>
      </div>
    </>
  );
}

// The open report's comments beside it, in number order.
export default function CommentPanel(props: CommentPanelProps) {
  const { comments, isUnreadable, controls, showResolved } = props;
  const shown = comments && !isUnreadable ? cardsOf(comments, controls.drafts, showResolved).length : null;
  return (
    <aside className={`card ${styles.stack} ${styles.panel}`} aria-label="Side panel">
      <h2 className={styles.flush} id={PANEL_HEADING_ID} tabIndex={-1}>{shown === null ? 'Comments' : `Comments (${shown})`}</h2>
      {isUnreadable && <EmptyState title="Comments unavailable" help="Fix the file, then try again." />}
      {!isUnreadable && comments === null && <p className="muted" role="status">Reading the comments…</p>}
      {!isUnreadable && comments !== null && <PanelBody {...props} comments={comments} />}
    </aside>
  );
}
