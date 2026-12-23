import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';
import SelectionButton from './SelectionButton.tsx';
import { ReportMarkdown } from './report-markdown.ts';
import type { ReportMark, ShownValues } from './report-markdown.ts';
import type { ShownReport } from './report-reload.ts';
import { useSlotHost } from './use-slot-host.ts';
import styles from './docs-editor.module.css';

interface ReportViewProps {
  shown: ShownReport | null;
  marks: readonly ReportMark[];
  /** The values to show; left out, the placeholders show as written. */
  values?: ShownValues;
  /** Show the placeholders as written, also those that have a value. */
  isAsWritten: boolean;
  currentId: string | null;
  onComment: (id: string) => void;
  /** The comment box, when one is open. */
  box: ReactNode;
  /** The box's text is gone from the report, so the box shows above it. */
  isBoxLost: boolean;
  selection: 'offer' | 'take' | 'off';
  onSelect: (report: ReportText, range: TextRange) => void;
  articleRef: RefObject<HTMLElement | null>;
  articleId: string;
}

// What went wrong with the last read, and the rendered text with the commented parts highlighted.
export default function ReportView({ shown, marks, values, isAsWritten, currentId, onComment, box, isBoxLost, selection, onSelect, articleRef, articleId }: ReportViewProps) {
  const content = shown?.content ?? null;
  const error = shown?.error ?? null;
  const { host, slotRef } = useSlotHost();
  return (
    <>
      {error !== null && content !== null && <p className={`warning ${styles.flush}`} role="status">The report could not be reloaded. {error}</p>}
      {error !== null && content === null && <p className={`error ${styles.flush}`} role="alert">The report could not be read. {error}</p>}
      {error === null && content === null && <p className={`muted ${styles.flush}`} role="status">Reading the report…</p>}
      {content !== null && isBoxLost && <div ref={slotRef} />}
      {content !== null && (
        <div className={styles.sheetArea}>
          <article ref={articleRef} id={articleId} tabIndex={-1} className={styles.sheet} aria-label="Rendered Markdown">
            <ReportMarkdown content={content} marks={marks} currentId={currentId} onComment={onComment} slotRef={slotRef} values={values} isAsWritten={isAsWritten} />
          </article>
          <SelectionButton root={articleRef} box={host} mode={selection} onComment={onSelect} />
        </div>
      )}
      {box && createPortal(box, host)}
    </>
  );
}
