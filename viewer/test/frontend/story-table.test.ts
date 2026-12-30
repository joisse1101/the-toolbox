import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBacklog } from '#shared/backlog/model.ts';
import {
  NONE, effectiveStatuses, filterOptions, filterStories, sortStories, statusFilterText, tickRange, tickableIds, visibleChecked,
} from '#frontend/src/tools/backlog/features/stories/story-table.ts';
import { statusSortValue } from '#frontend/src/tools/backlog/features/stories/story-status.ts';
import type { StoryStatus } from '#frontend/src/tools/backlog/features/stories/story-status.ts';

const CSV = [
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On',
  ',Billing,Invoices,beta,,13,',
  ',Billing,Payments,Alpha,,3,',
  ',Admin,Users,Gamma,,,',
  ',Admin,,delta,,5,',
].join('\n');

const { stories } = loadBacklog(CSV, { initials: 'B1' });
const titles = (list: Array<{ title: string }>) => list.map((s) => s.title);

test('a blank filter keeps every story', () => {
  assert.equal(filterStories(stories, {}).length, 4);
  assert.equal(filterStories(stories, { epic: '', feature: '' }).length, 4);
});

test('filters combine and NONE matches an empty field', () => {
  assert.deepEqual(titles(filterStories(stories, { epic: 'Billing' })), ['beta', 'Alpha']);
  assert.deepEqual(titles(filterStories(stories, { epic: 'Admin', feature: 'Users' })), ['Gamma']);
  assert.deepEqual(titles(filterStories(stories, { feature: NONE })), ['delta']);
});

test('sort is alphabetical ignoring case, either direction, empty values last', () => {
  assert.deepEqual(titles(sortStories(stories, 'title')), ['Alpha', 'beta', 'delta', 'Gamma']);
  assert.deepEqual(titles(sortStories(stories, 'title', 'desc')), ['Gamma', 'delta', 'beta', 'Alpha']);
  assert.deepEqual(titles(sortStories(stories, 'feature')), ['beta', 'Alpha', 'Gamma', 'delta']);
  assert.deepEqual(titles(sortStories(stories, 'feature', 'desc')), ['Gamma', 'Alpha', 'beta', 'delta']);
});

test('digit runs sort in numeric order and the input is not changed', () => {
  const before = titles(stories);
  assert.deepEqual(titles(sortStories(stories, 'points')), ['Alpha', 'delta', 'beta', 'Gamma']);
  assert.deepEqual(titles(stories), before);
});

// "Filter by status", "Sort by status" and "Unknown status already ticked" of the story-status spec.
const STATUS: Record<string, StoryStatus> = { beta: 'planned', Alpha: 'complete', Gamma: 'noDesign', delta: 'planned' };
const statusOf = (story: { title: string }): StoryStatus | undefined => STATUS[story.title];

test('ticking Design complete and No design needed keeps only stories with one of the two', () => {
  assert.deepEqual(titles(filterStories(stories, { status: ['complete', 'noDesign'] }, statusOf)), ['Alpha', 'Gamma']);
});

test('the status filter combines with Epic', () => {
  assert.deepEqual(titles(filterStories(stories, { epic: 'Admin', status: ['planned'] }, statusOf)), ['delta']);
});

test('no ticked status keeps every story, and a story with no status is left out once one is ticked', () => {
  const known = (story: { title: string }) => (story.title === 'beta' ? undefined : statusOf(story));
  assert.equal(filterStories(stories, { status: [] }, known).length, 4);
  assert.deepEqual(titles(filterStories(stories, { status: ['planned'] }, known)), ['delta']);
});

test('a ticked status that no story has matches nothing', () => {
  assert.deepEqual(filterStories(stories, { status: ['built'] }, statusOf), []);
});

test('the button reads All, then one or two names in list order, then the number of statuses', () => {
  assert.equal(statusFilterText([]), 'All');
  assert.equal(statusFilterText(['built']), 'Built');
  assert.equal(statusFilterText(['noDesign', 'complete']), 'Design complete, No design needed');
  assert.equal(statusFilterText(['built', 'planned', 'notStarted']), '3 statuses');
});

test('a tick of a design index status is ignored while the index cannot be read, and applies again after', () => {
  const ticked: StoryStatus[] = ['complete'];
  assert.equal(filterStories(stories, { status: effectiveStatuses(ticked, false) }, statusOf).length, 4);
  assert.deepEqual(titles(filterStories(stories, { status: effectiveStatuses(ticked, true) }, statusOf)), ['Alpha']);
  assert.deepEqual(ticked, ['complete']);
});

test('the other ticks still apply while the design index cannot be read', () => {
  assert.deepEqual(effectiveStatuses(['notStarted', 'inProgress', 'complete', 'noDesign', 'planned', 'built'], false), ['noDesign', 'planned', 'built']);
});

// The table sorts by the rank of each story's status; a blank cell has a blank rank.
const RANKS: Record<string, string> = Object.fromEntries(
  (['notStarted', 'inProgress', 'complete', 'noDesign', 'planned', 'built'] as const).map((status) => [status, statusSortValue({ status, changed: false, oldTitle: null, removed: [], added: [], gaps: [] })]),
);
const EVERY_STATUS = loadBacklog(['ID,Epic,Title', ',E,built', ',E,planned', ',E,noDesign', ',E,complete', ',E,inProgress', ',E,notStarted'].join('\n'), { initials: 'B1' }).stories;
const rankOf = (story: { title: string }): string => RANKS[story.title]!;

test('sorting by status ascending follows the order of the filter list', () => {
  assert.deepEqual(titles(sortStories(EVERY_STATUS, 'status', 'asc', rankOf)), ['notStarted', 'inProgress', 'complete', 'noDesign', 'planned', 'built']);
});

test('sorting by status descending keeps blank cells last', () => {
  const unreadable = (story: { title: string }): string => (['built', 'planned', 'noDesign'].includes(story.title) ? rankOf(story) : '');
  assert.deepEqual(titles(sortStories(EVERY_STATUS, 'status', 'desc', unreadable)), ['built', 'planned', 'noDesign', 'complete', 'inProgress', 'notStarted']);
});

test('stories with the same status keep backlog order in both directions', () => {
  const same = (story: { title: string }): string => (story.title === 'Gamma' ? '' : '2');
  assert.deepEqual(titles(sortStories(stories, 'status', 'asc', same)), ['beta', 'Alpha', 'delta', 'Gamma']);
  assert.deepEqual(titles(sortStories(stories, 'status', 'desc', same)), ['beta', 'Alpha', 'delta', 'Gamma']);
});

test('filter options are sorted, NONE last', () => {
  assert.deepEqual(filterOptions(stories, 'epic'), ['Admin', 'Billing']);
  assert.deepEqual(filterOptions(stories, 'feature'), ['Invoices', 'Payments', 'Users', NONE]);
});

test('visibleChecked keeps only ticked stories among the rows on screen and counts the hidden ones', () => {
  const [beta, alpha, gamma, delta] = stories;
  const checked = new Set([beta.id, gamma.id, delta.id]);
  const rows = filterStories(stories, { epic: 'Billing' }); // beta and alpha
  const { ids, hiddenCount } = visibleChecked(rows, checked);
  assert.deepEqual([...ids], [beta.id]);
  assert.equal(hiddenCount, 2);
  assert.ok(!ids.has(alpha.id));
});

test('visibleChecked returns no ids when a search hides every ticked story', () => {
  const checked = new Set([stories[0].id, stories[1].id]);
  const { ids, hiddenCount } = visibleChecked(filterStories(stories, { epic: 'Admin' }), checked);
  assert.equal(ids.size, 0);
  assert.equal(hiddenCount, 2);
});

test('visibleChecked hides nothing when every row is shown', () => {
  const checked = new Set([stories[2].id]);
  const { ids, hiddenCount } = visibleChecked(stories, checked);
  assert.deepEqual([...ids], [stories[2].id]);
  assert.equal(hiddenCount, 0);
});

const freeze = (list: typeof stories, ...at: number[]) => list.map((s, i) => (at.includes(i) ? { ...s, frozen: true } : s));

test('tickRange leaves a frozen row out of a shift range', () => {
  const rows = freeze(stories, 1);
  assert.deepEqual(tickRange(rows, rows[2].id, rows[0].id, true), [rows[0].id, rows[2].id]);
});

test('tickRange ticks one row without shift or when the anchor is not shown', () => {
  assert.deepEqual(tickRange(stories, stories[2].id, stories[0].id, false), [stories[2].id]);
  assert.deepEqual(tickRange(stories, stories[2].id, null, true), [stories[2].id]);
});

test('tickRange returns nothing for a click on a frozen row', () => {
  const rows = freeze(stories, 2);
  assert.deepEqual(tickRange(rows, rows[2].id, null, false), []);
});

test('tickableIds leaves frozen rows out of select-all', () => {
  const rows = freeze(stories, 0, 3);
  assert.deepEqual(tickableIds(rows), [rows[1].id, rows[2].id]);
});

test('tickableIds is empty when every shown row is frozen', () => {
  assert.deepEqual(tickableIds(freeze(stories, 0, 1, 2, 3)), []);
});
