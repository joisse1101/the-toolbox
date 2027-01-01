import type { Story } from '#shared/types.ts';
import type { DesignIndexRow } from '#shared/design/design-index-csv.ts';
import { sameTitle } from '#shared/backlog/story-ref.ts';
import { buildDesignIndex, checkCoverage, compareIndex } from '#shared/skill-support/design-index.ts';

// The status of a story for the Stories tab. Pure: the backlog's stories, the rows of `design-index.csv` and the stories of
// the finished slices come in, one entry per story whose status is known comes out, keyed by the in-memory `story.id` (a story
// with no Epic has no ID code and still has a status).

export type StoryStatus = 'notStarted' | 'inProgress' | 'complete' | 'noDesign' | 'planned' | 'built';
export type GapReason = 'no-artboard' | 'no-error-artboard';

// The order of the filter list and of an ascending sort. It is not the order of precedence (see storyStatuses).
export const STORY_STATUSES: readonly StoryStatus[] = ['notStarted', 'inProgress', 'complete', 'noDesign', 'planned', 'built'];

// The statuses that only `design-index.csv` decides: they are unknown while it cannot be read.
export const DESIGN_INDEX_STATUSES: readonly StoryStatus[] = ['notStarted', 'inProgress', 'complete'];

export interface DesignGap {
  criterion: string;
  reason: GapReason;
}

export interface StatusEntry {
  status: StoryStatus;
  changed: boolean; // Design in progress because the story changed after its design, not because of gaps
  oldTitle: string | null; // the Title the rows hold, when it differs
  removed: string[]; // criteria the rows hold and the story no longer does
  added: string[]; // criteria the story holds and the rows do not
  gaps: DesignGap[];
}

export interface BuiltStory {
  id: string;
  title: string;
}

const LABELS: Record<StoryStatus, string> = {
  notStarted: 'Not started', inProgress: 'Design in progress', complete: 'Design complete', noDesign: 'No design needed', planned: 'Planned', built: 'Built',
};

const ICONS: Record<StoryStatus, string> = { notStarted: '○', inProgress: '◐', complete: '✓', noDesign: '⊘', planned: '◆', built: '●' };

export function statusLabel(status: StoryStatus): string {
  return LABELS[status];
}

export function statusIcon(status: StoryStatus): string {
  return ICONS[status];
}

// The CSS class that gives a status its colour: kebab-case, because the status names are camelCase.
export function statusClass(status: StoryStatus): string {
  return `status-${status.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

// The rank as a string, because sortStories compares text. A story with no entry is blank.
export function statusSortValue(entry: StatusEntry | undefined): string {
  return entry ? String(STORY_STATUSES.indexOf(entry.status) + 1) : '';
}

const entryOf = (status: StoryStatus, detail: Partial<StatusEntry> = {}): StatusEntry => ({
  status, changed: false, oldTitle: null, removed: [], added: [], gaps: [], ...detail,
});

// Each story gets the first status that applies: Built, Planned, No design needed, Design in progress, Design complete, Not
// started. Only a frozen story is Built or Planned, and Built needs a finished slice to list its ID and Title. While the design
// index cannot be read, a story that would need it has no entry. A changed story keeps its gaps, but its tooltip shows the
// changes. An empty designs list keeps compareIndex from reporting stories as new.
export function storyStatuses({ stories, rows, designReadable, built }: {
  stories: readonly Story[]; rows: readonly DesignIndexRow[]; designReadable: boolean; built: readonly BuiltStory[];
}): Map<number, StatusEntry> {
  const index = buildDesignIndex(designReadable ? rows : []);
  const comparison = compareIndex(index, stories, []);
  const coverage = checkCoverage(index);
  const indexed = new Set(index.stories.map((s) => s.storyId));

  const designEntry = (code: string): StatusEntry => {
    if (!code || !indexed.has(code)) return entryOf('notStarted');
    const gapsOf = (problems: typeof coverage.noArtboard, reason: GapReason): DesignGap[] =>
      problems.filter((p) => p.storyId === code).map((p) => ({ criterion: p.criterion, reason }));
    const gaps = [...gapsOf(coverage.noArtboard, 'no-artboard'), ...gapsOf(coverage.noErrorArtboard, 'no-error-artboard')];
    const changed = comparison.changed.find((c) => c.storyId === code);
    if (changed) return entryOf('inProgress', { changed: true, oldTitle: changed.oldTitle, removed: changed.removed, added: changed.added, gaps });
    return entryOf(gaps.length > 0 ? 'inProgress' : 'complete', { gaps });
  };

  const entries = new Map<number, StatusEntry>();
  for (const story of stories) {
    if (story.frozen) {
      const done = built.some((b) => b.id === story.code && sameTitle(b.title, story.title));
      entries.set(story.id, entryOf(done ? 'built' : 'planned'));
    } else if (story.noDesign) {
      entries.set(story.id, entryOf('noDesign'));
    } else if (designReadable) {
      entries.set(story.id, designEntry(story.code));
    }
  }
  return entries;
}

export interface StatusTooltip {
  summary: string; // what the status means
  sections: { heading: string; items: string[] }[]; // a heading, then the criteria it covers (none for a heading alone)
  next: string; // the next step
}

const TEXTS: Record<StoryStatus, { summary: string; next: string }> = {
  notStarted: { summary: 'The story has no design and is not frozen.', next: 'Next: design it with jois-story-design, or plan it with jois-story-plan.' },
  inProgress: { summary: 'The design has gaps.', next: 'Next: update the design with jois-story-design.' },
  complete: { summary: 'The design matches the story and no artboard is missing.', next: 'Next: plan it with jois-story-plan.' },
  noDesign: { summary: 'This story is marked as needing no design.', next: 'Next: plan it with jois-story-plan.' },
  planned: { summary: 'The story is frozen: it is planned.', next: 'Next: build its slice with /jois-code:apply.' },
  built: { summary: 'The story is frozen and its slice is archived.', next: 'Next: nothing left to do.' },
};

// The cell's tooltip as structured content, so the popover can show a hierarchy.
export function statusTooltip(entry: StatusEntry): StatusTooltip {
  const { summary, next } = TEXTS[entry.status];
  const sections: StatusTooltip['sections'] = [];
  if (entry.status !== 'inProgress') return { summary, sections, next };
  if (entry.changed) {
    if (entry.oldTitle !== null) sections.push({ heading: `The title changed. It was "${entry.oldTitle}".`, items: [] });
    if (entry.removed.length > 0) sections.push({ heading: 'Criteria removed since the design:', items: entry.removed });
    if (entry.added.length > 0) sections.push({ heading: 'Criteria added since the design:', items: entry.added });
    return { summary: 'The story changed after it was designed.', sections, next };
  }
  const missing = entry.gaps.filter((g) => g.reason === 'no-artboard').map((g) => g.criterion);
  const noError = entry.gaps.filter((g) => g.reason === 'no-error-artboard').map((g) => g.criterion);
  if (missing.length > 0) sections.push({ heading: 'Criteria without an artboard:', items: missing });
  if (noError.length > 0) sections.push({ heading: 'Failure criteria without an error-state artboard:', items: noError });
  return { summary, sections, next };
}
