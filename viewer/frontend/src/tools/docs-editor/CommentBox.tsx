import { useEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import type { CommentDraft } from './comment-draft.ts';
import { quoteLine } from './comment-marks.ts';
import { scrollTo } from './scroll.ts';
import styles from './docs-editor.module.css';

interface CommentBoxProps {
  draft: CommentDraft;
  /** As the last write said; null before the first write. */
  gitTracked: boolean | null;
  error?: string;
  /** The comments file takes no write now. */
  isOff: boolean;
  onType: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export default function CommentBox({ draft, gitTracked, error, isOff, onType, onSave, onCancel }: CommentBoxProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // On opening, and again when a new selection replaces lost text, the field takes the focus. A box that just lost its
  // text moves above the report, so it is brought into view and the focus stays where it is.
  useEffect(() => {
    if (draft.isLost) scrollTo(root.current, 'nearest');
    else field.current?.focus();
  }, [draft.isLost]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && draft.text.trim() === '') onCancel();
  };

  return (
    <div ref={root} className={`${styles.cbox} ${styles.commentBox}`} role="dialog" aria-label="New comment" onKeyDown={onKeyDown}>
      {draft.isLost && (
        <div className="warning" role="alert">
          <strong>⚠ The report changed on disk and was reloaded.</strong> The text you selected is no longer in it. Select new text, then save. What you typed is kept.
        </div>
      )}
      <p className={styles.quote}>{quoteLine(draft)}</p>
      <div>
        <label htmlFor="docsNewComment">Comment for Claude</label>
        <textarea ref={field} id="docsNewComment" rows={3} value={draft.text} onChange={(event) => onType(event.target.value)} />
      </div>
      {error !== undefined && <div className="error" role="alert"><strong>Not saved.</strong> {error}</div>}
      <div className={`${styles.inline} ${styles.end}`}>
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="button" disabled={isOff || draft.isLost || draft.text.trim() === ''} onClick={onSave}>Save comment</button>
      </div>
      <p className={styles.quote}>Saved to .doc-comments.json in the folder.{gitTracked === false && ' Git ignores that file.'}</p>
      {gitTracked === true && <div className="warning">⚠ Git tracks .doc-comments.json, so your comments can be committed.</div>}
    </div>
  );
}
