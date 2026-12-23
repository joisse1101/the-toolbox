import { useState } from 'react';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import EmptyState from '#frontend/src/shared/ui/EmptyState.tsx';
import { countValues } from '#shared/docs/placeholder-values.ts';
import PlaceholderField from './PlaceholderField.tsx';
import UnplacedValues from './UnplacedValues.tsx';
import { panelTabId } from './card-ids.ts';
import { clearQuestion } from './placeholder-fields.ts';
import type { PlaceholderField as Field } from './placeholder-fields.ts';
import { useFocusRequest } from './useFocusRequest.ts';
import type { Placeholders } from './usePlaceholders.ts';
import styles from './docs-editor.module.css';

const REMOVED = 'The values are removed from this browser. They cannot be brought back.';

interface FieldGroupProps {
  title: string;
  fields: Field[];
  isOff: boolean;
  onType: (field: Field, typed: string) => void;
}

function FieldGroup({ title, fields, isOff, onType }: FieldGroupProps) {
  if (!fields.length) return null;
  return (
    <section className={styles.group}>
      <h2 className={styles.flush}>{title}</h2>
      {fields.map((field) => <PlaceholderField key={field.key} field={field} isOff={isOff} onType={onType} />)}
    </section>
  );
}

// The fields of the open report's placeholders and the values without a place.
export default function PlaceholderPanel({ placeholders }: { placeholders: Placeholders }) {
  const { saved, fields, unplaced, type, reassign, discard, clear } = placeholders;
  const ask = useConfirm();
  const focus = useFocusRequest();
  const [clearCount, setClearCount] = useState(0);
  if (!fields) return <p className="muted" role="status">Reading the report…</p>;

  const isUnreadable = saved.status === 'unreadable';
  const count = saved.status === 'ok' ? countValues(saved.entry) : 0;
  const clearAll = async () => {
    const title = isUnreadable ? 'Clear all values?' : clearQuestion(count);
    if (!(await ask({ title, message: REMOVED, confirmLabel: 'Clear all', danger: true }))) return;
    clear();
    setClearCount((before) => before + 1);
    focus(panelTabId('placeholders'));
  };

  return (
    <>
      <p className={`${styles.quote} ${styles.flush}`}>Values are kept only in this browser. They are not written to any file in the folder.</p>
      {isUnreadable && <div className="warning" role="alert">The saved values of this report cannot be read. Clear all values removes them.</div>}
      {saved.status === 'ok' && !saved.isKept && (
        <div className="warning" role="alert">This browser does not store the values. They are lost when the page closes.</div>
      )}
      {!fields.length && !unplaced.length && !isUnreadable && <EmptyState title="Nothing to fill" help="This report has no placeholders." />}
      <div className={styles.groups}>
        <UnplacedValues key={clearCount} unplaced={unplaced} fields={fields} onReassign={reassign} onDiscard={discard} />
        <FieldGroup title="Named, filled once" fields={fields.filter((field) => field.kind === 'named')} isOff={isUnreadable} onType={type} />
        <FieldGroup title="[TBC], one value each" fields={fields.filter((field) => field.kind === 'tbc')} isOff={isUnreadable} onType={type} />
      </div>
      <div className={styles.inline}>
        <button type="button" disabled={!isUnreadable && count === 0} onClick={clearAll}>Clear all values</button>
      </div>
    </>
  );
}
