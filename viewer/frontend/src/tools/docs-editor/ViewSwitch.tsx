import type { ShownView } from './placeholder-fields.ts';
import styles from './docs-editor.module.css';

const VIEWS = [
  { view: 'values', label: 'Values' },
  { view: 'placeholders', label: 'Placeholders' },
] as const;

// Shows the report with the values or with the placeholders.
export default function ViewSwitch({ view, onChoose }: { view: ShownView; onChoose: (view: ShownView) => void }) {
  return (
    <span className={styles.seg} role="group" aria-label="Show in the document">
      <span className={styles.quote} aria-hidden="true">Show</span>
      {VIEWS.map((one) => (
        <button key={one.view} type="button" aria-pressed={view === one.view} onClick={() => onChoose(one.view)}>{one.label}</button>
      ))}
    </span>
  );
}
