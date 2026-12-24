import { useState } from 'react';
import { valueFieldId } from './card-ids.ts';
import { placeCountText } from './placeholder-fields.ts';
import type { PlaceholderField as Field } from './placeholder-fields.ts';
import styles from './docs-editor.module.css';

interface PlaceholderFieldProps {
  field: Field;
  isOff: boolean;
  onType: (field: Field, typed: string) => void;
}

export default function PlaceholderField({ field, isOff, onType }: PlaceholderFieldProps) {
  // White space alone is no value and is not stored, but it stays in the field, so that typing does not jump.
  const [blank, setBlank] = useState('');
  const id = valueFieldId(field.key);
  return (
    <div>
      <div className={`${styles.headBar} ${styles.fieldHead}`}>
        <label className={styles.flush} htmlFor={id}>{field.label}</label>
        <span className={styles.quote}>
          {placeCountText(field.count)}
          {!isOff && field.typed === null && <> · <strong>Not filled</strong></>}
        </span>
      </div>
      <input
        type="text" id={id} placeholder="Type your value" autoComplete="off" disabled={isOff} value={field.typed ?? blank}
        onChange={(event) => {
          const typed = event.target.value;
          setBlank(typed.trim() === '' ? typed : '');
          onType(field, typed);
        }}
      />
    </div>
  );
}
