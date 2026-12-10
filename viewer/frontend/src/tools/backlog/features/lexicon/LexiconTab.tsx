import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Lexicon, LexiconEdit, LexiconEditField, LexiconSuggestion, LexiconSuggestionsFile, LexiconTerm } from '#shared/types.ts';
import type { LexiconResult } from '#shared/lexicon/lexicon.ts';
import { childrenOf } from '#shared/lexicon/lexicon.ts';
import { FIELD_LABELS, impactOf, isOpen, staleReason } from '#shared/lexicon/lexicon-suggestions.ts';
import { wordDiff } from '#frontend/src/shared/lib/word-diff.ts';
import ResizeHandle from '#frontend/src/shared/ui/ResizeHandle.tsx';
import TabHeader from '#frontend/src/shared/ui/TabHeader.tsx';
import EmptyState from '#frontend/src/shared/ui/EmptyState.tsx';
import useListWidth from '#frontend/src/shared/hooks/useListWidth.ts';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import { Row, Grid } from '#frontend/src/shared/ui/Layout.tsx';
import LexiconMergePanel from './LexiconMergePanel.tsx';
import { useLexiconMerge } from './useLexiconMerge.ts';

// A term as the form edits it: every field is text, Avoid is one string separated by semicolons.
interface Draft {
  name: string;
  partOf: string;
  definition: string;
  avoid: string;
  notes: string;
}
type TermFields = Pick<LexiconTerm, 'name' | 'partOf' | 'definition' | 'avoid' | 'notes'>;

const blankDraft: Draft = { name: '', partOf: '', definition: '', avoid: '', notes: '' };
const toDraft = (t: LexiconTerm): Draft => ({ name: t.name, partOf: t.partOf, definition: t.definition, avoid: t.avoid.join('; '), notes: t.notes });
const toTerm = (d: Draft): TermFields => ({ name: d.name, partOf: d.partOf, definition: d.definition, avoid: d.avoid.split(/[;,]/), notes: d.notes });
const same = (a: Draft, b: Draft) => (Object.keys(blankDraft) as (keyof Draft)[]).every((k) => a[k] === b[k]);
const key = (s: string) => s.trim().toLowerCase();

// The terms in reading order: each one followed by the terms that are part of it, with its depth for the indent.
function inTreeOrder(terms: LexiconTerm[]): { term: LexiconTerm; depth: number }[] {
  const known = new Set(terms.map((t) => key(t.name)));
  const out: { term: LexiconTerm; depth: number }[] = [];
  const seen = new Set<LexiconTerm>();
  const add = (term: LexiconTerm, depth: number): void => {
    if (seen.has(term)) return;
    seen.add(term);
    out.push({ term, depth });
    terms.filter((t) => key(t.partOf) === key(term.name)).forEach((child) => add(child, depth + 1));
  };
  terms.filter((t) => !t.partOf || !known.has(key(t.partOf))).forEach((t) => add(t, 0));
  terms.forEach((t) => add(t, 0)); // anything left over is in a cycle of a hand-edited file: still shown
  return out;
}

const matches = (t: LexiconTerm, q: string) => [t.name, t.definition, t.notes, ...t.avoid].some((text) => text.toLowerCase().includes(q));

// The Lexicon tab: the defined terms of the data folder (the same for every backlog). While per-backlog lexicon files wait to be merged
// it shows only the merge panel (see LexiconMergePanel). A term's fields are saved when a field is left; a change a rule
// refuses (`error`, a list of messages) is shown and the term on screen stays as typed until it is fixed or discarded.
// `onSave(term, replaces)` and `onRemove(name)` return { ok }.
interface LexiconTabProps {
  hidden: boolean;
  lexicon: Lexicon;
  selected: LexiconTerm | null;
  error: string[] | null;
  message: string | null;
  suggestions: LexiconSuggestionsFile;
  suggestionsMessage: string | null;
  onApplySuggestion: (index: number, row: LexiconSuggestion, avoid: string[]) => LexiconResult;
  onDismissSuggestion: (index: number) => void;
  onSelect: (name: string | null) => void;
  onSave: (term: TermFields, replaces: string | null) => LexiconResult;
  onRemove: (name: string) => void;
  onClearError: () => void;
  onMerged: () => Promise<void>; // after a merge: reload the lexicon and its suggestions
}

export default function LexiconTab({ hidden, lexicon, selected, error, message, suggestions, suggestionsMessage, onApplySuggestion, onDismissSuggestion, onSelect, onSave, onRemove, onClearError, onMerged }: LexiconTabProps) {
  const ask = useConfirm();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const list = useListWidth('lexicon');
  const merge = useLexiconMerge(!hidden, onMerged);
  const waiting = merge.status?.waiting === true;
  const checking = merge.status === null && merge.notice === null; // the plan is not asked yet: show no term that could be edited
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => inTreeOrder(lexicon.terms), [lexicon.terms]);
  const shown = q ? rows.filter((r) => matches(r.term, q)) : rows;

  const start = () => {
    onClearError();
    setAdding(true);
  };
  const pick = (name: string) => {
    setAdding(false);
    onSelect(name);
  };

  return (
    <div id="lexiconView" role="tabpanel" aria-labelledby="tabLexicon" hidden={hidden}>
      {!hidden && (
        <>
          <TabHeader title="Lexicon">
            {!waiting && <button type="button" id="addTermBtn" className="primary" onClick={start}>Add term</button>}
          </TabHeader>
          {waiting && merge.status && (
            <LexiconMergePanel key={merge.status.plan.fingerprint} status={merge.status} notice={merge.notice} working={merge.working} onMerge={merge.merge} />
          )}
          {!waiting && merge.notice && <p className="warning" role="status">{merge.notice.text}</p>}
          {!waiting && !checking && (
          <div className="editor" style={list.style}>
          <div className="card story-list-panel">
            <Row>
              <div className="grow">
                <label htmlFor="lexiconSearch">Search</label>
                <input id="lexiconSearch" type="text" value={query} placeholder="term, definition or avoided word" onChange={(e) => setQuery(e.target.value)} />
              </div>
            </Row>
            <ul className="story-list lexicon-list">
              {shown.map(({ term, depth }) => (
                <li key={term.name} className={!adding && selected?.name === term.name ? 'selected' : ''} style={{ marginLeft: depth * 16 }} onClick={() => pick(term.name)}>
                  <button type="button" className="row-btn" aria-current={!adding && selected?.name === term.name ? 'true' : undefined}>
                    <span className="title">{term.name}</span>
                  </button>
                  {term.avoid.length > 0 && <span className="badge" title={`Avoid: ${term.avoid.join(', ')}`}>{`avoid ${term.avoid.length}`}</span>}
                </li>
              ))}
            </ul>
            {!lexicon.terms.length && <EmptyState title="No terms yet" help="Choose Add term, or use the jois-story-propose skill to draft some." />}
            {lexicon.terms.length > 0 && !shown.length && <p className="muted">No term matches “{query}”.</p>}
          </div>
          <div>
            {message && <p className="warning" role="status">{message}</p>}
            {suggestionsMessage && <p className="warning" role="status">{suggestionsMessage}</p>}
            <LexiconSuggestions lexicon={lexicon} file={suggestions} onApply={onApplySuggestion} onDismiss={onDismissSuggestion} />
            {adding && (
              <TermForm
                key="new" term={null} lexicon={lexicon} error={error}
                onSave={(term: TermFields) => {
                  const result = onSave(term, null);
                  if (result.ok) setAdding(false);
                  return result;
                }}
                onCancel={() => { setAdding(false); onClearError(); }}
              />
            )}
            {!adding && selected && (
              <TermForm
                key={`term-${lexicon.terms.findIndex((t) => t.name === selected.name)}`} term={selected} lexicon={lexicon} error={error}
                onSave={(term) => onSave(term, selected.name)}
                onRemove={async () => {
                  const confirmed = await ask({ title: `Delete the term "${selected.name}"?`, message: `The term "${selected.name}" will be removed from the lexicon.`, confirmLabel: 'Delete', danger: true });
                  if (confirmed) onRemove(selected.name);
                }}
              />
            )}
            {!adding && !selected && lexicon.terms.length > 0 && <p className="card muted">Select a term to see it.</p>}
          </div>
          <ResizeHandle className="list-divider" {...list.handleProps} />
          </div>
          )}
        </>
      )}
    </div>
  );
}

// An existing term (`term`) saves itself when a field is left; a new one (`term` null) waits for Add.
function TermForm({ term, lexicon, error, onSave, onRemove, onCancel }: {
  term: LexiconTerm | null;
  lexicon: Lexicon;
  error: string[] | null;
  onSave: (term: TermFields) => LexiconResult;
  onRemove?: () => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(() => (term ? toDraft(term) : blankDraft));
  const saved = term ? toDraft(term) : blankDraft;
  const signature = JSON.stringify(saved);
  // The term changed under the form (a save, or the file was reloaded): show what is stored.
  useEffect(() => setDraft(term ? toDraft(term) : blankDraft), [signature]);
  const set = (field: keyof Draft) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((d) => ({ ...d, [field]: e.target.value }));
  const dirty = !same(draft, saved);
  const commit = (next = draft) => {
    if (term && !same(next, saved)) onSave(toTerm(next));
  };
  const parents = lexicon.terms.filter((t) => key(t.name) !== key(draft.name)).map((t) => t.name);
  const kids = term ? childrenOf(lexicon, term.name) : [];

  return (
    <form className="card story-form" id="termForm" onSubmit={(e) => { e.preventDefault(); if (!term) onSave(toTerm(draft)); }}>
      <h2>{term ? 'Term' : 'New term'}</h2>
      {error && (
        <div className="error" role="alert">
          {error.map((m) => <div key={m}>{m}</div>)}
          {term && dirty && <button type="button" className="link-btn" onClick={() => setDraft(saved)}>Discard my changes</button>}
        </div>
      )}
      <Grid>
        <div>
          <label htmlFor="termName">Name</label>
          <input id="termName" type="text" value={draft.name} className={error && !draft.name.trim() ? 'missing' : ''} onChange={set('name')} onBlur={() => commit()} autoFocus={!term} />
        </div>
        <div>
          <label htmlFor="termPartOf">Part of</label>
          <select
            id="termPartOf" value={draft.partOf}
            onChange={(e) => { const next = { ...draft, partOf: e.target.value }; setDraft(next); commit(next); }}
          >
            <option value="">(none)</option>
            {draft.partOf && !parents.some((n) => key(n) === key(draft.partOf)) && <option value={draft.partOf}>{`${draft.partOf} (not a term)`}</option>}
            {parents.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </Grid>
      <div>
        <label htmlFor="termDefinition">Definition</label>
        <textarea id="termDefinition" rows={3} value={draft.definition} onChange={set('definition')} onBlur={() => commit()} />
      </div>
      <div>
        <label htmlFor="termAvoid">Avoid (words stories must not use for this term, separated by semicolons)</label>
        <input id="termAvoid" type="text" value={draft.avoid} onChange={set('avoid')} onBlur={() => commit()} />
      </div>
      <div>
        <label htmlFor="termNotes">Notes</label>
        <textarea id="termNotes" rows={2} value={draft.notes} onChange={set('notes')} onBlur={() => commit()} />
      </div>
      {kids.length > 0 && <p className="muted">Part of this term: {kids.map((k) => k.name).join(', ')}.</p>}
      <Row>
        {term ? (
          <button type="button" id="deleteTermBtn" onClick={onRemove}>Delete term</button>
        ) : (
          <>
            <button type="submit" id="confirmAddBtn" className="primary" disabled={!draft.name.trim() || !draft.definition.trim()}>Add</button>
            <button type="button" onClick={onCancel}>Cancel</button>
          </>
        )}
      </Row>
    </form>
  );
}

function suggestionTitle(row: LexiconSuggestion) {
  if (row.action === 'rename') return `Rename "${row.term}" to "${row.newName}"`;
  if (row.action === 'edit') return `Edit "${row.term}"`;
  return `Delete "${row.term}"`;
}

// What an edit changes, one labelled line per field: the old value with removed words struck through and added words marked.
function EditDiff({ edit }: { edit: LexiconEdit }) {
  const text = (v: string | string[]) => (Array.isArray(v) ? v.join('; ') : v);
  return (
    <dl className="lexicon-edit">
      {(Object.entries(edit) as [LexiconEditField, { from: string | string[]; to: string | string[] }][]).map(([field, { from, to }]) => (
        <div key={field}>
          <dt className="muted">{FIELD_LABELS[field]}</dt>
          <dd>
            {text(from) === text(to) ? text(to) : wordDiff(text(from), text(to)).map((p, i) => (
              p.kind === 'added' ? <mark key={i}>{p.text}</mark> : p.kind === 'removed' ? <del key={i}>{p.text}</del> : <span key={i}>{p.text}</span>
            ))}
            {!text(to) && <span className="muted"> (cleared)</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// The open suggestions to rename, delete or edit a term (written by jois-story-propose). Nothing changes until Apply, which follows the
// same rules as renaming or deleting by hand; a refusal is shown here and the suggestion stays open.
function LexiconSuggestions({ lexicon, file, onApply, onDismiss }: {
  lexicon: Lexicon;
  file: LexiconSuggestionsFile;
  onApply: (index: number, row: LexiconSuggestion, avoid: string[]) => LexiconResult;
  onDismiss: (index: number) => void;
}) {
  const open = file.rows.map((row, index) => ({ row, index })).filter(({ row }) => isOpen(row));
  if (!open.length) return null;
  return (
    <div className="card" id="lexiconSuggestions">
      <h2>{`Suggested changes (${open.length})`}</h2>
      {open.map(({ row, index }) => (
        <LexiconSuggestionCard key={index} lexicon={lexicon} row={row} onApply={(avoid: string[]) => onApply(index, row, avoid)} onDismiss={() => onDismiss(index)} />
      ))}
    </div>
  );
}

function LexiconSuggestionCard({ lexicon, row, onApply, onDismiss }: {
  lexicon: Lexicon;
  row: LexiconSuggestion;
  onApply: (avoid: string[]) => LexiconResult;
  onDismiss: () => void;
}) {
  const [checked, setChecked] = useState<Set<string>>(() => new Set(row.avoid));
  const [refusal, setRefusal] = useState<string[] | null>(null);
  const stale = staleReason(lexicon, row);
  const impact = stale ? null : impactOf(lexicon, row.term, row.action, row.newName, row.edit);
  const { blockedBy = [], children = [], mentionedBy = [], avoidedBy = [] } = impact ?? {};
  const names = (list: string[]) => list.map((n) => `"${n}"`).join(', ');
  const toggle = (word: string) => setChecked((c) => {
    const next = new Set(c);
    if (next.has(word)) next.delete(word);
    else next.add(word);
    return next;
  });
  const apply = () => {
    const result = onApply(row.avoid.filter((w) => checked.has(w)));
    setRefusal(result.ok ? null : result.errors);
  };
  return (
    <div className={`suggestion${stale ? ' stale' : ''}`} role="group" aria-label={`Suggestion for ${row.term}`}>
      <div className="suggestion-head">
        <span className="suggestion-kind">{suggestionTitle(row)}</span>
      </div>
      <p className="suggestion-reason">{row.reason}</p>
      {row.action === 'edit' && <EditDiff edit={row.edit!} />}
      {stale && <p className="suggestion-why">Out of date: {stale}. It can only be dismissed.</p>}
      {impact && (
        <ul className="muted">
          {blockedBy.length > 0 && <li>Cannot be applied while {names(blockedBy)} {blockedBy.length === 1 ? 'is' : 'are'} part of it.</li>}
          {row.action === 'rename' && children.length > 0 && <li>Part of follows the new name for {names(children)}.</li>}
          {mentionedBy.length > 0 && <li>The wording of {names(mentionedBy)} contains "{row.term}"; it is not changed.</li>}
          {avoidedBy.length > 0 && <li>The Avoid list of {names(avoidedBy)} contains a name involved.</li>}
        </ul>
      )}
      {!stale && row.action === 'rename' && row.avoid.length > 0 && (
        <fieldset>
          <legend className="muted">Add to Avoid</legend>
          {row.avoid.map((word) => (
            <label key={word} className="avoid-choice">
              <input type="checkbox" checked={checked.has(word)} onChange={() => toggle(word)} /> {word}
            </label>
          ))}
        </fieldset>
      )}
      {refusal && <div className="error" role="alert">{refusal.map((m) => <div key={m}>{m}</div>)}</div>}
      <div className="suggestion-actions">
        <button type="button" disabled={Boolean(stale)} onClick={apply}>Apply</button>
        <button type="button" onClick={onDismiss}>Dismiss</button>
      </div>
    </div>
  );
}
