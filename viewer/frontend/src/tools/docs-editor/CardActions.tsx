import type { Comment } from '#shared/docs/comments.ts';
import { editButtonId, replyButtonId } from './card-ids.ts';
import { replyKey } from './typed-drafts.ts';
import type { CardControls } from './useCardControls.ts';
import styles from './docs-editor.module.css';

// What can be done with a comment in its status.
export default function CardActions({ comment, controls }: { comment: Comment; controls: CardControls }) {
  const { id, number, status } = comment;
  return (
    <div className={styles.inline}>
      {!controls.drafts[replyKey(id)] && <button type="button" id={replyButtonId(id)} aria-label={`Reply to comment ${number}`} onClick={() => controls.openReply(comment)}>Reply</button>}
      {status !== 'resolved' && <button type="button" aria-label={`Resolve comment ${number}`} onClick={() => controls.setStatus(id, 'resolved')}>Resolve</button>}
      {status !== 'open' && <button type="button" aria-label={`Reopen comment ${number}`} onClick={() => controls.setStatus(id, 'open')}>Reopen</button>}
      {status === 'open' && (
        <>
          <button type="button" id={editButtonId(id)} className={`link-btn ${styles.small}`} aria-label={`Edit comment ${number}`} onClick={() => controls.openEdit(comment)}>Edit</button>
          <button type="button" className={`link-btn ${styles.small}`} aria-label={`Delete comment ${number}`} onClick={() => controls.remove(comment)}>Delete</button>
        </>
      )}
    </div>
  );
}
