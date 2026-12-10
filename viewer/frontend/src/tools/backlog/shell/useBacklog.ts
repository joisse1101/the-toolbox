import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Backlog, BacklogFile, ReviewRow, Story } from '#shared/types.ts';
import { createFileStore, messageOf } from '#frontend/src/shared/api/files.ts';
import { loadBacklog, newStory, displayOrder, applyBulk } from '#shared/backlog/model.ts';
import { commitEpic, commitEpics, moveStory, moveGroup, gatherFeatures, recodedBetween, removeStory, removeStories, wouldCycle, renumber } from '#shared/backlog/ids.ts';
import { applySuggestions, acceptAll } from '#shared/review/review.ts';
import { useAutosave } from '#frontend/src/shared/hooks/useAutosave.ts';
import type { StatusReport } from '#frontend/src/shared/hooks/useAutosave.ts';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';

const store = createFileStore('backlog');
const NEW_BACKLOG_NAME = 'new-backlog';
const storiesOf = (backlog: Backlog) => backlog.stories;

export interface BacklogState {
  files: string[];
  current: string | null; // selected file name
  backlog: BacklogFile | null;
  initials: string; // the open backlog's initials; every ID is computed with them
  selectedId: number | null;
  checked: Set<number>; // story ids ticked in the Stories tab (separate from selectedId)
  lastChecked: number | null; // id of the last ticked row, for shift-click ranges
  edits: number; // bumped by every change to the backlog; the auto-save runs when it changes
}

export type BulkPatch = { epic?: string; feature?: string };
export type GroupRef = { epic: string; feature?: string };

export type BacklogAction =
  | { type: 'files'; files: string[] }
  | { type: 'loaded'; name: string; backlog: BacklogFile; initials: string; keepSelection?: boolean }
  | { type: 'cleared' }
  | { type: 'renamed'; name: string }
  | { type: 'select'; id: number | null }
  | { type: 'edit'; id: number; change: (draft: Story) => void }
  | { type: 'add'; story: Story }
  | { type: 'commitEpic'; id: number }
  | { type: 'move'; id: number; epic: unknown; beforeId?: number | null }
  | { type: 'moveGroup'; group: GroupRef; beforeKey?: string | null }
  | { type: 'renumberDisplayed' }
  | { type: 'delete'; id: number }
  | { type: 'deleteMany'; ids: ReadonlySet<number> }
  | { type: 'addDependency'; id: number; code: string }
  | { type: 'removeDependency'; id: number; code: string }
  | { type: 'applySuggestions'; rows: readonly ReviewRow[]; otherCodes?: ReadonlySet<string> }
  | { type: 'acceptSuggestions'; stories: Story[] }
  | { type: 'replaceStories'; stories: Story[] }
  | { type: 'setInitials'; initials: string }
  | { type: 'check'; ids: Iterable<number>; on: boolean; anchor: number | null }
  | { type: 'checkAll'; ids: Iterable<number>; on: boolean }
  | { type: 'bulk'; ids: ReadonlySet<number>; patch: BulkPatch };

const initial: BacklogState = {
  files: [],
  current: null,
  backlog: null,
  initials: '',
  selectedId: null,
  checked: new Set(),
  lastChecked: null,
  edits: 0,
};

// Story objects are never mutated once they are in state: every change replaces the story (or all of them).
// Deleted and frozen stories drop out of the ticked set (a frozen story cannot be ticked). The same Set stays when nothing drops.
function withStories(state: BacklogState, stories: Story[], extra: Partial<BacklogState> = {}): BacklogState {
  const tickable = new Set(stories.filter((s) => !s.frozen).map((s) => s.id));
  const kept = [...state.checked].filter((id) => tickable.has(id));
  const checked = kept.length === state.checked.size ? state.checked : new Set(kept);
  return { ...state, backlog: { ...state.backlog!, stories }, checked, edits: state.edits + 1, ...extra };
}

// IDs and links are recomputed by the ids.js function a case calls; an unchanged result leaves the state alone.
export function reducer(state: BacklogState, action: BacklogAction): BacklogState {
  switch (action.type) {
    case 'files':
      return { ...state, files: action.files };
    case 'loaded': {
      const stories = action.backlog.stories;
      const previousIndex = action.keepSelection ? (state.backlog?.stories.findIndex((s) => s.id === state.selectedId) ?? -1) : -1;
      return {
        ...state,
        current: action.name,
        backlog: action.backlog,
        initials: action.initials,
        selectedId: stories.length ? stories[Math.min(Math.max(previousIndex, 0), stories.length - 1)]!.id : null,
        checked: new Set(), // ids are assigned per load, so a selection cannot survive a reload
        lastChecked: null,
        edits: state.edits + (action.backlog.changed ? 1 : 0), // IDs assigned on load must be saved
      };
    }
    case 'cleared':
      return { ...state, current: null, backlog: null, initials: '', selectedId: null, checked: new Set(), lastChecked: null };
    case 'renamed':
      return { ...state, current: action.name };
    case 'select':
      return { ...state, selectedId: action.id };
    // A frozen story is read-only: an edit action for it changes nothing, even when the form is stale.
    case 'edit': {
      if (state.backlog!.stories.some((s) => s.id === action.id && s.frozen)) return state;
      const stories = state.backlog!.stories.map((s) => {
        if (s.id !== action.id) return s;
        const draft = { ...s, criteria: s.criteria.map((c) => ({ ...c })), clarifications: s.clarifications.map((p) => ({ ...p })) };
        action.change(draft);
        return draft;
      });
      return withStories(state, stories);
    }
    case 'add':
      return withStories(state, [...state.backlog!.stories, action.story], { selectedId: action.story.id });
    case 'commitEpic': {
      const stories = commitEpic(state.backlog!.stories, action.id, state.initials);
      return stories === state.backlog!.stories ? state : withStories(state, stories);
    }
    case 'move': {
      const stories = moveStory(state.backlog!.stories, action.id, action.epic, action.beforeId, state.initials);
      return stories === state.backlog!.stories ? state : withStories(state, stories, { selectedId: action.id });
    }
    case 'moveGroup': {
      const stories = moveGroup(state.backlog!.stories, action.group, action.beforeKey, state.initials);
      return stories === state.backlog!.stories ? state : withStories(state, stories);
    }
    case 'renumberDisplayed': {
      const stories = gatherFeatures(state.backlog!.stories, state.initials);
      return stories === state.backlog!.stories ? state : withStories(state, stories);
    }
    case 'delete': {
      const stories = state.backlog!.stories;
      const i = stories.findIndex((s) => s.id === action.id);
      if (i < 0) return state;
      const rest = removeStory(stories, action.id, state.initials);
      if (rest === stories) return state; // a frozen story is not deleted
      return withStories(state, rest, { selectedId: rest.length ? rest[Math.min(i, rest.length - 1)]!.id : null });
    }
    // Delete the ticked stories (action.ids) except frozen ones. The selected story moves to the nearest survivor.
    case 'deleteMany': {
      const stories = state.backlog!.stories;
      const { stories: rest } = removeStories(stories, action.ids, state.initials);
      if (rest === stories) return state;
      const i = stories.findIndex((s) => s.id === state.selectedId);
      const keep = rest.some((s) => s.id === state.selectedId);
      return withStories(state, rest, { selectedId: keep ? state.selectedId : (rest[Math.min(Math.max(i, 0), rest.length - 1)]?.id ?? null) });
    }
    // Link/unlink from the Graph tab. A link to a missing story, to itself, a repeat or one that closes a cycle is ignored.
    case 'addDependency': {
      const { stories } = state.backlog!;
      const from = stories.find((s) => s.id === action.id);
      const to = stories.find((s) => s.code === action.code);
      if (!from?.code || from.frozen || !to || from.dependsOn.includes(action.code) || wouldCycle(stories, from.code, action.code)) return state;
      return withStories(state, stories.map((s) => (s === from ? { ...s, dependsOn: [...s.dependsOn, action.code] } : s)));
    }
    case 'removeDependency': {
      const { stories } = state.backlog!;
      const from = stories.find((s) => s.id === action.id);
      if (from?.frozen || !from?.dependsOn.includes(action.code)) return state;
      const dependsOn = from.dependsOn.filter((c) => c !== action.code);
      return withStories(state, stories.map((s) => (s === from ? { ...s, dependsOn, ambiguous: s.ambiguous.filter((c) => c !== action.code) } : s)));
    }
    // Apply one review suggestion or a whole split group. A failed apply (stale row, cycle) leaves the state alone;
    // the caller runs applySuggestions first to show the reason.
    case 'applySuggestions': {
      const result = applySuggestions(state.backlog!.stories, action.rows, state.backlog!.headers, state.initials, action.otherCodes);
      return 'error' in result ? state : withStories(state, result.stories);
    }
    // Accept all: the stories acceptAll (viewer/shared/review/review.js) computed for a whole run, stored as one edit.
    case 'acceptSuggestions':
      return withStories(state, action.stories);
    // The whole story list was recomputed elsewhere (accepting proposed stories, see proposals.js): store it and save.
    case 'replaceStories': {
      const stories = action.stories;
      const keep = stories.some((s) => s.id === state.selectedId);
      return withStories(state, stories, { selectedId: keep ? state.selectedId : (stories[0]?.id ?? null) });
    }
    // The backlog's initials changed (the server accepted them): every ID that is not frozen is recomputed with them.
    case 'setInitials': {
      if (action.initials === state.initials) return state;
      const stories = renumber(state.backlog!.stories, action.initials);
      return stories === state.backlog!.stories ? { ...state, initials: action.initials } : withStories(state, stories, { initials: action.initials });
    }
    case 'check': {
      const checked = new Set(state.checked);
      for (const id of action.ids) {
        if (action.on) checked.add(id);
        else checked.delete(id);
      }
      return { ...state, checked, lastChecked: action.anchor };
    }
    // Ticks or unticks exactly action.ids (the rows on screen); a story the Stories search hides keeps its tick.
    case 'checkAll': {
      const checked = new Set(state.checked);
      for (const id of action.ids) {
        if (action.on) checked.add(id);
        else checked.delete(id);
      }
      return { ...state, checked, lastChecked: null };
    }
    case 'bulk': {
      const stories = state.backlog!.stories.map((s) => ({ ...s }));
      applyBulk(stories, action.ids, action.patch);
      return withStories(state, commitEpics(stories, action.ids, state.initials));
    }
    default:
      return state;
  }
}

// The whole editor state for one open backlog, plus the actions that change it and keep it on disk.
// `onIdChanges` receives each save's story ID changes (old code -> new code, '' = deleted) once the backlog is written;
// `onRelinked` is called after each relink job has rewritten the other backlogs.
export function useBacklog({ onIdChanges, onRelinked }: { onIdChanges: (changes: ReadonlyMap<string, string>) => void; onRelinked: () => void }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [status, setStatus] = useState<StatusReport>({ kind: 'idle', detail: '' });
  const [message, setMessage] = useState<string | null>(null);
  const [ready, setReady] = useState(false); // the first read of the backlog list (and the first backlog) is done

  const stateRef = useRef(state);
  stateRef.current = state;

  const ask = useConfirm();
  const autosave = useAutosave({ store, stateRef, onStatus: setStatus, onMessage: setMessage, ids: { stories: storiesOf, onIdChanges, onRelinked } });

  // Callers waiting for the render of an edit to mark the backlog dirty (see replaceStoriesAndSettle).
  const renderWaiters = useRef<(() => void)[]>([]);
  useEffect(() => {
    if (state.edits > 0) autosave.markDirty();
    renderWaiters.current.splice(0).forEach((resolve) => resolve());
  }, [state.edits, autosave]);

  const actions = useMemo(() => {
    async function refreshFiles() {
      const files = await store.list();
      dispatch({ type: 'files', files });
      return files;
    }

    // keepSelection: stay on the same position in the story list (a reload), rather than start at the top.
    async function loadFile(name: string, keepSelection = false) {
      const { content: text, initials } = await store.readBacklog(name);
      const backlog = loadBacklog(text, { initials });
      autosave.loaded(text, backlog.parsed); // the stories on disk, before the renumber on load
      dispatch({ type: 'loaded', name, backlog, initials, keepSelection });
      autosave.setStatus('saved');
      return backlog;
    }

    function clearCurrent() {
      autosave.loaded(null);
      dispatch({ type: 'cleared' });
      autosave.setStatus('idle');
    }

    const wrap = async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
      setMessage(null);
      try {
        return await fn();
      } catch (err) {
        setMessage(messageOf(err));
        return undefined;
      }
    };

    const addStory = (headers: readonly string[] = stateRef.current.backlog!.headers) => dispatch({ type: 'add', story: newStory(headers) });

    const edit = (id: number, change: (draft: Story) => void) => dispatch({ type: 'edit', id, change });

    // Asks first; the save that follows relinks the other backlogs ('' = deleted). Resolves true when the story was deleted.
    async function deleteStory(id: number | null) {
      const { backlog } = stateRef.current;
      const story = backlog?.stories.find((s) => s.id === id);
      if (story?.frozen) {
        setMessage('A frozen story cannot be deleted.');
        return false;
      }
      if (id === null) return false;
      const confirmed = await ask({ title: 'Delete this story?', message: `${story?.code || 'The selected story'} will be removed from the backlog.\n\nThis cannot be undone.`, confirmLabel: 'Delete', danger: true });
      if (!confirmed) return false;
      dispatch({ type: 'delete', id });
      return true;
    }

    return {
      // Resolves true once everything typed so far is on disk, false if saving is failing.
      settle: () => autosave.settle(),

      // Re-read the list and the open file (on tab focus). Local unsaved edits always win.
      async refreshFromDisk() {
        try {
          const files = await refreshFiles();
          const { current } = stateRef.current;
          if (current && !files.includes(current)) {
            setMessage(`${current} no longer exists.`);
            autosave.discardPending();
            if (files.length) await loadFile(files[0], true);
            else clearCurrent();
            return;
          }
          if (!current && files.length) return await loadFile(files[0], true);
          if (!current) return;
          const text = await store.read(current);
          if (text !== autosave.lastText() && !autosave.isBusy()) await loadFile(current, true);
        } catch (err) {
          setMessage(messageOf(err));
        }
      },

      async init() {
        try {
          const files = await refreshFiles();
          if (files.length) await loadFile(files[0], true);
        } catch (err) {
          setMessage(messageOf(err));
        } finally {
          setReady(true);
        }
      },

      // Resolves true when a new backlog was created and opened.
      newBacklog: () =>
        wrap(async () => {
          if (!(await autosave.leaveCurrentFile())) return false;
          const name = await store.create(NEW_BACKLOG_NAME); // the server writes the starting files
          await refreshFiles();
          const backlog = await loadFile(name);
          addStory(backlog.headers); // a new backlog starts with one blank story
          return true;
        }),

      selectFile: (name: string) =>
        wrap(async () => {
          if (!(await autosave.leaveCurrentFile())) return;
          await loadFile(name);
        }),

      // Resolves true when the file was renamed.
      renameFile: (wanted: string) =>
        wrap(async () => {
          const { current } = stateRef.current;
          if (!current || wanted === current) return false;
          if (!(await autosave.settle())) throw new Error('Cannot rename while your latest changes are unsaved.');
          const name = await store.rename(current, wanted);
          dispatch({ type: 'renamed', name });
          await refreshFiles();
          return true;
        }),

      openFolder: () => wrap(() => store.openFolder()),

      selectStory: (id: number | null) => dispatch({ type: 'select', id }),

      // `headers` is passed when the backlog was loaded in the same tick, before state has re-rendered.
      addStory,

      // Asks first. Resolves true when the story was deleted. The Editor deletes the selected story; a review's `delete`
      // suggestion names its story by id.
      deleteStory,
      deleteSelected: () => deleteStory(stateRef.current.selectedId),

      // Asks first. Deletes the stories in `ids` (the ticked rows on screen) that are not frozen; `hiddenCount` ticked stories
      // the search or filters hide are kept and named in the question. Returns { deleted, skipped } (skipped: frozen ones kept);
      // nothing is asked or deleted when all of them are frozen, and deleted is 0 when the user cancels.
      async deleteChecked(ids: ReadonlySet<number>, hiddenCount = 0) {
        const backlog = stateRef.current.backlog!;
        const { skipped } = removeStories(backlog.stories, ids, stateRef.current.initials);
        const deleted = [...ids].filter((id) => backlog.stories.some((s) => s.id === id)).length - skipped;
        if (deleted <= 0) return { deleted: 0, skipped };
        const noun = deleted === 1 ? 'story' : 'stories';
        const hiddenNote = hiddenCount ? `\n\n${hiddenCount} ticked ${hiddenCount === 1 ? 'story is' : 'stories are'} hidden by the search or filters and kept.` : '';
        const message = `${deleted} visible ${noun} will be removed from the backlog.${skipped ? `\n\n${skipped} frozen ${skipped === 1 ? 'story is' : 'stories are'} kept.` : ''}${hiddenNote}\n\nThis cannot be undone.`;
        if (!(await ask({ title: `Delete ${deleted} ${noun}?`, message, confirmLabel: 'Delete', danger: true }))) return { deleted: 0, skipped: 0 };
        dispatch({ type: 'deleteMany', ids });
        return { deleted, skipped };
      },

      // Select the neighbouring story in display order.
      moveSelection(delta: number) {
        const { backlog, selectedId } = stateRef.current;
        const stories = displayOrder(backlog?.stories ?? []);
        const next = stories[stories.findIndex((s) => s.id === selectedId) + delta] as Story | undefined;
        if (!next) return false;
        dispatch({ type: 'select', id: next.id });
        return true;
      },

      editStory: edit,
      commitEpic: (id: number) => dispatch({ type: 'commitEpic', id }),
      addDependency: (id: number, code: string) => dispatch({ type: 'addDependency', id, code }),
      removeDependency: (id: number, code: string) => dispatch({ type: 'removeDependency', id, code }),
      // Stories whose ID changes after a move, a group move or Renumber are followed by the save (useAutosave `ids`).
      moveStory: (id: number, epic: unknown, beforeId?: number | null) => dispatch({ type: 'move', id, epic, beforeId }),
      // `group` is { epic } or { epic, feature }; beforeKey the epic or feature to land before (null = last).
      moveGroup: (group: GroupRef, beforeKey?: string | null) => dispatch({ type: 'moveGroup', group, beforeKey }),
      // Asks first; nothing changes when the user cancels.
      async renumberDisplayed() {
        const { stories } = stateRef.current.backlog!;
        const after = gatherFeatures(stories, stateRef.current.initials);
        if (after === stories) return;
        const recoded = recodedBetween(stories, after);
        const n = recoded.size;
        const effect = n ? `${n} ${n === 1 ? 'story gets' : 'stories get'} a new ID, and links to ${n === 1 ? 'it are' : 'them are'} updated.` : 'No ID changes; the rows are only put in the order shown.';
        const message = `Put the stories of each feature together, in the order shown, and renumber.\n\n${effect} Frozen stories keep their IDs.\n\nThis cannot be undone.`;
        if (!(await ask({ title: 'Renumber the backlog?', message, confirmLabel: 'Renumber' }))) return;
        dispatch({ type: 'renumberDisplayed' });
      },

      replaceStories: (stories: Story[]) => dispatch({ type: 'replaceStories', stories }),
      // Replaces the stories, waits until the edit has rendered (that is when the save is marked pending), then settles.
      // Resolves true once the file and every other backlog are written, false if saving is failing.
      async replaceStoriesAndSettle(stories: Story[]) {
        const rendered = new Promise<void>((resolve) => renderWaiters.current.push(resolve));
        dispatch({ type: 'replaceStories', stories });
        await rendered;
        return autosave.settle();
      },
      // The next save reports these old codes as moved to a new code in another backlog, not as deleted (a migration).
      registerForwards: (forwards: ReadonlyMap<string, string>) => autosave.registerForwards(forwards),

      toggleChecked: (ids: Iterable<number>, on: boolean, anchor: number | null) => dispatch({ type: 'check', ids, on, anchor }),
      checkAll: (on: boolean, ids: Iterable<number>) => dispatch({ type: 'checkAll', on, ids }),
      // Edits the stories in `ids` (the ticked rows on screen). Resolves { skipped }: the frozen ones, which a bulk edit leaves.
      applyBulkPatch(patch: BulkPatch, ids: ReadonlySet<number>) {
        const skipped = stateRef.current.backlog!.stories.filter((s) => ids.has(s.id) && s.frozen).length;
        dispatch({ type: 'bulk', patch, ids });
        return { skipped };
      },

      // Asks the server to change the backlog's initials, then renumbers the stories that are not frozen. Resolves
      // { ok: true } (also when nothing changed) or { error } with the server's refusal; nothing changes on error.
      async setInitials(wanted: string): Promise<{ ok: true } | { error: string }> {
        const { current, initials } = stateRef.current;
        if (!current || wanted.trim().toUpperCase() === initials) return { ok: true };
        try {
          const stored = await store.setInitials(current, wanted);
          dispatch({ type: 'setInitials', initials: stored });
          return { ok: true };
        } catch (err) {
          return { error: messageOf(err) };
        }
      },

      // Resolves { ok: true } or { error } (the edit is not made on error). `otherCodes` are the other backlogs' story codes
      // (a Depends On add may name one).
      applySuggestions(rows: readonly ReviewRow[], otherCodes?: ReadonlySet<string>): { ok: true } | { error: string } {
        const backlog = stateRef.current.backlog!;
        const result = applySuggestions(backlog.stories, rows, backlog.headers, stateRef.current.initials, otherCodes);
        if ('error' in result) return { error: result.error };
        dispatch({ type: 'applySuggestions', rows, otherCodes });
        return { ok: true };
      },

      // Applies the eligible units in order as one edit. Returns { applied, skipped } (see acceptAll in viewer/shared/review/review.js).
      acceptAll(units: Parameters<typeof acceptAll>[1], otherCodes?: ReadonlySet<string>) {
        const backlog = stateRef.current.backlog!;
        const result = acceptAll(backlog.stories, units, backlog.headers, stateRef.current.initials, otherCodes);
        if (result.applied.length) dispatch({ type: 'acceptSuggestions', stories: result.stories });
        return { applied: result.applied, skipped: result.skipped };
      },
    };
  }, [autosave, ask]);

  const selected = state.backlog?.stories.find((s) => s.id === state.selectedId) ?? null;

  return { state, selected, status, message, ready, actions };
}

export type BacklogActions = ReturnType<typeof useBacklog>['actions'];
