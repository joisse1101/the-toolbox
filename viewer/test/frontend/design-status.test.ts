import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBacklog } from '#shared/backlog/model.ts';
import { parseDesignIndexCsv } from '#shared/design/design-index-csv.ts';
import { designLabel, designSortValue, designStates, designTooltip } from '#frontend/src/tools/backlog/features/stories/design-status.ts';

// "Design state in the Stories tab" and "Design state tooltip" of the user-story-editor spec.
const AC_STREAK = 'Given a habit checked off on each of the last 3 days, when I open the habit list, then it shows a streak of 3.';
const AC_DUPLICATE = 'Given a habit named Run, when I add a habit named Run, then it says the name is taken.';
const AC_BEST = 'Given a habit whose longest run was 5 days, when I open the habit list, then it shows a best streak of 5.';
const CANVAS = 'https://claude.ai/artifact/mockhabits1';

const BACKLOG = [
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes,Frozen,Clarifications',
  `H1-H-0001,Habits,Streaks,See my streak,,3,,"AC1: ${AC_STREAK}\nAC2: ${AC_DUPLICATE}",,,`,
  `H1-H-0002,Habits,Streaks,See my best streak,,2,,"AC1: ${AC_BEST}",,,`,
].join('\n');

const stories = (csv = BACKLOG) => loadBacklog(csv, { initials: 'H1' }).stories;

type IndexLine = [id: string, title: string, criterion: string, kind: string, artboards: string];
const quote = (cell: string): string => `"${cell.replaceAll('"', '""')}"`;
const rowsOf = (lines: IndexLine[]) =>
  parseDesignIndexCsv(
    ['Story ID,Story,Criterion,Kind,Artboards,Viewports,Canvas', ...lines.map(([id, title, criterion, kind, boards]) => `${id},${title},${quote(criterion)},${kind},${boards},desktop,${CANVAS}`)].join('\n'),
  );

const DESIGNED: IndexLine[] = [
  ['H1-H-0001', 'See my streak', AC_STREAK, 'main', 'streaks-card-default-desktop'],
  ['H1-H-0001', 'See my streak', AC_DUPLICATE, 'failure', 'streaks-card-error-desktop'],
  ['H1-H-0002', 'See my best streak', AC_BEST, 'main', 'streaks-best-default-desktop'],
];
const withLine = (at: number, change: Partial<Record<'title' | 'criterion' | 'kind' | 'artboards', string>>): IndexLine[] =>
  DESIGNED.map((line, i): IndexLine => {
    if (i !== at) return line;
    return [line[0], change.title ?? line[1], change.criterion ?? line[2], change.kind ?? line[3], change.artboards ?? line[4]];
  });

test('a story whose index matches and whose criteria all have artboards is designed', () => {
  const entries = designStates(rowsOf(DESIGNED), stories());
  assert.equal(entries.size, 2);
  assert.equal(entries.get('H1-H-0001')?.state, 'designed');
  assert.equal(entries.get('H1-H-0002')?.state, 'designed');
});

test('a reworded criterion makes the story out of date and lists what was removed and added', () => {
  const reworded = BACKLOG.replace('then it shows a streak of 3.', 'then it shows a streak of 3 days.');
  const entry = designStates(rowsOf(DESIGNED), stories(reworded)).get('H1-H-0001');
  assert.equal(entry?.state, 'outdated');
  assert.equal(entry?.retitled, false);
  assert.deepEqual(entry?.removed, [AC_STREAK]);
  assert.deepEqual(entry?.added, [AC_STREAK.replace('streak of 3.', 'streak of 3 days.')]);
});

test('a retitled story is out of date and keeps the old title', () => {
  const entry = designStates(rowsOf(DESIGNED), stories(BACKLOG.replace('See my best streak', 'See my longest streak'))).get('H1-H-0002');
  assert.equal(entry?.state, 'outdated');
  assert.equal(entry?.retitled, true);
  assert.equal(entry?.oldTitle, 'See my best streak');
  assert.equal(entry?.title, 'See my longest streak');
});

test('a criterion with empty Artboards is a gap', () => {
  const entry = designStates(rowsOf(withLine(2, { artboards: '' })), stories()).get('H1-H-0002');
  assert.equal(entry?.state, 'gaps');
  assert.deepEqual(entry?.gaps, [{ criterion: AC_BEST, reason: 'no-artboard' }]);
});

test('a failure criterion without an error artboard is a gap', () => {
  const entry = designStates(rowsOf(withLine(1, { artboards: 'streaks-card-default-desktop' })), stories()).get('H1-H-0001');
  assert.equal(entry?.state, 'gaps');
  assert.deepEqual(entry?.gaps, [{ criterion: AC_DUPLICATE, reason: 'no-error-artboard' }]);
});

test('a story that is out of date and has gaps is out of date', () => {
  const reworded = BACKLOG.replace('then it shows a best streak of 5.', 'then it shows a best streak of 5 days.');
  const entry = designStates(rowsOf(withLine(2, { artboards: '' })), stories(reworded)).get('H1-H-0002');
  assert.equal(entry?.state, 'outdated');
  assert.equal(entry?.gaps.length, 1);
});

test('a story with no rows has no entry, and rows for an unknown ID get none', () => {
  const onlyFirst = designStates(rowsOf(DESIGNED.slice(0, 2)), stories());
  assert.equal(onlyFirst.has('H1-H-0002'), false);
  const orphan = designStates(rowsOf([...DESIGNED, ['H1-H-0009', 'Gone', 'Given a, when b, then c.', 'main', 'gone-default-desktop']]), stories());
  assert.equal(orphan.has('H1-H-0009'), false);
});

test('labels and sort values follow out of date, gaps, designed, not needed, then none', () => {
  assert.deepEqual((['outdated', 'gaps', 'designed', 'notNeeded'] as const).map(designLabel), ['Out of date', 'Gaps', 'Designed', 'Not needed']);
  assert.equal(designSortValue(designStates([], markNoDesign()).get('H1-H-0001')), '4');
  const entries = designStates(rowsOf(DESIGNED), stories());
  assert.equal(designSortValue(entries.get('H1-H-0001')), '3');
  assert.equal(designSortValue(undefined), '');
});

const markNoDesign = (csv = BACKLOG, id = 'H1-H-0001') => stories(csv).map((s) => (s.code === id ? { ...s, noDesign: true } : s));

test('a marked story is Not needed over Designed rows', () => {
  const entry = designStates(rowsOf(DESIGNED), markNoDesign()).get('H1-H-0001');
  assert.equal(entry?.state, 'notNeeded');
  assert.equal(designStates(rowsOf(DESIGNED), markNoDesign()).get('H1-H-0002')?.state, 'designed');
});

test('a marked story is Not needed over Out of date rows', () => {
  const reworded = BACKLOG.replace('then it shows a streak of 3.', 'then it shows a streak of 3 days.');
  const entry = designStates(rowsOf(DESIGNED), markNoDesign(reworded)).get('H1-H-0001');
  assert.deepEqual(entry, { state: 'notNeeded', title: 'See my streak', retitled: false, oldTitle: null, removed: [], added: [], gaps: [] });
});

test('a marked story with no rows has an entry', () => {
  const entries = designStates(rowsOf(DESIGNED.slice(0, 2)), markNoDesign(BACKLOG, 'H1-H-0002'));
  assert.equal(entries.get('H1-H-0002')?.state, 'notNeeded');
});

test('a marked story has an entry when the row list is empty', () => {
  const entries = designStates([], markNoDesign());
  assert.equal(entries.size, 1);
  assert.equal(entries.get('H1-H-0001')?.state, 'notNeeded');
});

test('a marked story with no ID has no entry, so its Design cell stays blank', () => {
  const [first] = markNoDesign();
  const entries = designStates([], [{ ...first!, code: '' }]);
  assert.equal(entries.size, 0);
  assert.equal(designSortValue(entries.get('')), '');
});

test('the Not needed tooltip says the story needs no design and names jois-story-plan', () => {
  const entry = designStates([], markNoDesign()).get('H1-H-0001');
  assert.ok(entry);
  const tip = designTooltip(entry);
  assert.match(tip.summary, /needing no design/);
  assert.equal(tip.sections.length, 1);
  assert.match(tip.sections[0].heading, /design skills skip it/);
  assert.equal(tip.next, 'Next: plan the story with jois-story-plan.');
});

test('the designed tooltip says the design is complete and names jois-story-plan', () => {
  const entry = designStates(rowsOf(DESIGNED), stories()).get('H1-H-0001');
  assert.ok(entry);
  const tip = designTooltip(entry);
  assert.match(tip.summary, /design is complete/);
  assert.match(tip.summary, /every criterion has artboards/);
  assert.deepEqual(tip.sections, []);
  assert.match(tip.next, /jois-story-plan/);
});

test('the out of date tooltip lists the old title, the removed and added criteria and names jois-story-design', () => {
  const changed = BACKLOG.replace('See my streak', 'See my daily streak').replace('then it shows a streak of 3.', 'then it shows a streak of 3 days.');
  const entry = designStates(rowsOf(DESIGNED), stories(changed)).get('H1-H-0001');
  assert.ok(entry);
  const tip = designTooltip(entry);
  assert.match(tip.summary, /changed after it was designed/);
  assert.equal(tip.sections.length, 3);
  assert.match(tip.sections[0].heading, /It was "See my streak"/);
  assert.match(tip.sections[1].heading, /removed since the design:$/);
  assert.deepEqual(tip.sections[1].items, [AC_STREAK]);
  assert.match(tip.sections[2].heading, /added since the design:$/);
  assert.deepEqual(tip.sections[2].items, [AC_STREAK.replace('streak of 3.', 'streak of 3 days.')]);
  assert.match(tip.next, /jois-story-design/);
});

test('the gaps tooltip lists each criterion without an artboard and each failure criterion without an error artboard', () => {
  const lines = withLine(1, { artboards: 'streaks-card-default-desktop' });
  lines[0] = [lines[0][0], lines[0][1], lines[0][2], lines[0][3], ''];
  const entry = designStates(rowsOf(lines), stories()).get('H1-H-0001');
  assert.ok(entry);
  const tip = designTooltip(entry);
  assert.equal(tip.sections.length, 2);
  assert.match(tip.sections[0].heading, /without an artboard:$/);
  assert.deepEqual(tip.sections[0].items, [AC_STREAK]);
  assert.match(tip.sections[1].heading, /without an error-state artboard:$/);
  assert.deepEqual(tip.sections[1].items, [AC_DUPLICATE]);
  assert.match(tip.next, /jois-story-design/);
});
