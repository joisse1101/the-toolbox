import { useEffect, useRef, useState } from 'react';
import { openCountText } from './comment-notice.ts';
import { handoverCommand } from './handover.ts';
import styles from './docs-editor.module.css';

const REFUSED = 'The browser refused access to the clipboard. The command is selected: copy it by hand.';

// The command that hands the open comments of `report` to Claude, with a Copy button.
export default function HandoverDialog({ report, open, onClose }: { report: string; open: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const command = useRef<HTMLPreElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    if (!dialog.current!.open) dialog.current!.showModal();
    copyButton.current!.focus();
    return () => opener?.focus();
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(handoverCommand(report));
      setNote('Copied to the clipboard.');
    } catch {
      window.getSelection()?.selectAllChildren(command.current!);
      setNote(REFUSED);
    }
  };

  return (
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="docsHandoverTitle" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <h2 id="docsHandoverTitle">Hand {openCountText(open)} to Claude</h2>
      <p>Claude Code reads every open comment and its replies from the comment file in the folder, and makes every edit in one go. The viewer cannot start Claude itself.</p>
      <p>Paste this command into Claude Code, started in the linked folder.</p>
      <pre ref={command} className={styles.command} tabIndex={0}>{handoverCommand(report)}</pre>
      <p className="muted" role="status">{note}</p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>Close</button>
        <button type="button" className="primary" ref={copyButton} onClick={copy}>Copy</button>
      </div>
    </dialog>
  );
}
