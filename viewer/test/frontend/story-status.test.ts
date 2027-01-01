import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBacklog } from '#shared/backlog/model.ts';
import { parseDesignIndexCsv } from '#shared/design/design-index-csv.ts';
import {
  DESIGN_INDEX_STATUSES, hasGapWarning, STORY_STATUSES, statusIcon, statusLabel, statusSortValue, statusTooltip, storyStatuses,
} from '#frontend/src/tools/backlog/features/stories/story-status.ts';
import type { Story } from '#shared/types.ts';

// "Each story has one status", "Design statuses come from the design index", "Planned and Built come from the freeze and the
// archived slices" and "Status tooltip" of the story-status spec.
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
const withFields = (change: Partial<Story>, csv = BACKLOG) => stories(csv).map((s, i) => (i === 0 ? { ...s, ...change } : s));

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
const withLine = (at: number, artboards: string): IndexLine[] =>
  DESIGNED.map((line, i): IndexLine => (i === at ? [line[0], line[1], line[2], line[3], artboards] : line));

interface Given {
  list?: Story[];
  lines?: IndexLine[];
  designReadable?: boolean;
  built?: { id: string; title: string }[];
}

// The entries of the first and second story of the list.
const run = ({ list = stories(), lines = DESIGNED, designReadable = true, built = [] }: Given = {}) => {
  const entries = storyStatuses({ stories: list, rows: rowsOf(lines), designReadable, built });
  return list.map((s) => entries.get(s.id));
};
const tipOf = (given: Given) => {
  const [entry] = run(given);
  assert.ok(entry);
  return statusTooltip(entry);
};

const BUILT = [{ id: 'H1-H-0001', title: 'See my streak' }];

test('the statuses keep the order of the filter list, with a label, an icon and a sort value each', () => {
  assert.deepEqual(STORY_STATUSES.map(statusLabel), ['Not started', 'Design in progress', 'Design complete', 'No design needed', 'Planned', 'Built']);
  assert.deepEqual(STORY_STATUSES.map(statusIcon), ['○', '◐', '✓', '⊘', '◆', '●']);
  assert.deepEqual(DESIGN_INDEX_STATUSES, ['notStarted', 'inProgress', 'complete']);
  const [entry] = run();
  assert.equal(statusSortValue(entry), '3');
  assert.equal(statusSortValue(undefined), '');
});

test('a frozen story that needs no design is Planned', () => {
  assert.equal(run({ list: withFields({ frozen: true, noDesign: true }) })[0]?.status, 'planned');
});

test('a story that is not frozen, not marked and has no rows is Not started', () => {
  assert.equal(run({ lines: DESIGNED.slice(0, 2) })[1]?.status, 'notStarted');
});

test('a story without an ID is Not started, and both such stories have their own entry', () => {
  const list = stories().map((s) => ({ ...s, epic: '', code: '' }));
  assert.deepEqual(run({ list }).map((e) => e?.status), ['notStarted', 'notStarted']);
});

test('a designed story, one that needs no design and a planned one have different icons', () => {
  assert.equal(new Set((['complete', 'noDesign', 'planned'] as const).map(statusIcon)).size, 3);
});

test('a story whose index matches and whose criteria all have artboards is Design complete', () => {
  assert.deepEqual(run().map((e) => e?.status), ['complete', 'complete']);
});

test('a story whose only criterion without an artboard is no-screen is Design complete, and its tooltip holds for it', () => {
  const lines = DESIGNED.map((line, i): IndexLine => (i === 1 ? [line[0], line[1], line[2], 'no-screen', ''] : line));
  assert.equal(run({ lines })[0]?.status, 'complete');
  assert.deepEqual(tipOf({ lines }), {
    summary: 'The design matches the story and no artboard is missing.', sections: [], next: 'Next: plan it with jois-story-plan.',
  });
});

test('the tooltip of a story with a gap and a no-screen row lists the gap only', () => {
  const lines: IndexLine[] = [
    ['H1-H-0001', 'See my streak', AC_STREAK, 'main', ''],
    ['H1-H-0001', 'See my streak', AC_DUPLICATE, 'no-screen', ''],
    DESIGNED[2]!,
  ];
  assert.deepEqual(tipOf({ lines }).sections, [{ heading: 'Criteria without an artboard:', items: [AC_STREAK] }]);
});

test('a reworded criterion makes the story Design in progress and lists what was removed and added', () => {
  const [entry] = run({ list: stories(BACKLOG.replace('then it shows a streak of 3.', 'then it shows a streak of 3 days.')) });
  assert.equal(entry?.status, 'inProgress');
  assert.equal(entry?.oldTitle, null);
  assert.deepEqual(entry?.removed, [AC_STREAK]);
  assert.deepEqual(entry?.added, [AC_STREAK.replace('streak of 3.', 'streak of 3 days.')]);
});

test('a retitled story is Design in progress and keeps the old title', () => {
  const [, entry] = run({ list: stories(BACKLOG.replace('See my best streak', 'See my longest streak')) });
  assert.equal(entry?.status, 'inProgress');
  assert.equal(entry?.oldTitle, 'See my best streak');
});

test('a criterion without an artboard is Design in progress', () => {
  const [, entry] = run({ lines: withLine(2, '') });
  assert.equal(entry?.status, 'inProgress');
  assert.deepEqual(entry?.gaps, [{ criterion: AC_BEST, reason: 'no-artboard' }]);
});

test('a failure criterion without an error artboard is Design in progress', () => {
  const [entry] = run({ lines: withLine(1, 'streaks-card-default-desktop') });
  assert.equal(entry?.status, 'inProgress');
  assert.deepEqual(entry?.gaps, [{ criterion: AC_DUPLICATE, reason: 'no-error-artboard' }]);
});

test('the mark wins over rows that no longer match', () => {
  const list = withFields({ noDesign: true }, BACKLOG.replace('then it shows a streak of 3.', 'then it shows a streak of 3 days.'));
  assert.equal(run({ list })[0]?.status, 'noDesign');
});

test('rows for an ID the backlog lacks give no entry', () => {
  const orphan: IndexLine = ['H1-H-0009', 'Gone', 'Given a, when b, then c.', 'main', 'gone-default-desktop'];
  const entries = storyStatuses({ stories: stories(), rows: rowsOf([...DESIGNED, orphan]), designReadable: true, built: [] });
  assert.equal(entries.size, 2);
});

test('a frozen story that a finished slice lists by ID and title is Built', () => {
  assert.equal(run({ list: withFields({ frozen: true }), built: BUILT })[0]?.status, 'built');
});

test('a frozen story that no finished slice lists is Planned', () => {
  assert.equal(run({ list: withFields({ frozen: true }) })[0]?.status, 'planned');
});

test('a finished slice that lists the ID under another title leaves the story Planned', () => {
  const built = [{ id: 'H1-H-0001', title: 'Log in by email' }];
  assert.equal(run({ list: withFields({ frozen: true }), built })[0]?.status, 'planned');
});

test('the title of a built story matches ignoring case and surrounding spaces', () => {
  const built = [{ id: 'H1-H-0001', title: ' see my STREAK ' }];
  assert.equal(run({ list: withFields({ frozen: true }), built })[0]?.status, 'built');
});

test('a story that is not frozen is never Built', () => {
  assert.equal(run({ built: BUILT })[0]?.status, 'complete');
});

test('with the design index unreadable, only Built, Planned and No design needed have entries', () => {
  const csv = [BACKLOG, 'H1-H-0003,Habits,Streaks,Share a streak,,1,,,,,', 'H1-H-0004,Habits,Streaks,Reset a streak,,1,,,,,'].join('\n');
  const list = stories(csv).map((s, i) => ({ ...s, frozen: i < 2, noDesign: i === 2 }));
  const statuses = run({ list, designReadable: false, built: BUILT }).map((e) => e?.status);
  assert.deepEqual(statuses, ['built', 'planned', 'noDesign', undefined]);
});

test('the Not started tooltip names designing the story or ticking No design needed, and not planning', () => {
  assert.deepEqual(tipOf({ lines: [] }), {
    summary: 'The story has no design and is not frozen.',
    sections: [],
    next: 'Next: design it with jois-story-design, or tick "No design needed" in the Editor tab when it has no screens.',
  });
});

test('the tooltip of a retitled story with a reworded criterion gives the old title, the removed and added text', () => {
  const changed = BACKLOG.replace('See my streak', 'See my daily streak').replace('then it shows a streak of 3.', 'then it shows a streak of 3 days.');
  assert.deepEqual(tipOf({ list: stories(changed) }), {
    summary: 'The story changed after it was designed.',
    sections: [
      { heading: 'The title changed. It was "See my streak".', items: [] },
      { heading: 'Criteria removed since the design:', items: [AC_STREAK] },
      { heading: 'Criteria added since the design:', items: [AC_STREAK.replace('streak of 3.', 'streak of 3 days.')] },
    ],
    next: 'Next: update the design with jois-story-design.',
  });
});

test('the tooltip of an unchanged story with gaps names each criterion', () => {
  const lines = withLine(1, 'streaks-card-default-desktop');
  lines[0] = [lines[0]![0], lines[0]![1], lines[0]![2], lines[0]![3], ''];
  assert.deepEqual(tipOf({ lines }), {
    summary: 'The design has gaps.',
    sections: [
      { heading: 'Criteria without an artboard:', items: [AC_STREAK] },
      { heading: 'Failure criteria without an error-state artboard:', items: [AC_DUPLICATE] },
    ],
    next: 'Next: update the design with jois-story-design.',
  });
});

test('the tooltip of a changed story that also has gaps says what changed and lists no gaps', () => {
  const tip = tipOf({ list: stories(BACKLOG.replace('See my streak', 'See my daily streak')), lines: withLine(0, '') });
  assert.equal(tip.summary, 'The story changed after it was designed.');
  assert.deepEqual(tip.sections, [{ heading: 'The title changed. It was "See my streak".', items: [] }]);
});

test('the Design complete and No design needed tooltips name jois-story-plan', () => {
  assert.deepEqual(tipOf({}), {
    summary: 'The design matches the story and no artboard is missing.', sections: [], next: 'Next: plan it with jois-story-plan.',
  });
  assert.deepEqual(tipOf({ list: withFields({ noDesign: true }) }), {
    summary: 'This story is marked as needing no design.', sections: [], next: 'Next: plan it with jois-story-plan.',
  });
});

test('the Planned tooltip says the story is planned and frozen and names /jois-code:apply', () => {
  assert.deepEqual(tipOf({ list: withFields({ frozen: true }) }), {
    summary: 'The story is frozen: it is planned.', sections: [], next: 'Next: build its slice with /jois-code:apply.',
  });
});

test('the Built tooltip says the slice is archived and there is nothing left to do', () => {
  assert.deepEqual(tipOf({ list: withFields({ frozen: true }), built: BUILT }), {
    summary: 'The story is frozen and its slice is archived.', sections: [], next: 'Next: nothing left to do.',
  });
});

// "A Planned story with design gaps carries a warning" and "The warning's tooltip lists the gaps" of the story-status spec.
const frozen = () => withFields({ frozen: true });

test('a frozen story with a criterion without an artboard is Planned with the warning', () => {
  const [entry] = run({ list: frozen(), lines: withLine(0, '') });
  assert.ok(entry);
  assert.equal(entry.status, 'planned');
  assert.equal(entry.changed, false);
  assert.deepEqual(entry.gaps, [{ criterion: AC_STREAK, reason: 'no-artboard' }]);
  assert.equal(hasGapWarning(entry), true);
});

test('a planned story that changed after its design still shows its gaps', () => {
  const list = withFields({ frozen: true }, BACKLOG.replace('See my streak', 'See my daily streak'));
  const [entry] = run({ list, lines: withLine(0, '') });
  assert.ok(entry);
  assert.equal(entry.changed, false);
  assert.equal(hasGapWarning(entry), true);
});

test('a Built story with a gap has no warning', () => {
  const [entry] = run({ list: frozen(), lines: withLine(0, ''), built: BUILT });
  assert.ok(entry);
  assert.equal(entry.status, 'built');
  assert.equal(hasGapWarning(entry), false);
});

test('a frozen story with no rows is Planned with no warning', () => {
  const [entry] = run({ list: frozen(), lines: [] });
  assert.ok(entry);
  assert.equal(entry.status, 'planned');
  assert.equal(hasGapWarning(entry), false);
});

test('a frozen story that needs no design has no warning, whatever its rows hold', () => {
  const [entry] = run({ list: withFields({ frozen: true, noDesign: true }), lines: withLine(0, '') });
  assert.ok(entry);
  assert.equal(hasGapWarning(entry), false);
});

test('with the design index unreadable, a planned story has no warning', () => {
  const [entry] = run({ list: frozen(), lines: withLine(0, ''), designReadable: false });
  assert.ok(entry);
  assert.equal(entry.status, 'planned');
  assert.equal(hasGapWarning(entry), false);
});

test('a planned story with the warning keeps the status and sort value of Planned', () => {
  const [gapped] = run({ list: frozen(), lines: withLine(0, '') });
  const [clean] = run({ list: frozen() });
  assert.equal(statusSortValue(gapped), statusSortValue(clean));
});

test('the tooltip of a planned story with gaps lists them and names jois-story-design and /jois-code:apply', () => {
  const lines = withLine(1, 'streaks-card-default-desktop');
  lines[0] = [lines[0]![0], lines[0]![1], lines[0]![2], lines[0]![3], ''];
  assert.deepEqual(tipOf({ list: frozen(), lines }), {
    summary: 'The story is frozen: it is planned.',
    sections: [
      { heading: 'Criteria without an artboard:', items: [AC_STREAK] },
      { heading: 'Failure criteria without an error-state artboard:', items: [AC_DUPLICATE] },
    ],
    next: 'Next: fill the gaps with jois-story-design, then build its slice with /jois-code:apply.',
  });
});
