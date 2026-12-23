import { changeFolderId } from './DocsTabs.tsx';
import styles from './docs-editor.module.css';

const countText = (count: number) => `${count} Markdown ${count === 1 ? 'file' : 'files'}`;

export default function SettingsTab({ folder, count, onChangeFolder }: { folder: string; count: number; onChangeFolder: () => void }) {
  return (
    <section className={`card ${styles.headBar}`}>
      <div>
        <h2 className={styles.flush}>Linked folder</h2>
        <div className={`${styles.quote} ${styles.mono}`}>{folder} · {countText(count)}</div>
      </div>
      <button type="button" id={changeFolderId('settings')} onClick={onChangeFolder}>Change folder</button>
    </section>
  );
}
