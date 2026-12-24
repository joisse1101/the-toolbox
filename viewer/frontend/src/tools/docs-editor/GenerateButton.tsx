import { useEffect, useRef, useState } from 'react';
import type { FocusEvent } from 'react';
import { CHECK_PDF_ID, GENERATE_ID, GENERATE_MENU_ID, MORE_GENERATE_ID, PDF_ID } from './card-ids.ts';
import { missingText } from './generate-messages.ts';
import type { Generate } from './useGenerate.ts';
import { useFocusRequest } from './useFocusRequest.ts';
import { checkPrograms, usePrograms } from './usePrograms.ts';
import styles from './docs-editor.module.css';

interface GenerateButtonProps {
  generate: Generate;
  /** What the menu says about the unfilled placeholders, if there are any. */
  note: string | null;
}

// Generate Word, with a menu for the other format. The menu lies in the header's card, which must be positioned.
export default function GenerateButton({ generate, note }: GenerateButtonProps) {
  const { found, isFailed } = usePrograms();
  const focus = useFocusRequest();
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const isRunning = generate.run.status === 'running';
  // Without an answer nothing is offered. When the server cannot be asked, a run says what is wrong.
  const isUnknown = !found && !isFailed;
  const isMissing = found?.pandoc.found === false;
  const hasMenu = !isRunning && !isMissing;
  const isShown = isOpen && hasMenu;
  const libreOffice = found?.libreOffice.found === false ? found.libreOffice : null;

  useEffect(() => {
    if (!isShown) return undefined;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setIsOpen(false);
    };
    // On the document, because a click on the menu's text leaves the focus outside it.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setIsOpen(false);
      focus(MORE_GENERATE_ID);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [isShown, focus]);

  const choose = (format: 'docx' | 'pdf') => {
    setIsOpen(false);
    void generate.start(format);
  };
  // Only a move to another control closes it: a button that goes away, or a click on plain text, has no such target.
  const onBlur = (event: FocusEvent) => {
    if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setIsOpen(false);
  };
  const checkAgain = async () => {
    await checkPrograms();
    focus(CHECK_PDF_ID, PDF_ID); // the note and its button go away when the program is found
  };

  return (
    <div ref={root} onBlur={onBlur}>
      <span className={styles.split}>
        <button
          type="button" className="primary" id={GENERATE_ID} disabled={isRunning || isMissing || isUnknown}
          title={isMissing ? 'Pandoc is not installed' : undefined} onClick={() => choose('docx')}
        >
          {isRunning ? 'Building…' : 'Generate Word'}
        </button>
        {hasMenu && (
          <button
            type="button" className="primary" id={MORE_GENERATE_ID} disabled={isUnknown} aria-label="More generate options"
            aria-expanded={isShown} aria-controls={GENERATE_MENU_ID} onClick={() => setIsOpen(!isOpen)}
          >
            ▾
          </button>
        )}
      </span>
      <div className={`${styles.cbox} ${styles.menu}`} id={GENERATE_MENU_ID} role="group" aria-label="Generate options" hidden={!isShown}>
        <div className={styles.group}>
          <button type="button" className={styles.menuItem} onClick={() => choose('docx')}>Word (.docx), with your values</button>
          {note !== null && <div className="warning">{note}</div>}
        </div>
        <div className={styles.group}>
          <button type="button" className={styles.menuItem} id={PDF_ID} disabled={libreOffice !== null} onClick={() => choose('pdf')}>
            {libreOffice ? 'PDF, not available' : 'PDF, keeps the placeholders'}
          </button>
          {libreOffice ? (
            <>
              <p className={styles.quote}>LibreOffice is not installed. {missingText('LibreOffice', libreOffice)}</p>
              <div><button type="button" id={CHECK_PDF_ID} onClick={checkAgain}>Check again</button></div>
            </>
          ) : (
            <p className={styles.quote}>A PDF keeps its placeholders. For a PDF with your values, save one from the filled Word file.</p>
          )}
        </div>
      </div>
    </div>
  );
}
