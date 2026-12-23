import type { OutlineEntry } from './report-markdown.ts';
import styles from './docs-editor.module.css';

// The headings of the open report, indented from the highest level it uses.
export default function Outline({ entries }: { entries: OutlineEntry[] }) {
  if (!entries.length) return null;
  const topLevel = Math.min(...entries.map((entry) => entry.level));
  return (
    <nav className="card" aria-label="Outline">
      <h2>Outline</h2>
      <ul className={styles.outline}>
        {entries.map(({ id, level, text }) => (
          <li key={id} style={{ paddingLeft: `calc(var(--space-3) * ${level - topLevel})` }}>
            <a href={`#${id}`}>{text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
