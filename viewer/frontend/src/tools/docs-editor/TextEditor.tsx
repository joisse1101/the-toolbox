import type { KeyboardEvent } from 'react';
import styles from './docs-editor.module.css';

interface TextEditorProps {
  id: string;
  label: string;
  value: string;
  /** What the box held when it opened. Escape closes it only while nothing differs from that. */
  original: string;
  saveLabel: string;
  /** Why the last save failed. */
  error?: string;
  note?: string;
  onType: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

// A reply or an edit: the text field with Save and Cancel.
export default function TextEditor({ id, label, value, original, saveLabel, error, note, onType, onSave, onCancel }: TextEditorProps) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && value.trim() === original.trim()) onCancel();
  };
  return (
    <div className={styles.cardPart}>
      <div>
        <label htmlFor={id}>{label}</label>
        <textarea
          id={id} rows={3} value={value} aria-invalid={error !== undefined} aria-describedby={error === undefined ? undefined : `${id}-error`}
          onChange={(event) => onType(event.target.value)} onKeyDown={onKeyDown}
        />
      </div>
      {error !== undefined && <div className="error" id={`${id}-error`} role="alert"><strong>Not saved.</strong> {error}</div>}
      {note && <p className={styles.quote}>{note}</p>}
      <div className={styles.inline}>
        <button type="button" disabled={value.trim() === ''} onClick={onSave}>{saveLabel}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
