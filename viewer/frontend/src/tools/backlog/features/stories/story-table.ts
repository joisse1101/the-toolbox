import type { Story } from '#shared/types.ts';
import { DESIGN_INDEX_STATUSES, STORY_STATUSES, statusLabel } from './story-status.ts';
import type { StoryStatus } from './story-status.ts';

// Filter and sort for the Stories tab table. Pure: the table's rows come in, the rows to show come out.

export const NONE = '(none)'; // filter value that matches a story with an empty field

export type FilterKey = 'epic' | 'feature';
export type SortDir = 'asc' | 'desc';
export type Filter = Record<FilterKey, string> & { status: readonly StoryStatus[] };

export const SORT_KEYS: readonly string[] = ['code', 'epic', 'feature', 'title', 'points', 'dependsOn', 'status'];

// The sort value of a key the story does not hold, such as the status: the caller knows it, the story does not.
export type SortValueOf = (story: Story, key: string) => string;

// The status of a story, or undefined when it cannot be known.
export type StatusOf = (story: Story) => StoryStatus | undefined;

const MOST_NAMED_STATUSES = 2; // with more ticked, the filter button gives their count

const sortValue = (story: Story, key: string, valueOf?: SortValueOf) => {
  if (key === 'status') return (valueOf?.(story, key) ?? '').trim();
  return (key === 'dependsOn' ? story.dependsOn.join(', ') : String(story[key as keyof Story] ?? '')).trim();
};

// A blank filter value ('', or no ticked status) keeps every story. Each of epic and feature, when set, must equal the story's
// value (ignoring surrounding spaces); NONE matches an empty one. With statuses ticked, the story's status must be one of them,
// so a story whose status is unknown is left out.
export function filterStories(stories: readonly Story[], { epic = '', feature = '', status = [] }: Partial<Filter> = {}, statusOf?: StatusOf): Story[] {
  const matches = (value: string, wanted: string) => !wanted || (wanted === NONE ? value.trim() === '' : value.trim() === wanted);
  const matchesStatus = (story: Story) => {
    if (status.length === 0) return true;
    const held = statusOf?.(story);
    return held !== undefined && status.includes(held);
  };
  return stories.filter((s) => matches(s.epic, epic) && matches(s.feature, feature) && matchesStatus(s));
}

// The ticked statuses the filter applies. While the design index cannot be read, the ticks of the statuses it decides are
// left out here and stay stored, so they apply again once it can be read.
export function effectiveStatuses(ticked: readonly StoryStatus[], designReadable: boolean): readonly StoryStatus[] {
  return designReadable ? ticked : ticked.filter((s) => !DESIGN_INDEX_STATUSES.includes(s));
}

// The text of the Status filter's button, with the names in the order of the filter list.
export function statusFilterText(ticked: readonly StoryStatus[]): string {
  if (ticked.length === 0) return 'All';
  if (ticked.length > MOST_NAMED_STATUSES) return `${ticked.length} statuses`;
  return STORY_STATUSES.filter((s) => ticked.includes(s)).map(statusLabel).join(', ');
}

// The ticked stories a bulk action may touch: those among the rows on screen. A ticked story the search or filters hide is
// left alone and only counted. Returns { ids: Set of ticked visible ids, hiddenCount }.
export function visibleChecked(rows: readonly Story[], checked: ReadonlySet<number>): { ids: Set<number>; hiddenCount: number } {
  const ids = new Set(rows.filter((s) => checked.has(s.id)).map((s) => s.id));
  return { ids, hiddenCount: checked.size - ids.size };
}

// The ids of the rows a tick may reach: frozen stories are read-only and cannot be ticked, alone, in a range or by select-all.
export function tickableIds(rows: readonly Story[]): number[] {
  return rows.filter((s) => !s.frozen).map((s) => s.id);
}

// The ids a click on row `id` ticks or unticks. With shift and an anchor still among the rows, the range between the anchor
// and the row, in the order shown; otherwise just the row. Frozen rows are left out of the range.
export function tickRange(rows: readonly Story[], id: number, anchor: number | null, shift: boolean): number[] {
  const ids = rows.map((s) => s.id);
  if (!shift || anchor === null || !ids.includes(anchor)) return tickableIds(rows.filter((s) => s.id === id));
  const [from, to] = [ids.indexOf(anchor), ids.indexOf(id)].sort((a, b) => a - b);
  return tickableIds(rows.slice(from, to + 1));
}

// Alphabetical by one column, ignoring case, with digit runs in numeric order (IAM-0002 before IAM-0010, 3 before 13).
// Empty values go last either way. The sort is stable, so ties keep their incoming order. dir is 'asc' or 'desc'.
export function sortStories(stories: Story[], key: string, dir: SortDir = 'asc', valueOf?: SortValueOf): Story[] {
  if (!SORT_KEYS.includes(key)) return stories;
  const sign = dir === 'desc' ? -1 : 1;
  return [...stories].sort((a, b) => {
    const [x, y] = [sortValue(a, key, valueOf), sortValue(b, key, valueOf)];
    if (!x || !y) return x === y ? 0 : x ? -1 : 1;
    return sign * x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' });
  });
}

// The values a filter dropdown offers, sorted, with NONE last when some story has no value.
export function filterOptions(stories: readonly Story[], key: FilterKey): string[] {
  const values = stories.map((s) => s[key].trim());
  const named = [...new Set(values.filter(Boolean))];
  named.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  return values.includes('') ? [...named, NONE] : named;
}
