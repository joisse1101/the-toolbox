import type { Story } from '#shared/types.ts';
import type { DesignIndexRow } from '#shared/design/design-index-csv.ts';
import { buildDesignIndex, checkCoverage, compareIndex } from '#shared/skill-support/design-index.ts';

// The design state of a story for the Stories tab. Pure: the rows of `design-index.csv` and the backlog's stories come in,
// one entry per story that has rows comes out. A story with no rows has no entry.

export type DesignState = 'designed' | 'outdated' | 'gaps';
export type GapReason = 'no-artboard' | 'no-error-artboard';

export interface DesignGap {
  criterion: string;
  reason: GapReason;
}

export interface DesignEntry {
  state: DesignState;
  title: string; // the story's Title in the backlog now
  retitled: boolean;
  oldTitle: string | null; // the Title the rows hold, when it differs
  removed: string[]; // criteria the rows hold and the story no longer does
  added: string[]; // criteria the story holds and the rows do not
  gaps: DesignGap[];
}

const LABELS: Record<DesignState, string> = { designed: 'Designed', outdated: 'Out of date', gaps: 'Gaps' };

// Sort ranks as strings, because sortStories compares text: out of date first, then gaps, then designed. No entry is blank.
const RANKS: Record<DesignState, string> = { outdated: '1', gaps: '2', designed: '3' };

export function designLabel(state: DesignState): string {
  return LABELS[state];
}

export function designSortValue(entry: DesignEntry | undefined): string {
  return entry ? RANKS[entry.state] : '';
}

// Out of date wins over gaps: a story that changed after its design needs the design redone before its gaps matter. Rows for
// an ID the backlog lacks get no entry, and an empty designs list keeps compareIndex from reporting stories as new.
export function designStates(rows: readonly DesignIndexRow[], stories: readonly Story[]): Map<string, DesignEntry> {
  const index = buildDesignIndex(rows);
  const comparison = compareIndex(index, stories, []);
  const coverage = checkCoverage(index);
  const entries = new Map<string, DesignEntry>();
  for (const { storyId } of index.stories) {
    const story = stories.find((s) => s.code === storyId);
    if (!story) continue;
    const gaps: DesignGap[] = [
      ...coverage.noArtboard.filter((p) => p.storyId === storyId).map((p): DesignGap => ({ criterion: p.criterion, reason: 'no-artboard' })),
      ...coverage.noErrorArtboard.filter((p) => p.storyId === storyId).map((p): DesignGap => ({ criterion: p.criterion, reason: 'no-error-artboard' })),
    ];
    const changed = comparison.changed.find((c) => c.storyId === storyId);
    if (changed) {
      entries.set(storyId, { state: 'outdated', title: changed.title, retitled: changed.oldTitle !== null, oldTitle: changed.oldTitle, removed: changed.removed, added: changed.added, gaps });
      continue;
    }
    const state: DesignState = gaps.length > 0 ? 'gaps' : 'designed';
    entries.set(storyId, { state, title: story.title.trim(), retitled: false, oldTitle: null, removed: [], added: [], gaps });
  }
  return entries;
}

const bullets = (items: readonly string[]): string[] => items.map((item) => `- ${item}`);

// Plain text for the cell's tooltip: what the state means, then the next step.
export function designTooltip(entry: DesignEntry): string {
  if (entry.state === 'designed') {
    return ['The design is complete: every criterion has artboards and the index matches the story.', 'Next: plan the story with jois-story-plan.'].join('\n');
  }
  if (entry.state === 'outdated') {
    const lines = ['The story changed after it was designed.'];
    if (entry.oldTitle !== null) lines.push(`The title changed. It was "${entry.oldTitle}".`);
    if (entry.removed.length > 0) lines.push('Criteria removed since the design:', ...bullets(entry.removed));
    if (entry.added.length > 0) lines.push('Criteria added since the design:', ...bullets(entry.added));
    lines.push('Next: update the design with jois-story-design.');
    return lines.join('\n');
  }
  const missing = entry.gaps.filter((g) => g.reason === 'no-artboard').map((g) => g.criterion);
  const noError = entry.gaps.filter((g) => g.reason === 'no-error-artboard').map((g) => g.criterion);
  const lines = ['The design has gaps.'];
  if (missing.length > 0) lines.push('Criteria without an artboard:', ...bullets(missing));
  if (noError.length > 0) lines.push('Failure criteria without an error-state artboard:', ...bullets(noError));
  lines.push('Next: update the design with jois-story-design.');
  return lines.join('\n');
}
