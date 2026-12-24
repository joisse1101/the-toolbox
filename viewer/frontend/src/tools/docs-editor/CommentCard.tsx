import type { Comment, CommentStatus } from '#shared/docs/comments.ts';
import CardActions from './CardActions.tsx';
import ReplyView from './ReplyView.tsx';
import TextEditor from './TextEditor.tsx';
import { cardId, cardTitleId, fieldId } from './card-ids.ts';
import { quoteLine } from './comment-marks.ts';
import { editKey, repliesOf, replyKey } from './typed-drafts.ts';
import { cardErrorKey } from './useCardControls.ts';
import type { CardControls } from './useCardControls.ts';
import styles from './docs-editor.module.css';

const STATUS_TEXT: Record<CommentStatus, string> = { open: 'Open', addressed: 'Addressed', resolved: 'Resolved' };

interface CommentCardProps {
  comment: Comment;
  isGone: boolean;
  isCurrent: boolean;
  isLost: boolean;
  onChoose: (id: string) => void;
  controls: CardControls;
}

export default function CommentCard({ comment, isGone, isCurrent, isLost, onChoose, controls }: CommentCardProps) {
  const { id, number, status } = comment;
  const replies = repliesOf(comment, controls.drafts);
  const reply = controls.drafts[replyKey(id)];
  const edit = controls.drafts[editKey(id)];
  const error = controls.errors[cardErrorKey(id)];
  const isAsking = status === 'open' && replies.at(-1)?.question === true;
  return (
    <section id={cardId(id)} className={isCurrent ? `${styles.cbox} ${styles.current}` : styles.cbox} aria-label={`Comment ${number}`}>
      <div className={styles.headBar}>
        <button type="button" id={cardTitleId(id)} className="link-btn" aria-pressed={isCurrent} onClick={() => onChoose(id)}><strong>Comment {number}</strong></button>
        <span className="status-chip">{isGone ? 'Deleted' : STATUS_TEXT[status]}</span>
      </div>
      <p className={styles.quote}>{quoteLine(comment)}</p>
      {edit ? (
        <TextEditor
          id={fieldId(editKey(id))} label={`Edit comment ${number}`} value={edit.text} original={edit.original} saveLabel="Save changes"
          error={controls.errors[editKey(id)]} refusal={controls.refusalOf(editKey(id), 'comment')} onType={(value) => controls.type(editKey(id), value)}
          onSave={() => controls.saveEdit(id)} onCancel={() => controls.cancelEdit(id)}
        />
      ) : <p className={styles.body}>{comment.text}</p>}
      {replies.map((one) => <ReplyView key={one.id} comment={comment} reply={one} controls={controls} />)}
      {isLost && !isGone && (
        <div className="warning"><strong>⚠ Lost its place.</strong> The quoted text is no longer in the document, so this comment is not tied to any text.</div>
      )}
      {isAsking && <p className={styles.quote}>Reply here, then hand over again. Claude reads the whole thread.</p>}
      {reply && (
        <TextEditor
          id={fieldId(replyKey(id))} label={`Reply to comment ${number}`} value={reply.text} original={reply.original} saveLabel="Save reply"
          error={controls.errors[replyKey(id)]} refusal={controls.refusalOf(replyKey(id), 'reply')} note={status === 'open' ? undefined : 'Saving a reply reopens this comment. Hand over again to send it to Claude.'}
          onType={(value) => controls.type(replyKey(id), value)} onSave={() => controls.saveReply(id)} onCancel={() => controls.cancelReply(id)}
        />
      )}
      {error !== undefined && <div className="error" role="alert">✕ {error}</div>}
      {!edit && !isGone && <CardActions comment={comment} controls={controls} />}
    </section>
  );
}
