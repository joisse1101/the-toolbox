import type { Story } from '#shared/types.ts';
import type { DesignIndexRow } from '#shared/design/design-index-csv.ts';
import { buildDesignIndex, checkCoverage, compareIndex } from '#shared/skill-support/design-index.ts';

// The design state of a story for the Stories tab. Pure: the rows of `design-index.csv` and the backlog's stories come in,
// one entry per story that has rows, or that is marked as needing no design, comes out. Any other story has no entry.

export type DesignState = 'designed' | 'outdated' | 'gaps' | 'notNeeded';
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

const LABELS: Record<DesignState, string> = { designed: 'Designed', outdated: 'Out of date', gaps: 'Gaps', notNeeded: 'Not needed' };

// Sort ranks as strings, because sortStories compares text: out of date first, then gaps, then designed, then not needed. No entry is blank.
const RANKS: Record<DesignState, string> = { outdated: '1', gaps: '2', designed: '3', notNeeded: '4' };

export function designLabel(state: DesignState): string {
  return LABELS[state];
}

export function designSortValue(entry: DesignEntry | undefined): string {
  return entry ? RANKS[entry.state] : '';
}

// Out of date wins over gaps: a story that changed after its design needs the design redone before its gaps matter. A story marked
// as needing no design is Not needed whatever its rows say, and has an entry even with no rows. Rows for an ID the backlog lacks
// get no entry, and an empty designs list keeps compareIndex from reporting stories as new.
export function designStates(rows: readonly DesignIndexRow[], stories: readonly Story[]): Map<string, DesignEntry> {
  const index = buildDesignIndex(rows);
  const comparison = compareIndex(index, stories, []);
  const coverage = checkCoverage(index);
  const entries = new Map<string, DesignEntry>();
  for (const { storyId } of index.stories) {
    const story = stories.find((s) => s.code === storyId);
    if (!story || story.noDesign) continue;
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
  for (const story of stories) {
    if (!story.noDesign || !story.code) continue;
    entries.set(story.code, { state: 'notNeeded', title: story.title.trim(), retitled: false, oldTitle: null, removed: [], added: [], gaps: [] });
  }
  return entries;
}

export interface DesignTooltip {
  summary: string; // what the state means
  sections: { heading: string; items: string[] }[]; // a heading, then the criteria it covers (none for a heading alone)
  next: string; // the next step
}

// The cell's tooltip as structured content, so the popover can show a hierarchy.
export function designTooltip(entry: DesignEntry): DesignTooltip {
  if (entry.state === 'designed') {
    return { summary: 'The design is complete: every criterion has artboards and the index matches the story.', sections: [], next: 'Next: plan the story with jois-story-plan.' };
  }
  if (entry.state === 'notNeeded') {
    return {
      summary: 'This story is marked as needing no design.',
      sections: [{ heading: 'The design skills skip it, and any design rows it already has are ignored.', items: [] }],
      next: 'Next: plan the story with jois-story-plan.',
    };
  }
  const next = 'Next: update the design with jois-story-design.';
  if (entry.state === 'outdated') {
    const sections: DesignTooltip['sections'] = [];
    if (entry.oldTitle !== null) sections.push({ heading: `The title changed. It was "${entry.oldTitle}".`, items: [] });
    if (entry.removed.length > 0) sections.push({ heading: 'Criteria removed since the design:', items: entry.removed });
    if (entry.added.length > 0) sections.push({ heading: 'Criteria added since the design:', items: entry.added });
    return { summary: 'The story changed after it was designed.', sections, next };
  }
  const missing = entry.gaps.filter((g) => g.reason === 'no-artboard').map((g) => g.criterion);
  const noError = entry.gaps.filter((g) => g.reason === 'no-error-artboard').map((g) => g.criterion);
  const sections: DesignTooltip['sections'] = [];
  if (missing.length > 0) sections.push({ heading: 'Criteria without an artboard:', items: missing });
  if (noError.length > 0) sections.push({ heading: 'Failure criteria without an error-state artboard:', items: noError });
  return { summary: 'The design has gaps.', sections, next };
}
