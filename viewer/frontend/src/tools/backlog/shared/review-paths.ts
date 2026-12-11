import type { ReviewRow, Story } from '#shared/types.ts';
import type { ReviewUnit, SplitResult } from '#shared/review/review.ts';
import { splitAcrossBacklogs } from '#shared/review/review.ts';
import { idChanges, relinkStories } from '#shared/backlog/ids.ts';
import { loadBacklog, serializeBacklog } from '#shared/backlog/model.ts';

// How the viewer applies a review unit. A plain unit is an edit of the open backlog (applySuggestions); the other three
// each have a path of their own, because they change a story as a whole or write to another backlog.
export type UnitPath =
  | { kind: 'edit' }
  | { kind: 'move'; code: string; target: string }
  | { kind: 'delete'; code: string }
  | { kind: 'split-across'; targets: string[] };

export function unitPath(unit: ReviewUnit): UnitPath {
  const first = unit.rows[0];
  if (!unit.group && first.action === 'move') return { kind: 'move', code: first.storyId, target: first.suggested.trim() };
  if (!unit.group && first.action === 'delete') return { kind: 'delete', code: first.storyId };
  const remote = unit.rows.filter((r) => r.action === 'add-story' && r.field === 'Backlog');
  if (remote.length) return { kind: 'split-across', targets: [...new Set(remote.map((r) => r.suggested.trim()))] };
  return { kind: 'edit' };
}

// A target backlog as read from disk: its name, its text and its initials (the file API gives the initials with the text).
export interface TargetRead {
  name: string;
  content: string;
  initials: string;
}

// What an Apply of a split across backlogs writes: each target's new text first, then the open backlog's new stories
// (its save relinks the other backlogs). `changes` are the IDs a target changed when its file was read (it was out of
// order), which the other backlogs must follow; empty for a target in order. `created` are the new stories' final IDs.
export interface SplitPlan {
  stories: Story[];
  writes: { name: string; text: string; changes: ReadonlyMap<string, string>; created: string[] }[];
}

// Works out a split whose new stories go to other backlogs, from the open backlog and the texts of the target backlogs.
// Pure: nothing is read or written. The links of the open backlog follow a target's changed IDs first (as Migrate does,
// because the server never rewrites the open backlog). `otherCodes` are the story codes of every other backlog.
// Returns the plan or { error } (a target missing, a stale row, a cycle), in which case nothing is to be written.
export function planSplit(args: {
  source: Story[];
  headers: readonly string[];
  initials: string;
  rows: readonly ReviewRow[];
  reads: readonly TargetRead[];
  otherCodes: ReadonlySet<string>;
}): SplitPlan | { error: string } {
  const { source, headers, initials, rows, reads, otherCodes } = args;
  const loaded = reads.map((read) => {
    const backlog = loadBacklog(read.content, { initials: read.initials });
    return { read, backlog, changes: idChanges(backlog.parsed, backlog.stories) };
  });
  const followed = new Map(loaded.flatMap((l) => [...l.changes]));
  const sourceStories = followed.size ? relinkStories(source, followed) : source;

  const result: SplitResult = splitAcrossBacklogs({
    source: sourceStories,
    targets: loaded.map((l) => ({ name: l.read.name, stories: l.backlog.stories, headers: l.backlog.headers, initials: l.read.initials })),
    rows, headers, initials, otherCodes,
  });
  if ('error' in result) return result;

  const writes = result.targets.map((t) => {
    const l = loaded.find((x) => x.read.name === t.name)!;
    return { name: t.name, text: serializeBacklog({ headers: l.backlog.headers, stories: t.stories, hasBom: l.backlog.hasBom }), changes: l.changes, created: t.created.map((s) => s.code) };
  });
  return { stories: result.stories, writes };
}
