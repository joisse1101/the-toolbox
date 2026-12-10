import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Lexicon, LexiconSuggestion, LexiconTerm } from '#shared/types.ts';
import { lexiconStore, messageOf } from '#frontend/src/shared/api/files.ts';
import { composeLexicon, deleteTerm, emptyLexicon, findTerm, parseLexicon, saveTerm } from '#shared/lexicon/lexicon.ts';
import { applySuggestion } from '#shared/lexicon/lexicon-suggestions.ts';
import { useAutosave } from '#frontend/src/shared/hooks/useAutosave.ts';
import type { StatusReport } from '#frontend/src/shared/hooks/useAutosave.ts';

// The lexicon is one file of the data folder, so the state's `current` is this one name once it is loaded.
const LEXICON_NAME = 'lexicon.csv';

const store = {
  // The server answers an empty text for a data folder without a lexicon; an empty text is the same as no file here.
  async read(): Promise<string | null> {
    return (await lexiconStore.read()) || null;
  },
  // Saving creates the file when it is not there yet. The name only tells useAutosave that a file is open.
  write: (_name: string, text: string) => lexiconStore.write(text),
};

type TermInput = Parameters<typeof saveTerm>[1];

export interface LexiconState {
  current: string | null; // LEXICON_NAME once the lexicon is loaded: the file belongs to the data folder, not to a backlog
  backlog: Lexicon | null; // the parsed lexicon, under the name useAutosave expects
  selected: string | null; // name of the selected term
  error: string[] | null; // the messages when the last change was refused by a rule; the lexicon is then unchanged
  edits: number; // bumped by every change; the auto-save runs when it changes
}

export type LexiconAction =
  | { type: 'loaded'; name: string; lexicon: Lexicon; keepSelection?: boolean }
  | { type: 'cleared' }
  | { type: 'select'; name: string | null }
  | { type: 'clearError' }
  | { type: 'save'; term: TermInput; replaces?: string | null }
  | { type: 'delete'; name: string }
  | { type: 'apply'; row: LexiconSuggestion; avoid?: string[] };

const initial: LexiconState = {
  current: null,
  backlog: null,
  selected: null,
  error: null,
  edits: 0,
};

const firstName = (lexicon: Lexicon) => lexicon.terms[0]?.name ?? null;
const stillThere = (lexicon: Lexicon, name: string | null) => (name && findTerm(lexicon, name) ? findTerm(lexicon, name)!.name : null);

export function reducer(state: LexiconState, action: LexiconAction): LexiconState {
  switch (action.type) {
    case 'loaded':
      return {
        ...state,
        current: action.name,
        backlog: action.lexicon,
        selected: (action.keepSelection && stillThere(action.lexicon, state.selected)) || firstName(action.lexicon),
        error: null,
      };
    case 'cleared':
      return { ...state, current: null, backlog: null, selected: null, error: null };
    case 'select':
      return { ...state, selected: action.name, error: null };
    case 'clearError':
      return state.error ? { ...state, error: null } : state;
    // Adds a term, or with `replaces` changes that one (a new name also updates its children). A refused change keeps the lexicon.
    case 'save': {
      const result = saveTerm(state.backlog!, action.term, { replaces: action.replaces ?? null });
      if (!result.ok) return { ...state, error: result.errors };
      return { ...state, backlog: result.lexicon, selected: (action.term.name as string).trim(), error: null, edits: state.edits + 1 };
    }
    case 'delete': {
      const result = deleteTerm(state.backlog!, action.name);
      if (!result.ok) return { ...state, error: result.errors };
      const at = state.backlog!.terms.findIndex((t: LexiconTerm) => t.name === action.name);
      const next = result.lexicon.terms[Math.min(at, result.lexicon.terms.length - 1)]?.name ?? null;
      return { ...state, backlog: result.lexicon, selected: next, error: null, edits: state.edits + 1 };
    }
    // Applies a lexicon suggestion (a rename with its Avoid words in one save, or a delete). A refusal keeps the lexicon.
    case 'apply': {
      const result = applySuggestion(state.backlog!, action.row, { avoid: action.avoid });
      if (!result.ok) return state;
      const next = action.row.action === 'rename' ? action.row.newName : result.lexicon.terms[0]?.name ?? null;
      return { ...state, backlog: result.lexicon, selected: next, error: null, edits: state.edits + 1 };
    }
    default:
      return state;
  }
}

// The lexicon of the data folder (lexicon.csv): loads it, edits it and keeps it on disk. A missing file is an empty lexicon; the
// first save creates it. A switch of data folder reloads the page, so the file is read again then.
export function useLexicon() {
  const [state, dispatch] = useReducer(reducer, initial);
  const [status, setStatus] = useState<StatusReport>({ kind: 'idle', detail: '' });
  const [message, setMessage] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const loadToken = useRef(0);

  const autosave = useAutosave({ store, stateRef, onStatus: setStatus, onMessage: setMessage, serialize: composeLexicon });

  useEffect(() => {
    if (state.edits > 0) autosave.markDirty();
  }, [state.edits, autosave]);

  const actions = useMemo(() => {
    // Returns nothing; a stale call (a newer load started meanwhile) is dropped.
    async function load(keepSelection: boolean) {
      const token = ++loadToken.current;
      const text = await store.read();
      if (token !== loadToken.current) return;
      autosave.loaded(text);
      dispatch({ type: 'loaded', name: LEXICON_NAME, lexicon: text === null ? emptyLexicon() : parseLexicon(text), keepSelection });
      autosave.setStatus('saved');
    }

    return {
      // Resolves true once everything typed so far is on disk, false if saving is failing.
      settle: () => autosave.settle(),

      // Reads the lexicon file when the page opens.
      async open() {
        try {
          await load(false);
        } catch (err) {
          setMessage(messageOf(err));
        }
      },

      // On Reload, and after the merge: pick up a file changed outside (for example written by a skill). Local unsaved edits win.
      async refreshFromDisk() {
        if (!stateRef.current.current) return;
        try {
          const text = await store.read();
          if (text !== autosave.lastText() && !autosave.isBusy()) await load(true);
        } catch (err) {
          setMessage(messageOf(err));
        }
      },

      select: (name: string | null) => dispatch({ type: 'select', name }),
      clearError: () => dispatch({ type: 'clearError' }),
      // Both return { ok, errors }; the same rules run in the reducer, which keeps the refusal in `state.error`.
      save(term: TermInput, replaces: string | null = null) {
        const result = saveTerm(stateRef.current.backlog!, term, { replaces });
        dispatch({ type: 'save', term, replaces });
        return result;
      },
      // Returns { ok, errors }; nothing changes unless ok.
      apply(row: LexiconSuggestion, avoid?: string[]) {
        const result = applySuggestion(stateRef.current.backlog!, row, { avoid });
        if (result.ok) dispatch({ type: 'apply', row, avoid });
        return result;
      },
      remove(name: string) {
        const result = deleteTerm(stateRef.current.backlog!, name);
        dispatch({ type: 'delete', name });
        return result;
      },
    };
  }, [autosave]);

  useEffect(() => {
    actions.open();
  }, [actions]);

  const lexicon = state.backlog ?? emptyLexicon();
  const selected = state.selected ? findTerm(lexicon, state.selected) : null;

  return { state, lexicon, selected, status, message, actions };
}
