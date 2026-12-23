import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';
import { useSelectionWatch } from './useSelectionWatch.ts';
import type { Selected } from './useSelectionWatch.ts';
import styles from './docs-editor.module.css';

interface SelectionButtonProps {
  root: RefObject<HTMLElement | null>;
  /** The comment box, whose own text cannot be commented on. */
  box: HTMLElement;
  /** `offer` shows the button; `take` uses the next selection at once, for a box that lost its text. */
  mode: 'offer' | 'take' | 'off';
  onComment: (report: ReportText, range: TextRange) => void;
}

const CONTROLS = 'a, button, input, select, textarea, summary, dialog';

// The Comment button beside selected text. Its own state, so that selecting never renders the report again.
export default function SelectionButton({ root, box, mode, onComment }: SelectionButtonProps) {
  const [selected, setSelected] = useState<Selected | null>(null);
  const [lastMode, setLastMode] = useState(mode);
  if (mode !== lastMode) {
    setLastMode(mode);
    setSelected(null);
  }
  useSelectionWatch(root, box, mode !== 'off', (found) => {
    if (mode === 'offer') setSelected(found);
    else if (found) onComment(found.report, found.range);
  });

  // Enter does what the button does, because Tab from a selection does not reach it.
  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || (event.target as Element).closest(CONTROLS)) return;
      event.preventDefault();
      setSelected(null);
      onComment(selected.report, selected.range);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selected, onComment]);

  if (mode !== 'offer' || !selected) return null;
  return (
    <button
      type="button" className={styles.selectionButton} style={{ top: selected.top, left: selected.left }} title="Comment on the selected text (Enter)"
      // The press must not end the selection.
      onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        setSelected(null);
        onComment(selected.report, selected.range);
      }}
    >Comment</button>
  );
}
