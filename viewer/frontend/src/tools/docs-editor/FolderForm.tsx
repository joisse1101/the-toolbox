import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import styles from './docs-editor.module.css';

interface FolderFormProps {
  label: string;
  placeholder: string;
  /** Resolves to null when the folder is linked, else to the reason it was refused. */
  onLink: (dir: string) => Promise<string | null>;
  onCancel?: () => void;
  /** Puts the keyboard in the path field when the form appears. */
  focusOnOpen?: boolean;
}

// The path field with Link folder. A refused path stays in the field, with the reason beside it.
export default function FolderForm({ label, placeholder, onLink, onCancel, focusOnOpen = false }: FolderFormProps) {
  const [dir, setDir] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const id = useId();
  const errorId = `${id}-error`;
  const input = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLinking(true);
    setError(null);
    const reason = await onLink(dir);
    setError(reason);
    setLinking(false);
    // The button that had the focus was disabled while linking.
    if (reason !== null) input.current?.focus();
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor={id}>{label}</label>
        <input
          ref={input} autoFocus={focusOnOpen} id={id} type="text" value={dir} placeholder={placeholder} spellCheck={false}
          aria-invalid={error !== null} aria-describedby={error === null ? undefined : errorId}
          onChange={(event) => setDir(event.target.value)}
        />
        {error !== null && <div className={`error ${styles.fieldError}`} id={errorId} role="alert">✕ {error}</div>}
      </div>
      <div className={styles.inline}>
        <button type="submit" className="primary" disabled={linking}>Link folder</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
