import { useCallback, useRef, useState } from 'react';
import type { ReviewRow, Story } from '#shared/types.ts';
import type { Ask } from '#frontend/src/shared/hooks/useConfirm.ts';
import type { BacklogActions } from '#frontend/src/tools/backlog/shell/useBacklog.ts';
import { FileApiError, createFileStore, messageOf, relink } from '#frontend/src/shared/api/files.ts';
import { idChanges, relinkStories } from '#shared/backlog/ids.ts';
import { loadBacklog, serializeBacklog } from '#shared/backlog/model.ts';
import { migrateStories } from '#shared/backlog/proposals.ts';
import { moveReviewRows, parseReview, serializeReview } from '#shared/review/review.ts';
import { moveDesignRows, parseDesignIndexCsv, retargetDesignRows, serializeDesignIndex } from '#shared/design/design-index-csv.ts';
import type { DesignIndexRow } from '#shared/design/design-index-csv.ts';

const store = createFileStore('backlog');

// A target without the file gains one (the file API's write never creates a file).
function creatingStore(files: ReturnType<typeof createFileStore>) {
  return {
    ...files,
    async write(name: string, text: string) {
      try {
        await files.write(name, text);
      } catch (err) {
        if (!(err instanceof FileApiError) || err.code !== 'not-found') throw err;
        await files.create(name, text);
      }
    },
  };
}
const reviewStore = creatingStore(createFileStore('review'));
const designStore = creatingStore(createFileStore('design-index'));

// The rows of a design-index.csv text, or the reason it cannot be read.
function readDesignRows(text: string): { ok: true; rows: DesignIndexRow[] } | { ok: false; error: string } {
  try {
    return { ok: true, rows: parseDesignIndexCsv(text) };
  } catch (err) {
    return { ok: false, error: messageOf(err) };
  }
}

// A backlog the stories can move to: its folder name and its initials.
export interface MigrateTarget {
  name: string;
  initials: string;
}

// What one migration asks for: the stories to move (by internal id), the backlog the dialog opens with chosen (the review's
// move suggestion names one) and what to do once it is over. `onSettled` runs once: with 'moved' when the stories reached the
// target and the source, 'unchanged' when nothing was written (Cancel, a declined confirmation, a refusal before any write),
// and 'partial' when a write failed after the target had changed (the note then says how to finish).
export type MigrateOutcome = 'moved' | 'unchanged' | 'partial';

export interface MigrateRequest {
  ids: ReadonlySet<number>;
  target?: string;
  onSettled?: (outcome: MigrateOutcome) => void;
}

export interface MigrateNote {
  kind: 'ok' | 'error';
  text: string;
}

// The "Migrate" action: moves stories into another backlog of the data folder. The Stories tab opens it for the ticked rows and
// the Review tab for the story of a `move` suggestion (with the target already chosen).
// The order matters (design decision 7): settle the open backlog, read the target, its review file and the two design indexes
// fresh, work out the move, ask, write the target, its review file and its design index, and only then change the open backlog
// (its design index first), so a failed target write leaves everything as it was. The open review suggestions of the moved
// stories move with them (removed from the source review), and so do their design rows. The open backlog's own design index
// loses them before its save, because the relink of that save would rename them there instead of dropping them; the moved rows
// keep the source's IDs until that relink renames them in the target. The flow then waits
// for the open backlog's save, which writes the source and relinks every other backlog once (see useAutosave `registerForwards`).
// `review` is the slice of the review result this flow uses (a feature never imports another feature).
export function useMigrateFlow({ current, stories, headers, initials, files, actions, review, ask, onIdChanges, onMoved }: {
  current: string | null;
  stories: Story[];
  headers: readonly string[];
  initials: string;
  files: readonly string[];
  actions: BacklogActions;
  review: { rows: ReviewRow[]; remove: (indexes: Iterable<number>) => void };
  ask: Ask;
  // Makes the open backlog's proposals and review rows follow ID changes made outside its own save (the target's renumber).
  onIdChanges: (changes: ReadonlyMap<string, string>) => void;
  // Called once the migration has reached every backlog, so the index of the other backlogs is read again.
  onMoved: () => void;
}) {
  const [dialog, setDialog] = useState<{ targets: MigrateTarget[] | null; problem: string | null; count: number; target: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<MigrateNote | null>(null);
  // The latest values, read after each await (the flow outlives the render that started it).
  const latest = useRef({ current, stories, headers, initials, review, files });
  latest.current = { current, stories, headers, initials, review, files };
  const request = useRef<MigrateRequest | null>(null); // the migration the open dialog is for

  const others = files.filter((f) => f !== current);

  // Opens the target dialog and reads the initials of the other backlogs. Changes nothing on disk.
  const openDialog = useCallback(async (asked: MigrateRequest) => {
    request.current = asked;
    setNote(null);
    setDialog({ targets: null, problem: null, count: asked.ids.size, target: asked.target ?? '' });
    const { current: open, files: all } = latest.current;
    const results = await Promise.allSettled(all.filter((f) => f !== open).map(async (name) => ({ name, initials: (await store.readBacklog(name)).initials })));
    const targets = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const failed = results.length - targets.length;
    setDialog((open) => (open ? { ...open, targets, problem: failed ? `${failed} backlog${failed === 1 ? '' : 's'} could not be read and ${failed === 1 ? 'is' : 'are'} not listed.` : null } : open));
  }, []);

  // Tells the one who asked how it ended, once.
  const settle = useCallback((outcome: MigrateOutcome) => {
    const asked = request.current;
    request.current = null;
    asked?.onSettled?.(outcome);
  }, []);

  // Cancel and Escape: nothing changes.
  const closeDialog = useCallback(() => {
    setDialog(null);
    settle('unchanged');
  }, [settle]);

  const failWith = (outcome: MigrateOutcome) => (text: string): MigrateOutcome => {
    setNote({ kind: 'error', text });
    return outcome;
  };

  // Moves the stories of the open dialog's request to the backlog `targetName`, and tells the request how it ended.
  const run = async (targetName: string) => {
    const asked = request.current;
    const source = latest.current.current;
    if (!source || busy || !asked) return;
    setDialog(null);
    setNote(null);
    setBusy(true);
    try {
      settle(await move(source, targetName, asked.ids));
    } finally {
      setBusy(false);
    }
  };

  const move = async (source: string, targetName: string, ids: ReadonlySet<number>): Promise<MigrateOutcome> => {
    const fail = failWith('unchanged');
    // A write failed after the target had changed: the stories may be in both backlogs.
    const failPartial = failWith('partial');
    if (!(await actions.settle())) return fail('Nothing was moved: your latest changes are not saved yet. Fix the save problem and try again.');
    const now = latest.current;

    let read;
    try {
      read = await store.readBacklog(targetName);
    } catch (err) {
      return fail(`Nothing was moved: ${targetName} could not be read. ${messageOf(err)}`);
    }
    let targetReviewText;
    try {
      targetReviewText = await reviewStore.read(targetName); // a backlog with no review file reads as empty
    } catch (err) {
      return fail(`Nothing was moved: the review suggestions of ${targetName} could not be read. ${messageOf(err)}`);
    }
    let targetDesignText;
    let sourceDesignText;
    try {
      [targetDesignText, sourceDesignText] = await Promise.all([designStore.read(targetName), designStore.read(source)]);
    } catch (err) {
      return fail(`Nothing was moved: a design index could not be read. ${messageOf(err)}`);
    }
    const target = loadBacklog(read.content, { initials: read.initials });
    // The target's own IDs changed on load (its file was out of order): every other backlog must follow them too.
    const targetChanges = idChanges(target.parsed, target.stories);
    // Links of the open backlog to the target's old codes follow in memory, because the server never rewrites the open backlog.
    const sourceStories = targetChanges.size ? relinkStories(now.stories, targetChanges) : now.stories;

    const result = migrateStories({
      source: { stories: sourceStories, headers: [...now.headers] },
      target: { stories: target.stories, headers: target.headers },
      ids, sourceInitials: now.initials, targetInitials: read.initials,
    });
    if ('error' in result) return fail(result.error);

    const moved = sourceStories.filter((s) => ids.has(s.id));
    const parsedReview = parseReview(targetReviewText);
    const movedRows = moveReviewRows(now.review.rows, parsedReview.ok ? parsedReview.rows : [], moved.map((s) => s.code));
    if (movedRows.moved && !parsedReview.ok) return fail(`Nothing was moved: the review file of ${targetName} could not be read. ${parsedReview.error}`);
    const sourceDesign = readDesignRows(sourceDesignText);
    if (!sourceDesign.ok) return fail(`Nothing was moved: design-index.csv of ${source} could not be read. ${sourceDesign.error}`);
    // The target's own rows follow its renumber (the server's relink skips the target), then the moved rows join them.
    const targetDesign = readDesignRows(targetDesignText);
    const targetOwnRows = targetDesign.ok ? retargetDesignRows(targetDesign.rows, targetChanges) : [];
    const designMove = moveDesignRows(sourceDesign.rows, targetOwnRows, moved.map((s) => s.code));
    if (!targetDesign.ok && designMove.moved) return fail(`Nothing was moved: design-index.csv of ${targetName} could not be read. ${targetDesign.error}`);
    const writesTargetDesign = designMove.moved > 0 || (targetDesign.ok && targetOwnRows !== targetDesign.rows);
    const count = moved.length;
    const noun = count === 1 ? 'story' : 'stories';
    const suggestions = movedRows.moved
      ? `\n\n${movedRows.moved} open review suggestion${movedRows.moved === 1 ? '' : 's'} on ${count === 1 ? 'it' : 'them'} will move with ${count === 1 ? 'it' : 'them'}.`
      : '';
    const designRows = designMove.moved
      ? `\n\n${designMove.moved} design row${designMove.moved === 1 ? '' : 's'} will move with ${count === 1 ? 'it' : 'them'}.`
      : '';
    const message = `${count} ${noun} will move from ${source} to ${targetName} and get new IDs there. Links in the other backlogs are updated.${suggestions}${designRows}\n\nThis cannot be undone.`;
    if (!(await ask({ title: `Migrate ${count} ${noun} to ${targetName}?`, message, confirmLabel: 'Migrate' }))) return 'unchanged';

    // The target is written first. If that fails, nothing has changed and the stories stay where they are.
    try {
      await store.write(targetName, serializeBacklog({ headers: result.targetHeaders, stories: result.target, hasBom: target.hasBom }));
    } catch (err) {
      return fail(`Nothing was moved. ${messageOf(err)}`);
    }
    if (movedRows.moved) {
      try {
        await reviewStore.write(targetName, serializeReview(movedRows.target));
      } catch (err) {
        return failPartial(`The ${count === 1 ? 'story is' : 'stories are'} now in both ${source} and ${targetName}, but the review suggestions could not be written to ${targetName}. ${messageOf(err)} Delete the ${count === 1 ? 'story' : 'stories'} from ${source} to finish the move, or delete ${count === 1 ? 'it' : 'them'} from ${targetName} before you migrate again.`);
      }
    }
    if (writesTargetDesign) {
      try {
        await designStore.write(targetName, serializeDesignIndex(designMove.target));
      } catch (err) {
        return failPartial(`The ${count === 1 ? 'story is' : 'stories are'} now in both ${source} and ${targetName}, but the design index could not be written to ${targetName}. ${messageOf(err)} Delete the ${count === 1 ? 'story' : 'stories'} from ${source} to finish the move, or delete ${count === 1 ? 'it' : 'them'} from ${targetName} before you migrate again.`);
      }
    }
    if (designMove.moved) {
      try {
        await designStore.write(source, serializeDesignIndex(designMove.source));
      } catch (err) {
        return failPartial(`The ${count === 1 ? 'story is' : 'stories are'} now in both ${source} and ${targetName}, and the design rows are in both too: design-index.csv of ${source} could not be written. ${messageOf(err)} Close the file and migrate again, or delete ${count === 1 ? 'the story' : 'the stories'} from ${targetName}.`);
      }
    }
    if (targetChanges.size) {
      // Not the open backlog: its files are in memory and it was relinked above.
      const others = now.files.filter((f) => f !== source && f !== targetName);
      const reply = await relink(targetName, targetChanges, others).catch((err: unknown) => ({ failed: [{ name: targetName, file: '', message: messageOf(err) }] }));
      if (reply.failed.length) {
        const first = reply.failed[0]!;
        return failPartial(`Nothing was moved out of ${source}, but ${targetName} was rewritten and its renumbering could not reach ${first.name}${first.file ? `/${first.file}` : ''}: ${first.message} Close the file and migrate again.`);
      }
      onIdChanges(targetChanges);
    }

    actions.registerForwards(result.forwards);
    const sourceSaved = actions.replaceStoriesAndSettle(result.source); // the moved stories leave the ticked set with it
    if (movedRows.moved) now.review.remove(movedRows.indexes);
    // The source is written and every other backlog relinked before the note shows (design decision 7, step 7): a
    // reload right after the note then finds the backlogs consistent.
    await sourceSaved;
    onMoved();
    const codes = [...result.forwards.values()];
    const shown = codes.length > 3 ? `${codes.slice(0, 3).join(', ')} and ${codes.length - 3} more` : codes.join(', ');
    setNote({ kind: 'ok', text: `${count} ${noun} moved to ${targetName} as ${shown}.` });
    return 'moved';
  };

  return { others, dialog, busy, note, openDialog, closeDialog, run };
}

export type MigrateFlow = ReturnType<typeof useMigrateFlow>;
