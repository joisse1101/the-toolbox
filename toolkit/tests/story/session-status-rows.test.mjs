import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, formatReport, missionLines, parseName } from '../../skills/jois-session-status/status-rows.mjs';

const slice = (name, state, extra = {}) => ({ backlog: 'habits', slice: name, state, reason: null, branch: `feat/${name}`, tasks: null, order: -1, age: 0, ...extra });
const feature = (name, stories, extra = {}) => ({ backlog: 'habits', epic: 'mock', feature: name, stories, designKnown: true, ...extra });
const stories = (frozen, open, designed = true) => [
  ...Array.from({ length: frozen }, () => ({ frozen: true, designed: true })),
  ...Array.from({ length: open }, () => ({ frozen: false, designed })),
];
const change = (name, state = 'folder', extra = {}) => ({ name, state, tasks: { done: 0, total: 3 }, depends: [], ...extra });
const report = (facts) => buildReport({ defaultBranch: 'main', canPickSlice: true, slices: [], features: [], changes: [], ...facts });
const rows = (result, title) => Object.fromEntries((result.tables.find((t) => t.title === title)?.rows ?? []).map((r) => [r.name.replace('habits/', ''), r]));
const names = (...texts) => texts.map(parseName);

test('Slice is being built: its row says running, with the ticked tasks', () => {
  const result = report({ slices: [slice('search', 'being built', { tasks: { done: 9, total: 14 } })] });

  assert.deepEqual(rows(result, 'Slices').search, { name: 'habits/search', state: 'running', detail: '9 of 14 tasks' });
});

test('Next slice: the first that can start in the run order is next', () => {
  const result = report({ slices: [slice('export', 'can start', { order: 1 }), slice('search', 'can start', { order: 0 })] });

  assert.equal(rows(result, 'Slices').search.state, 'next');
  assert.equal(rows(result, 'Slices').export.state, 'can start');
});

test('Next slice waits for the running one: the waiting slice is next and names what it waits for', () => {
  const result = report({ slices: [slice('catalogue', 'being built'), slice('search', 'waiting', { reason: 'waiting for habits/catalogue' })] });

  assert.deepEqual(rows(result, 'Slices').search, { name: 'habits/search', state: 'next', detail: 'waiting for habits/catalogue' });
});

test('Built in another worktree: its row says in progress, with the tasks of that worktree', () => {
  const result = report({ slices: [slice('search', 'built elsewhere', { reason: 'checked out in mock', tasks: { done: 2, total: 4 } })] });

  assert.deepEqual(rows(result, 'Slices').search, { name: 'habits/search', state: 'in progress', detail: '2 of 4 tasks' });
});

test('the other slice states have their words and reasons, and no slice is next when the order is unknown', () => {
  const result = report({
    canPickSlice: false,
    slices: [
      slice('a', 'merged'), slice('b', 'ready'), slice('c', 'blocked', { reason: 'mock reason\nmore' }),
      slice('d', 'needs the user', { reason: '1 open TBC decision' }), slice('e', 'not-on-default'), slice('f', 'can start', { order: 0 }),
    ],
  });
  const found = rows(result, 'Slices');

  assert.deepEqual([found.a.state, found.a.detail], ['done', 'merged']);
  assert.deepEqual([found.b.state, found.b.detail], ['done', 'on feat/b, not merged']);
  assert.deepEqual([found.c.state, found.c.detail], ['blocked', 'mock reason']);
  assert.equal(found.d.state, 'needs you');
  assert.equal(found.e.state, 'not on main yet');
  assert.equal(found.f.state, 'can start');
});

test('Some stories are planned: the row says partly planned, 2 of 5 stories', () => {
  const result = report({ features: [feature('lists', stories(2, 3, false))] });

  assert.equal(rows(result, 'Planning').lists.state, 'partly planned');
  assert.match(rows(result, 'Planning').lists.detail, /^2 of 5 stories; 0 of 3 open stories/);
});

test('No Feature is designed: no Feature is next, and the rows say how many stories have a design', () => {
  const result = report({ features: [feature('lists', stories(0, 2, false)), feature('search', stories(0, 1, false))] });

  assert.deepEqual(Object.values(rows(result, 'Planning')).map((r) => r.state), ['not planned', 'not planned']);
  assert.equal(rows(result, 'Planning').lists.detail, '0 of 2 open stories have a finished design or need none');
});

test('the first Feature in backlog order whose open stories are all designed is next, and a planned one says planned', () => {
  const result = report({ features: [feature('done', stories(2, 0)), feature('bare', stories(0, 1, false)), feature('ready', stories(1, 1)), feature('later', stories(0, 1))] });

  assert.deepEqual(Object.values(rows(result, 'Planning')).map((r) => r.state), ['planned', 'not planned', 'next', 'not planned']);
});

test('Finished on its branch: the change says done and names the branch as not merged', () => {
  const result = report({ changes: [change('add-mock', 'done', { branch: 'feat/add-mock' })] });

  assert.deepEqual(rows(result, 'OpenSpec changes')['add-mock'], { name: 'add-mock', state: 'done', detail: 'on feat/add-mock, not merged' });
});

test('Stopped change: the row says blocked, with the stage of the commit', () => {
  const result = report({ changes: [change('add-mock', 'blocked', { branch: 'feat/add-mock', stage: 'run stopped at apply' })] });

  assert.deepEqual(rows(result, 'OpenSpec changes')['add-mock'], { name: 'add-mock', state: 'blocked', detail: 'run stopped at apply on feat/add-mock' });
});

test('Next change: the change that depends on the one in progress is next and names it', () => {
  const result = report({ changes: [change('first', 'progress', { tasks: { done: 1, total: 3 } }), change('second', 'folder', { depends: ['first'] })] });
  const found = rows(result, 'OpenSpec changes');

  assert.deepEqual([found.first.state, found.first.detail], ['in progress', '1 of 3 tasks']);
  assert.deepEqual([found.second.state, found.second.detail], ['next', 'waits for first']);
});

test('the next change is the first that can start, in the order of the names', () => {
  const changes = [change('a'), change('b'), change('c', 'folder', { depends: ['none-such'] })];

  const found = rows(report({ changes, names: names('change:c', 'change:b', 'change:a') }), 'OpenSpec changes');

  assert.deepEqual([found.a.state, found.b.state, found.c.state], ['not started', 'next', 'waiting']);
});

test('Many finished slices: the five newest are listed and one line counts the other 7', () => {
  const slices = Array.from({ length: 12 }, (_, i) => slice(`s${i}`, 'merged', { age: i }));

  const result = report({ slices: [...slices].reverse() });

  assert.deepEqual(Object.keys(rows(result, 'Slices')), ['s0', 's1', 's2', 's3', 's4']);
  assert.deepEqual(result.more, ['7 more slices are done and merged']);
});

test('every unmerged item is listed, and open rows past ten are counted', () => {
  const changes = [
    ...Array.from({ length: 7 }, (_, i) => change(`done-${i}`, 'done')),
    ...Array.from({ length: 13 }, (_, i) => change(`open-${String(i).padStart(2, '0')}`)),
  ];

  const result = report({ changes });
  const states = Object.values(rows(result, 'OpenSpec changes')).map((r) => r.state);

  assert.equal(states.filter((s) => s === 'done').length, 7);
  assert.equal(states.filter((s) => s === 'not started').length, 10);
  assert.equal(states.filter((s) => s === 'next').length, 1);
  assert.deepEqual(result.more, ['2 more open changes']);
});

test('Other work in the project: the table holds the named changes and one line counts the others', () => {
  const changes = ['a', 'b', 'c', 'd', 'e'].map((n) => change(n));

  const result = report({ changes, names: names('change:a', 'change:b') });

  assert.deepEqual(Object.keys(rows(result, 'OpenSpec changes')), ['a', 'b']);
  assert.deepEqual(result.more, ['outside these names: 3 changes']);
});

test('Name that does not exist: it is named as not found and the rest is still shown', () => {
  const result = report({ slices: [slice('search', 'can start')], names: names('slice:habits/search', 'change:mock-none', 'feature:habits/mock') });

  assert.deepEqual(result.notFound, ['change:mock-none', 'feature:habits/mock']);
  assert.ok(rows(result, 'Slices').search);
});

test('a part that could not be read reports none of its names as not found', () => {
  const result = buildReport({ slices: null, features: null, changes: [], names: names('slice:habits/search', 'backlog:habits') });

  assert.deepEqual(result.notFound, []);
});

test('a name has a kind, and the others are refused', () => {
  assert.deepEqual(parseName('feature:habits/Saved lists'), { kind: 'feature', backlog: 'habits', name: 'Saved lists', text: 'feature:habits/Saved lists' });
  assert.equal(parseName('change:add-mock').kind, 'change');
  for (const bad of ['search', 'slice:search', 'slice:a/b/c', 'change:', '--json']) assert.equal(parseName(bad), null, bad);
});

test('the output has one-line cells, then the count, not-found and note lines, after the mission sections', () => {
  const result = report({ changes: [change('a|b', 'blocked', { stage: `x\n${'y'.repeat(200)}` })], names: names('change:a|b', 'change:mock-none') });
  const mission = missionLines('Resume.\n\n## Goal\n\nShip.\n\n## Decided\n\nNo.\n\n## Next\n\nTest.\n');

  const text = formatReport(result, { mission, notes: ['mock note', 'mock note'] });

  assert.deepEqual(mission, ['## Goal', 'Ship.', '## Next', 'Test.']);
  assert.ok(text.startsWith('Mission file'));
  assert.equal(result.tables[0].rows[0].detail.length, 160);
  assert.match(text, /^\| a\/b \| blocked \| x y+\.\.\. \|$/m);
  assert.match(text, /^not found: change:mock-none\nnote: mock note$/m);
});
