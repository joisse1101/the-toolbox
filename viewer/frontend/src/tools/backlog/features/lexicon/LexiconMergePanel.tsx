import { useState } from 'react';
import type { MergeConflict, MergeVersion } from '#shared/lexicon/lexicon-merge.ts';
import type { LexiconMergeStatus } from '#shared/types.ts';
import type { MergeChoices } from './merge-choices.ts';
import { choose, isSettled, unchosen } from './merge-choices.ts';
import type { MergeNotice } from './useLexiconMerge.ts';
import styles from './LexiconMergePanel.module.css';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.field}>
      <dt>{label}</dt>
      <dd>{value || <span className={styles.empty}>(none)</span>}</dd>
    </div>
  );
}

function VersionOption({ conflict, version, checked, onPick }: { conflict: MergeConflict; version: MergeVersion; checked: boolean; onPick: () => void }) {
  const { fields } = version;
  return (
    <label className={styles.option}>
      <input type="radio" name={`merge-${conflict.key}`} checked={checked} onChange={onPick} />
      <dl className={styles.fields}>
        <Field label="Definition" value={fields.definition} />
        <Field label="Part of" value={fields.partOf} />
        <Field label="Avoid" value={fields.avoid.join('; ')} />
        <Field label="Notes" value={fields.notes} />
      </dl>
      <p className={styles.holders}>{`Held by ${version.sources.join(', ')}`}</p>
    </label>
  );
}

// The Lexicon tab's body while per-backlog lexicon files wait to be merged into the data folder's lexicon: the files, one radio
// group per term that two backlogs define differently, the problems the merged lexicon will have and the counts. Merge is enabled
// when every conflict has a choice; the server writes nothing before that either. `status` is the plan the server read; the panel
// is remounted when the plan changes, so a choice never carries over to another plan.
export default function LexiconMergePanel({ status, notice, working, onMerge }: {
  status: LexiconMergeStatus;
  notice: MergeNotice | null;
  working: boolean;
  onMerge: (fingerprint: string, choices: MergeChoices) => void;
}) {
  const { plan, files } = status;
  const [choices, setChoices] = useState<MergeChoices>({});
  const settled = isSettled(plan.conflicts, choices);
  const open = unchosen(plan.conflicts, choices).length;

  return (
    <section className={styles.panel} id="lexiconMerge" aria-labelledby="lexiconMergeTitle">
      <div className={styles.intro}>
        <h3 id="lexiconMergeTitle">Merge the lexicons of your backlogs</h3>
        <p>
          The viewer and the skills now use one lexicon for the whole data folder. These backlog files wait to be merged into it.
          Nothing is deleted: each one is renamed to a <code>.merged</code> copy when the merge is done.
        </p>
        <ul className={styles.files}>{files.map((file) => <li key={file}>{file}</li>)}</ul>
        <p>
          {plan.conflicts.length
            ? `${plural(plan.conflicts.length, 'term is', 'terms are')} defined differently in different backlogs. Choose the version to keep for each one.`
            : 'No term is defined differently, so there is nothing to choose.'}
        </p>
      </div>

      {plan.conflicts.length > 0 && (
        <div className={styles.conflicts}>
          {plan.conflicts.map((conflict) => (
            <fieldset key={conflict.key} className={styles.conflict}>
              <legend>{conflict.name}</legend>
              <div className={styles.versions}>
                {conflict.versions.map((version) => (
                  <VersionOption
                    key={version.index} conflict={conflict} version={version}
                    checked={choices[conflict.key] === version.index}
                    onPick={() => setChoices((c) => choose(c, conflict.key, version.index))}
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      )}

      <div className={styles.summary}>
        <p>{`The merged lexicon will hold ${plural(plan.termCount, 'term', 'terms')} and carry over ${plural(plan.suggestionCount, 'suggestion', 'suggestions')}.`}</p>
        {plan.warnings.length > 0 && (
          <>
            <h3>{`${plural(plan.warnings.length, 'problem', 'problems')} to fix afterwards`}</h3>
            <ul>{plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
            <p className={styles.hint}>These do not stop the merge. Fix them in the Lexicon tab once it is done.</p>
          </>
        )}
      </div>

      {notice && <p className={notice.kind === 'error' ? 'error' : 'warning'} role="alert">{notice.text}</p>}

      <div className={styles.actions}>
        <button type="button" id="mergeLexiconBtn" className="primary" disabled={!settled || working} onClick={() => onMerge(plan.fingerprint, choices)}>
          {working ? 'Merging…' : 'Merge'}
        </button>
        {!settled && <p className={styles.hint} role="status">{`Choose a version for ${plural(open, 'more term', 'more terms')} to merge.`}</p>}
      </div>
    </section>
  );
}
