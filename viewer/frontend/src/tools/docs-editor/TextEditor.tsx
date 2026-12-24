import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import RefusalMessage from './RefusalMessage.tsx';
import type { Refusal } from './private-guard.ts';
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
  /** The text holds a private value. */
  refusal: Refusal | null;
  note?: string;
  onType: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

// A reply or an edit: the text field with Save and Cancel.
export default function TextEditor({ id, label, value, original, saveLabel, error, refusal, note, onType, onSave, onCancel }: TextEditorProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const isInvalid = error !== undefined || refusal !== null;
  // A refused text turns Save off, which would drop the focus. A saved one closes the box, and the caller moves it on.
  const save = () => {
    field.current?.focus();
    onSave();
  };
  const replaceValue = (replaced: string) => {
    onType(replaced);
    field.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && value.trim() === original.trim()) onCancel();
  };
  return (
    <div className={styles.cardPart}>
      <div>
        <label htmlFor={id}>{label}</label>
        <textarea
          ref={field} id={id} rows={3} value={value} className={refusal ? styles.refused : undefined}
          aria-invalid={isInvalid} aria-describedby={isInvalid ? `${id}-error` : undefined}
          onChange={(event) => onType(event.target.value)} onKeyDown={onKeyDown}
        />
      </div>
      {refusal && <RefusalMessage id={`${id}-error`} refusal={refusal} />}
      {!refusal && error !== undefined && <div className="error" id={`${id}-error`} role="alert"><strong>Not saved.</strong> {error}</div>}
      {note && <p className={styles.quote}>{note}</p>}
      <div className={styles.inline}>
        <button type="button" disabled={refusal !== null || value.trim() === ''} onClick={save}>{saveLabel}</button>
        {refusal && <button type="button" onClick={() => replaceValue(refusal.replaced)}>Replace with {refusal.placeholder}</button>}
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
