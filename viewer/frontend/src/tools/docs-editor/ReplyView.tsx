import { wordDiff } from '#frontend/src/shared/lib/word-diff.ts';
import type { Comment, Reply } from '#shared/docs/comments.ts';
import TextEditor from './TextEditor.tsx';
import { fieldId } from './card-ids.ts';
import { spaceParts } from './change-parts.ts';
import { replyEditKey } from './typed-drafts.ts';
import type { CardControls } from './useCardControls.ts';
import styles from './docs-editor.module.css';

// The words Claude removed and added.
function Change({ before, after }: { before: string; after: string }) {
  return (
    <div>
      <div className={styles.quote}>Change</div>
      <pre className="suggestion-value">
        {spaceParts(wordDiff(before, after)).map(({ text, kind }, index) => {
          if (kind === 'removed') return <del key={index}>{text}</del>;
          if (kind === 'added') return <mark key={index}>{text}</mark>;
          return <span key={index}>{text}</span>;
        })}
      </pre>
    </div>
  );
}

function ClaudeReply({ reply }: { reply: Reply }) {
  return (
    <div className={styles.cardPart}>
      <p className={reply.question ? `warning ${styles.body}` : styles.body}>
        <strong>{reply.question ? 'Claude asks:' : 'Claude:'}</strong> {reply.text}
      </p>
      {reply.change && <Change before={reply.change.before} after={reply.change.after} />}
    </div>
  );
}

export default function ReplyView({ comment, reply, controls }: { comment: Comment; reply: Reply; controls: CardControls }) {
  if (reply.author === 'claude') return <ClaudeReply reply={reply} />;
  const key = replyEditKey(comment.id, reply.id);
  const draft = controls.drafts[key];
  if (draft) {
    return (
      <TextEditor
        id={fieldId(key)} label="Edit reply" value={draft.text} original={draft.original} saveLabel="Save changes" error={controls.errors[key]}
        refusal={controls.refusalOf(key, 'reply')}
        onType={(value) => controls.type(key, value)} onSave={() => controls.saveReplyEdit(comment.id, reply.id)}
        onCancel={() => controls.cancelReplyEdit(comment.id, reply.id)}
      />
    );
  }
  return (
    <div className={styles.cardPart}>
      <p className={styles.body}><strong>You:</strong> {reply.text}</p>
      <div className={styles.inline}>
        <button type="button" className={`link-btn ${styles.small}`} onClick={() => controls.openReplyEdit(comment, reply)}>Edit reply</button>
        <button type="button" className={`link-btn ${styles.small}`} onClick={() => controls.removeReply(comment, reply)}>Delete reply</button>
      </div>
    </div>
  );
}
