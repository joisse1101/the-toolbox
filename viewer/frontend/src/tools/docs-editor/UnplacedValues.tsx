import { useState } from 'react';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import type { UnplacedValue, ValueRef } from '#shared/docs/placeholder-values.ts';
import { LOST_HEADING_ID, valueFieldId } from './card-ids.ts';
import { wasText } from './placeholder-fields.ts';
import type { PlaceholderField } from './placeholder-fields.ts';
import { useFocusRequest } from './useFocusRequest.ts';
import styles from './docs-editor.module.css';

const DISCARD = { title: 'Discard this value?', message: 'It cannot be brought back.', confirmLabel: 'Discard', danger: true };

const refOf = (value: UnplacedValue): ValueRef => (value.kind === 'named' ? { kind: 'named', name: value.name } : { kind: 'tbc', id: value.id });
const keyOf = (value: UnplacedValue) => (value.kind === 'named' ? `named:${value.name}` : `tbc:${value.id}`);

interface UnplacedCardProps {
  id: string;
  value: UnplacedValue;
  /** The unfilled placeholders. */
  targets: PlaceholderField[];
  onReassign: (target: PlaceholderField) => void;
  onDiscard: () => void;
}

function UnplacedCard({ id, value, targets, onReassign, onDiscard }: UnplacedCardProps) {
  const [pick, setPick] = useState('');
  const chosen = targets.find((target) => target.key === pick);
  const title = wasText(value);
  return (
    <section className={styles.cbox} aria-label={`${title}, value without a place`}>
      <p><strong>{title}</strong></p>
      <p className={styles.mono}>{value.value}</p>
      <div>
        <label htmlFor={id}>Put it on</label>
        <select id={id} value={chosen?.key ?? ''} onChange={(event) => setPick(event.target.value)}>
          <option value="">Choose a place</option>
          {targets.map((target) => <option key={target.key} value={target.key}>{target.label}</option>)}
        </select>
      </div>
      <div className={styles.inline}>
        <button type="button" disabled={!chosen} onClick={() => chosen && onReassign(chosen)}>Reassign</button>
        <button type="button" onClick={onDiscard}>Discard</button>
      </div>
    </section>
  );
}

interface UnplacedValuesProps {
  unplaced: UnplacedValue[];
  fields: PlaceholderField[];
  onReassign: (ref: ValueRef, target: PlaceholderField) => void;
  onDiscard: (ref: ValueRef) => void;
}

// The values whose placeholder is gone. Once shown, the section stays while the report is open, so that the last
// Reassign or Discard leaves the focus on its heading.
export default function UnplacedValues({ unplaced, fields, onReassign, onDiscard }: UnplacedValuesProps) {
  const ask = useConfirm();
  const focus = useFocusRequest();
  const [wasShown, setWasShown] = useState(false);
  if (unplaced.length > 0 && !wasShown) setWasShown(true);
  if (!unplaced.length && !wasShown) return null;

  const ordered = [...unplaced.filter((value) => value.kind === 'tbc'), ...unplaced.filter((value) => value.kind === 'named')];
  const targets = fields.filter((field) => field.typed === null);
  const discard = async (value: UnplacedValue) => {
    if (!(await ask(DISCARD))) return;
    onDiscard(refOf(value));
    focus(LOST_HEADING_ID);
  };

  return (
    <section className={styles.group}>
      <h2 className={styles.flush} id={LOST_HEADING_ID} tabIndex={-1}>Values without a place ({unplaced.length})</h2>
      {unplaced.length > 0
        ? <div className="warning">The last edit removed where these belonged. Reassign or discard them; none is moved for you.</div>
        : <p className={styles.quote}>Every value has a place or was discarded.</p>}
      {ordered.map((value, index) => (
        <UnplacedCard
          key={keyOf(value)} id={`docsLost-${index}`} value={value} targets={targets}
          onReassign={(target) => {
            onReassign(refOf(value), target);
            // The field that now holds the value shows where it went.
            focus(valueFieldId(target.key), LOST_HEADING_ID);
          }}
          onDiscard={() => discard(value)}
        />
      ))}
    </section>
  );
}
