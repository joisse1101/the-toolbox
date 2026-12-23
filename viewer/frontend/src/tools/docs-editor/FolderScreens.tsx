// The screens about which folder is linked: none yet, one that cannot be opened, and the change to another one.
import EmptyState from '#frontend/src/shared/ui/EmptyState.tsx';
import { UNOPENABLE_FOLDER } from '#shared/docs/messages.ts';
import FolderForm from './FolderForm.tsx';
import styles from './docs-editor.module.css';

type Link = (dir: string) => Promise<string | null>;

const EXAMPLE_PATH = 'C:\\Users\\<you>\\reports\\mock-data-portal';
const OTHER_PATH = 'Path of the folder to link instead';

export function UnlinkedScreen({ onLink }: { onLink: Link }) {
  return (
    <section className="card">
      <EmptyState title="No folder linked yet" help="Link the folder that holds your Markdown reports. The viewer reads them and never edits their text.">
        <FolderForm label="Folder path" placeholder={EXAMPLE_PATH} onLink={onLink} />
        <p className={`${styles.quote} ${styles.flush}`}>Your comments are saved to .doc-comments.json in that folder. Keep it out of git; the viewer adds it to .gitignore.</p>
      </EmptyState>
    </section>
  );
}

export function UnreadableScreen({ folder, onLink, onRefresh }: { folder: string; onLink: Link; onRefresh: () => void }) {
  return (
    <section className={`card ${styles.stack}`}>
      <p className={`error ${styles.flush}`} role="alert">✕ {UNOPENABLE_FOLDER}</p>
      <div>
        <div className={styles.quote}>Linked folder</div>
        <div className={styles.mono}>{folder}</div>
      </div>
      <FolderForm label="New folder path" placeholder={OTHER_PATH} onLink={onLink} />
      <div className={styles.inline}><button type="button" onClick={onRefresh}>Refresh</button></div>
    </section>
  );
}

export function ChangeFolderScreen({ folder, onLink, onCancel }: { folder: string; onLink: Link; onCancel: () => void }) {
  return (
    <section className={`card ${styles.stack}`}>
      <h2 className={styles.flush}>Change folder</h2>
      <div>
        <div className={styles.quote}>Current folder</div>
        <div className={styles.mono}>{folder}</div>
      </div>
      <FolderForm label="New folder path" placeholder={OTHER_PATH} onLink={onLink} onCancel={onCancel} focusOnOpen />
    </section>
  );
}
