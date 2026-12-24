import { CHECK_PROGRAMS_ID, GENERATE_ID, RUN_ACTION_ID } from './card-ids.ts';
import { PDF_DONE, missingText, runningText } from './generate-messages.ts';
import type { Generate } from './useGenerate.ts';
import { useFocusRequest } from './useFocusRequest.ts';
import { checkPrograms, usePrograms } from './usePrograms.ts';
import styles from './docs-editor.module.css';

// Under the report's header: a missing Pandoc, and what the run that makes a file says.
export default function GenerateCards({ generate }: { generate: Generate }) {
  const { found } = usePrograms();
  const focus = useFocusRequest();
  const { run, start, cancel, downloadHeld, showUnfilled } = generate;
  const card = `card ${styles.headBar}`;

  const checkAgain = async () => {
    await checkPrograms();
    focus(CHECK_PROGRAMS_ID, GENERATE_ID); // the card goes away when the program is found
  };

  return (
    <>
      {found?.pandoc.found === false && (
        <div className={card} role="status">
          <div className={styles.cardText}>
            <strong>Pandoc is not installed</strong>
            <br />
            <span className="muted">{missingText('Pandoc', found.pandoc)}</span>
          </div>
          <button type="button" className="primary" id={CHECK_PROGRAMS_ID} onClick={checkAgain}>Check again</button>
        </div>
      )}
      {run.status === 'running' && (
        <div className={card} role="status">
          <div className={styles.cardText}>
            <span className="status-chip saving">Building</span> {runningText(run.name, run.format)}
          </div>
          <button type="button" id={RUN_ACTION_ID} onClick={cancel}>Cancel</button>
        </div>
      )}
      {run.status === 'done' && (
        <div className={card} role="status">
          <div className={styles.cardText}>
            <span className="status-chip saved">✓ Downloaded</span> <strong className={styles.breakWords}>{run.made.name}</strong>
            <br />
            {run.made.result ? [run.made.result.downloaded.filled, run.made.result.downloaded.remaining].filter(Boolean).join(' ') : PDF_DONE}
          </div>
          {run.made.result?.downloaded.remaining && <button type="button" id={RUN_ACTION_ID} onClick={showUnfilled}>Show them</button>}
        </div>
      )}
      {run.status === 'held' && run.made.result?.notPlaced && (
        <div className={`error ${styles.stack}`} role="alert">
          <strong className={styles.measure}>✕ {run.made.result.notPlaced.title}</strong>
          <ul className={`${styles.reasons} ${styles.measure}`}>
            {run.made.result.notPlaced.items.map(({ label, reason }) => <li key={label}><strong>{label}:</strong> {reason}</li>)}
          </ul>
          <div className={styles.inline}>
            <button type="button" id={RUN_ACTION_ID} onClick={downloadHeld}>{run.made.result.notPlaced.skip}</button>
            <button type="button" onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
      {run.status === 'failed' && (
        <div className={`error ${styles.stack}`} role="alert">
          <div className={styles.breakWords}><strong>✕ {run.failure.title}</strong> {run.failure.detail}</div>
          {run.failure.messages !== '' && (
            <pre className={styles.output} tabIndex={0} aria-label={`Messages of ${run.failure.program}`}>{run.failure.messages}</pre>
          )}
          <div className={styles.inline}>
            <button type="button" id={RUN_ACTION_ID} onClick={() => void start(run.format)}>Try again</button>
          </div>
        </div>
      )}
    </>
  );
}
