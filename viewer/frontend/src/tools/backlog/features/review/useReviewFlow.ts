import { useEffect, useMemo, useRef, useState } from 'react';
import type { BacklogFile, Story } from '#shared/types.ts';
import type { Ask } from '#frontend/src/shared/hooks/useConfirm.ts';
import type { BacklogActions } from '#frontend/src/tools/backlog/shell/useBacklog.ts';
import type { ReviewUnit } from '#shared/review/review.ts';
import { unitsOf, unitStoryCode, unitState, openCounts, orphanUnits, reviewOverview, acceptAll as acceptReviewUnits, acceptSummaryText } from '#shared/review/review.ts';
import { FileApiError, createFileStore, messageOf, relink } from '#frontend/src/shared/api/files.ts';
import type { MigrateRequest } from '#frontend/src/tools/backlog/shared/useMigrateFlow.ts';
import { planSplit, unitPath } from '#frontend/src/tools/backlog/shared/review-paths.ts';
import type { TargetRead } from '#frontend/src/tools/backlog/shared/review-paths.ts';
import { useReview } from './useReview.ts';

const store = createFileStore('backlog');

// Review suggestions for the open backlog (its review file), shown next to the fields they concern: the counts and
// units the Editor needs, Apply, Dismiss and Accept all. (Leaving the Review tab when the file goes away is resolveTab's job, see useTab.)
// A unit that edits the open backlog is applied by the backlog hook. A move, a delete and a split into another backlog have
// their own paths (see applyUnit); `startMove` opens the shared migration (a feature never imports another feature, and the
// migration needs this hook's review, so the caller hands it over late).
export function useReviewFlow({ current, stories, backlog, initials, selected, files, backlogs, otherCodes, actions, ask, startMove, onIdChanges, onWritten }: {
  current: string | null;
  stories: Story[];
  backlog: BacklogFile | null;
  initials: string;
  selected: Story | null;
  files: readonly string[];
  backlogs: readonly string[]; // the data folder's other backlogs, by name
  otherCodes: ReadonlySet<string>; // the story codes of those backlogs
  actions: BacklogActions;
  ask: Ask;
  startMove: (request: MigrateRequest) => void;
  // Makes the open backlog's review rows and proposals follow ID changes made outside its own save (a target's renumber).
  onIdChanges: (changes: ReadonlyMap<string, string>) => void;
  // Called once another backlog was written, so the index of the other backlogs is read again.
  onWritten: () => void;
}) {
  const review = useReview(current);
  const reviewUnits = useMemo(() => unitsOf(review.rows), [review.rows]);
  const suggestionCounts = useMemo(() => openCounts(review.rows, stories, backlogs), [review.rows, stories, backlogs]);
  const orphans = useMemo(() => orphanUnits(review.rows, stories), [review.rows, stories]);
  const selectedUnits = selected?.code ? reviewUnits.filter((u) => unitStoryCode(u) === selected.code) : [];
  // The latest values, read after each await (an Apply outlives the render that started it).
  const latest = useRef({ current, stories, backlog, initials, files, otherCodes });
  latest.current = { current, stories, backlog, initials, files, otherCodes };
  const applying = useRef(false); // one Apply that writes to another backlog at a time
  const [acceptSummary, setAcceptSummary] = useState<string | null>(null);
  useEffect(() => setAcceptSummary(null), [current]);

  // A move: the row is marked applied first, so it stays out of the suggestions that travel with the story, then the shared
  // migration opens with the target chosen. Cancel (or a refusal before anything was written) puts the row back to open.
  const applyMove = (unit: ReviewUnit, code: string, target: string) => {
    const story = stories.find((s) => s.code === code);
    const state = unitState(unit, stories, backlogs);
    if (state.state === 'stale') return review.notify(`Cannot apply: ${state.why}.`);
    if (state.state === 'frozen' || !story) return review.notify(`Cannot apply: ${code} is frozen and cannot be moved.`);
    review.decide(unit.indexes, 'applied');
    startMove({ ids: new Set([story.id]), target, onSettled: (outcome) => { if (outcome === 'unchanged') review.decide(unit.indexes, 'open'); } });
  };

  // A delete: the editor's own delete (its confirmation, its relink of the other backlogs on save), then the row is applied.
  // A cancelled confirmation leaves the row open.
  const applyDelete = async (unit: ReviewUnit, code: string) => {
    const story = stories.find((s) => s.code === code);
    if (!story) return review.notify(`${code} no longer exists or was renumbered.`);
    if (await actions.deleteStory(story.id)) review.decide(unit.indexes, 'applied');
  };

  // A split with a new story in another backlog. Each target is written first (the file API never creates a file), then the
  // open backlog gets the result, so its save relinks the other backlogs, then the group is applied. A failed write
  // applies nothing to the open backlog and leaves the rows open.
  const applySplit = async (unit: ReviewUnit, names: string[]) => {
    if (applying.current) return;
    applying.current = true;
    try {
      if (!(await actions.settle())) return review.notify('Nothing was applied: your latest changes are not saved yet. Fix the save problem and try again.');
      let reads: TargetRead[];
      try {
        reads = await Promise.all(names.map(async (name) => ({ name, ...(await store.readBacklog(name)) })));
      } catch (err) {
        return review.notify(`Nothing was applied: a target backlog could not be read. ${messageOf(err)}`);
      }
      const now = latest.current;
      const plan = planSplit({ source: now.stories, headers: now.backlog!.headers, initials: now.initials, rows: unit.rows, reads, otherCodes: now.otherCodes });
      if ('error' in plan) return review.notify(plan.error);

      const written: string[] = [];
      for (const write of plan.writes) {
        try {
          await store.write(write.name, write.text);
        } catch (err) {
          const code = err instanceof FileApiError && err.code === 'not-found' ? ` ${write.name} has no file, and a suggestion never creates one.` : '';
          const left = written.length ? ` ${written.join(', ')} was already written and now holds the new story; delete it there or apply the split again.` : '';
          return review.notify(`Nothing was applied to ${now.current}.${code} ${messageOf(err)}${left}`);
        }
        written.push(write.name);
      }
      for (const write of plan.writes.filter((w) => w.changes.size)) {
        // A target that was out of order was put in order: the other backlogs follow (not the open backlog, planSplit did that).
        const others = now.files.filter((f) => f !== now.current && f !== write.name);
        const reply = await relink(write.name, write.changes, others).catch((err: unknown) => ({ failed: [{ name: write.name, file: '', message: messageOf(err) }] }));
        if (reply.failed.length) {
          const first = reply.failed[0]!;
          return review.notify(`${write.name} was rewritten, but its renumbering could not reach ${first.name}${first.file ? `/${first.file}` : ''}: ${first.message} Close the file and apply the split again.`);
        }
        onIdChanges(write.changes);
      }

      const saved = actions.replaceStoriesAndSettle(plan.stories);
      review.decide(unit.indexes, 'applied');
      await saved;
      onWritten();
      setAcceptSummary(`Split applied: ${plan.writes.map((w) => `${w.created.join(', ')} created in ${w.name}`).join('; ')}.`);
    } finally {
      applying.current = false;
    }
  };

  const applyUnit = (unit: ReviewUnit) => {
    const path = unitPath(unit);
    if (path.kind === 'move') return applyMove(unit, path.code, path.target);
    if (path.kind === 'delete') return void applyDelete(unit, path.code);
    if (path.kind === 'split-across') return void applySplit(unit, path.targets);
    const result = actions.applySuggestions(unit.rows, otherCodes);
    if ('error' in result) review.notify(result.error);
    else review.decide(unit.indexes, 'applied');
  };
  const dismissUnit = (unit: ReviewUnit) => review.decide(unit.indexes, 'dismissed');
  // Accept all (whole review or one Area): confirm with the number a dry run applies, then apply the run as one edit.
  // A move, a delete and a split into another backlog are left open (see acceptAll in the shared review logic).
  const acceptUnits = async (units: ReviewUnit[]) => {
    const expected = acceptReviewUnits(stories, units, backlog!.headers, initials, otherCodes).applied.length;
    const noun = `review suggestion${expected > 1 ? 's' : ''}`;
    if (expected && !(await ask({ title: `Apply ${expected} ${noun}?`, message: `${expected} ${noun} will be applied to the backlog.`, confirmLabel: 'Apply' }))) return;
    const { applied, skipped } = actions.acceptAll(units, otherCodes);
    if (applied.length) review.decide(applied.flatMap((u) => u.indexes), 'applied');
    review.notify(null);
    setAcceptSummary(acceptSummaryText(applied.length, skipped));
  };
  const openReviewCount = useMemo(() => reviewOverview(review.rows, stories, backlogs).openCount, [review.rows, stories, backlogs]);
  const dismissOrphans = () => review.decide(orphans.flatMap((u) => u.indexes), 'dismissed');
  return { review, suggestionCounts, orphans, selectedUnits, applyUnit, dismissUnit, acceptSummary, acceptUnits, openReviewCount, dismissOrphans };
}
