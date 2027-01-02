import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBacklog } from '#shared/backlog/model.ts';
import { parseDesignIndexCsv, retargetDesignRows, serializeDesignIndex } from '#shared/design/design-index-csv.ts';
import type { DesignIndexRow } from '#shared/design/design-index-csv.ts';
import { buildDesignIndex, checkCoverage, compareIndex, designStates, IndexError, parseDesigns, parseDesignsText, resolveCanvas } from '#shared/skill-support/design-index.ts';
import type { DesignEntry, DesignIndex, ParsedDesigns } from '#shared/skill-support/design-index.ts';

const AC_STREAK = 'Given a habit checked off on each of the last 3 days, when I open the habit list, then it shows a streak of 3.';
const AC_BEST = 'Given a habit whose longest run was 5 days, when I open the habit list, then it shows a best streak of 5.';
const AC_DUPLICATE = 'Given a habit named Run, when I add a habit named Run, then it says the name is taken.';
const CANVAS = 'https://claude.ai/artifact/mockhabits1';

const LINES = [
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes,Frozen,Clarifications',
  `H1-H-0001,Habits,Streaks,See my streak,,3,,"AC1: ${AC_STREAK}\nAC2: ${AC_DUPLICATE}",,,`,
  `H1-H-0002,Habits,Streaks,See my best streak,,2,,"AC1: ${AC_BEST}",,,`,
  'H1-H-0003,Habits,Reminders,Remind me,,2,,"AC1: Given a reminder, when the time comes, then I am told.",,,',
];
const csvOf = (...lines: string[]): string => lines.join('\n');
const CSV = csvOf(...LINES);

const backlog = (csv = CSV) => loadBacklog(csv, { initials: 'H1' }).stories;

const designs: DesignEntry[] = [{ scope: { type: 'feature', epic: 'Habits', feature: 'Streaks' }, url: CANVAS }];

const row = (over: Partial<DesignIndexRow>): DesignIndexRow => ({
  storyId: 'H1-H-0001',
  story: 'See my streak',
  criterion: AC_STREAK,
  kind: 'main',
  artboards: ['streaks-card-default-desktop', 'streaks-card-default-mobile'],
  viewports: ['desktop', 'mobile'],
  canvas: CANVAS,
  extra: {},
  ...over,
});

const rows = (): DesignIndexRow[] => [
  row({}),
  row({ criterion: AC_DUPLICATE, kind: 'failure', artboards: ['streaks-card-error-desktop', 'streaks-card-error-mobile'] }),
  row({ storyId: 'H1-H-0002', story: 'See my best streak', criterion: AC_BEST, artboards: ['streaks-best-default-desktop'], viewports: ['desktop'] }),
];

const index = (): DesignIndex => buildDesignIndex(rows());

test('the index is built from rows: one story per ID, criteria in row order, viewports per criterion', () => {
  const built = index();
  assert.deepEqual(built.stories.map((s) => s.storyId), ['H1-H-0001', 'H1-H-0002']);
  assert.deepEqual(built.stories[0].criteria.map((c) => c.text), [AC_STREAK, AC_DUPLICATE]);
  assert.deepEqual(built.stories[0].canvases, [CANVAS]);
  assert.deepEqual(built.stories[1].criteria[0].viewports, ['desktop']);
});

test('a clean index has nothing stale and full coverage', () => {
  const result = compareIndex(index(), backlog(), designs);
  assert.deepEqual(result, { changed: [], missing: [], new: [], stale: false });
  assert.equal(checkCoverage(index()).ok, true);
});

test('a reworded criterion reports the story as changed with the criteria that differ', () => {
  const csv = CSV.replace('then it shows a streak of 3.', 'then it shows a streak of 3 days.');
  const result = compareIndex(index(), backlog(csv), designs);
  assert.equal(result.stale, true);
  assert.equal(result.changed.length, 1);
  assert.equal(result.changed[0].storyId, 'H1-H-0001');
  assert.equal(result.changed[0].title, 'See my streak');
  assert.equal(result.changed[0].oldTitle, null);
  assert.deepEqual(result.changed[0].removed, [AC_STREAK]);
  assert.deepEqual(result.changed[0].added, [AC_STREAK.replace('streak of 3.', 'streak of 3 days.')]);
  assert.deepEqual(result.missing, []);
});

test('a story renamed in the backlog keeps its ID, so it is changed with the old title and is not missing', () => {
  const result = compareIndex(index(), backlog(CSV.replace('See my best streak', 'See my longest streak')), designs);
  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.new, []);
  assert.equal(result.changed.length, 1);
  assert.equal(result.changed[0].storyId, 'H1-H-0002');
  assert.equal(result.changed[0].title, 'See my longest streak');
  assert.equal(result.changed[0].oldTitle, 'See my best streak');
  assert.deepEqual(result.changed[0].removed, []);
  assert.equal(result.stale, true);
});

test('a story whose ID is gone from the backlog is missing', () => {
  const result = compareIndex(index(), backlog(csvOf(LINES[0], LINES[1])), designs);
  assert.deepEqual(result.missing, [{ storyId: 'H1-H-0002', title: 'See my best streak' }]);
  assert.deepEqual(result.changed, []);
  assert.equal(result.stale, true);
});

test('a renumbered story whose rows followed reports nothing', () => {
  const followed = retargetDesignRows(rows(), new Map([['H1-H-0001', ''], ['H1-H-0002', 'H1-H-0001']]));
  assert.deepEqual(followed.map((r) => r.storyId), ['H1-H-0001']);
  const result = compareIndex(buildDesignIndex(followed), backlog(csvOf(LINES[0], LINES[2], LINES[3])), designs);
  assert.deepEqual(result, { changed: [], missing: [], new: [], stale: false });
});

test('a story in the designed scope with no rows is new, and one outside the scope is not', () => {
  const extra = 'H1-H-0004,Habits,Streaks,Reset a streak,,1,,"AC1: Given a streak, when I reset it, then it shows 0.",,,';
  const result = compareIndex(index(), backlog(`${CSV}\n${extra}`), designs);
  assert.deepEqual(result.new, [{ storyId: 'H1-H-0004', title: 'Reset a streak' }]);
  assert.ok(!result.new.some((s) => s.title === 'Remind me'), 'the Reminders story is outside the Streaks scope');
});

test('a story with an open clarification is not reported as new, because design leaves it out', () => {
  const unready = 'H1-H-0004,Habits,Streaks,Reset a streak,,1,,"AC1: Given a streak, when I reset it, then it shows 0.",,,"Q1: Does a reset keep the best streak?\nA1:"';
  const result = compareIndex(index(), backlog(`${CSV}\n${unready}`), designs);
  assert.deepEqual(result.new, []);
  assert.equal(result.stale, false);
});

test('a story whose clarification is answered is reported as new', () => {
  const ready = 'H1-H-0004,Habits,Streaks,Reset a streak,,1,,"AC1: Given a streak, when I reset it, then it shows 0.",,,"Q1: Does a reset keep the best streak?\nA1: Yes"';
  assert.deepEqual(compareIndex(index(), backlog(`${CSV}\n${ready}`), designs).new, [{ storyId: 'H1-H-0004', title: 'Reset a streak' }]);
});

test('a migrated row whose canvas has no designs.json entry is checked for changed and missing and never reports new', () => {
  const moved = [row({ storyId: 'H1-H-0003', story: 'Remind me', criterion: 'Given a reminder, when the time comes, then I am told.', canvas: 'https://claude.ai/artifact/mockelsewhere' })];
  const extra = 'H1-H-0004,Habits,Streaks,Reset a streak,,1,,"AC1: Given a streak, when I reset it, then it shows 0.",,,';
  const none = compareIndex(buildDesignIndex(moved), backlog(`${CSV}\n${extra}`), []);
  assert.deepEqual(none, { changed: [], missing: [], new: [], stale: false });
  const reworded = backlog(CSV.replace('then I am told.', 'then I get a notice.'));
  assert.equal(compareIndex(buildDesignIndex(moved), reworded, []).changed.length, 1);
  const gone = backlog(csvOf(LINES[0], LINES[1], LINES[2]));
  assert.deepEqual(compareIndex(buildDesignIndex(moved), gone, []).missing, [{ storyId: 'H1-H-0003', title: 'Remind me' }]);
});

test('a criterion with no artboard is reported by story and text', () => {
  const broken = rows();
  broken[2].artboards = [];
  const coverage = checkCoverage(buildDesignIndex(broken));
  assert.equal(coverage.ok, false);
  assert.deepEqual(coverage.noArtboard, [{ storyId: 'H1-H-0002', story: 'See my best streak', criterion: AC_BEST }]);
  assert.deepEqual(coverage.noErrorArtboard, []);
});

test('a failure criterion whose artboards show no error state is reported', () => {
  const broken = rows();
  broken[1].artboards = ['streaks-card-default-desktop'];
  const coverage = checkCoverage(buildDesignIndex(broken));
  assert.deepEqual(coverage.noErrorArtboard, [{ storyId: 'H1-H-0001', story: 'See my streak', criterion: AC_DUPLICATE }]);
  assert.deepEqual(coverage.noArtboard, []);
});

test('a story whose only row without artboards is no-screen has full coverage', () => {
  const marked = rows();
  marked[1] = { ...marked[1], kind: 'no-screen', artboards: [] };
  const coverage = checkCoverage(buildDesignIndex(marked));
  assert.deepEqual(coverage, { noArtboard: [], noErrorArtboard: [], ok: true });
});

test('a reworded no-screen criterion still reports its story as changed', () => {
  const marked = rows();
  marked[1] = { ...marked[1], kind: 'no-screen', artboards: [] };
  const reworded = AC_DUPLICATE.replace('it says the name is taken', 'an audit record is saved');
  const result = compareIndex(buildDesignIndex(marked), backlog(CSV.replace(AC_DUPLICATE, reworded)), designs);
  assert.deepEqual(result.changed.map((c) => [c.storyId, c.removed, c.added]), [['H1-H-0001', [AC_DUPLICATE], [reworded]]]);
});

test('rows written and read back build the same index', () => {
  assert.deepEqual(buildDesignIndex(parseDesignIndexCsv(serializeDesignIndex(rows()))), index());
});

test('an unreadable file is an IndexError that names its row and column', () => {
  const text = serializeDesignIndex(rows()).replace(',main,', ',primary,');
  assert.throws(
    () => parseDesignIndexCsv(text),
    (err: unknown) => err instanceof IndexError && err.line === 2 && err.field === 'Kind' && /row 2: column "Kind"/.test(err.message),
  );
});

// "The repo keeps a pointer to the canvas and the story index", "Older links are still read and offered for conversion".
const LINK_A = 'https://claude.ai/artifact/mockaaa111';
const LINK_B = 'https://claude.ai/code/artifact/mockbbb222';
const FEATURE = { type: 'feature', epic: 'Habits', feature: 'Streaks' };
const fileOf = (over: Record<string, unknown>): string => JSON.stringify({ designs: [], ...over });
const refusal = (text: string): string => {
  try {
    parseDesignsText(text);
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  return assert.fail('parseDesignsText accepted the text');
};

const FILE = 'designs/habits.figcraft';
const OUTSIDE = '/mock-designs/billing.figcraft';

test('parseDesignsText reads the current shape, with a path in the project or a full path, and ignores an old designSystem', () => {
  const canvases = { 'habits-pages': { title: 'Habits Pages', file: FILE, designSystem: true }, 'billing-pages': { title: 'Billing Pages', file: OUTSIDE } };
  const text = JSON.stringify({
    designSystem: { title: 'The Log', url: LINK_A },
    canvases,
    pages: 'habits-pages',
    designs: [{ scope: FEATURE, canvas: 'habits-pages' }],
  });
  assert.deepEqual(parseDesignsText(text), [{ scope: FEATURE, canvas: 'habits-pages' }]);
  assert.deepEqual(parseDesigns(text), { canvases, pages: 'habits-pages', designs: [{ scope: FEATURE, canvas: 'habits-pages' }] });
});

test('parseDesigns still reads an old canvas that holds a claude.ai link', () => {
  const canvases = { 'habits-pages': { title: 'Habits Pages', url: LINK_B } };
  assert.deepEqual(parseDesigns(fileOf({ canvases })).canvases, canvases);
});

test('parseDesignsText still reads an old { scope, url } entry', () => {
  const entries = parseDesignsText(fileOf({ designs: [{ scope: FEATURE, url: LINK_A }] }));
  assert.deepEqual(entries, [{ scope: FEATURE, url: LINK_A }]);
  assert.deepEqual(parseDesigns(fileOf({ designs: [] })), { canvases: {}, designs: [] });
});

test('parseDesignsText refuses a bad file with a message that names the problem', () => {
  const defined = { canvases: { 'habits-pages': { title: 'T', url: LINK_A } } };
  const canvas = (ref: Record<string, unknown>): string => fileOf({ canvases: { ok: { title: 'T', ...ref } } });
  assert.match(refusal('{nope'), /^it is not valid JSON/);
  assert.match(refusal('[]'), /must hold \{ "designs"/);
  assert.match(refusal(fileOf({ canvases: [] })), /canvases must be an object/);
  assert.match(refusal(fileOf({ canvases: { 'Bad Name': { title: 'T', url: LINK_A } } })), /canvases name "Bad Name" must be lowercase/);
  assert.match(refusal(canvas({ url: 'nope' })), /canvases\.ok\.url must be a claude\.ai artifact link/);
  assert.match(refusal(canvas({ file: 'designs/habits.html' })), /canvases\.ok\.file must be a path that ends in \.figcraft/);
  assert.match(refusal(canvas({ file: FILE, url: LINK_A })), /canvases\.ok must hold a file or a url, and not both/);
  assert.match(refusal(canvas({})), /canvases\.ok must hold a file or a url/);
  assert.match(refusal(canvas({ file: FILE, designSystem: 'yes' })), /canvases\.ok\.designSystem must be true or false/);
  assert.match(refusal(fileOf({ ...defined, pages: 'other' })), /pages must name a canvas defined in canvases/);
  assert.match(refusal(fileOf({ designs: [{ scope: { type: 'feature', epic: 'Habits' }, url: LINK_A }] })), /designs\[0\] must hold a scope/);
  assert.match(refusal(fileOf({ ...defined, designs: [{ scope: FEATURE, canvas: 'habits-pages', url: LINK_A }] })), /designs\[0\] must hold a canvas name or a url, not both/);
  assert.match(refusal(fileOf({ designs: [{ scope: FEATURE }] })), /designs\[0\] must hold a canvas name or a url$/);
  assert.match(refusal(fileOf({ designs: [{ scope: FEATURE, url: 'https://example.com/x' }] })), /designs\[0\]\.url must be a claude\.ai artifact link/);
  assert.match(refusal(fileOf({ ...defined, designs: [{ scope: FEATURE, canvas: 'Habits Pages' }] })), /designs\[0\]\.canvas must be a canvas name/);
  assert.match(refusal(fileOf({ ...defined, designs: [{ scope: FEATURE, canvas: 'missing' }] })), /designs\[0\]\.canvas "missing" is not defined in canvases/);
});

// "Canvas names are unique in the data folder", "The checker resolves canvas names".
const byBacklog = new Map<string, Pick<ParsedDesigns, 'canvases'>>([
  ['habits', { canvases: { 'habits-pages': { title: 'Habits Pages', file: FILE } } }],
  ['billing', { canvases: { 'billing-pages': { title: 'Billing Pages', url: LINK_B } } }],
]);

test('resolveCanvas finds a name with a file in the own backlog', () => {
  assert.deepEqual(resolveCanvas('habits-pages', byBacklog, 'habits'),
    { kind: 'file', name: 'habits-pages', title: 'Habits Pages', file: FILE, backlog: 'habits' });
});

test('resolveCanvas reports an old canvas, found through another backlog when the own one lacks it', () => {
  assert.deepEqual(resolveCanvas('billing-pages', byBacklog, 'habits'),
    { kind: 'old', name: 'billing-pages', title: 'Billing Pages', url: LINK_B, backlog: 'billing' });
});

test('resolveCanvas prefers the own backlog, then the other backlogs in sorted order', () => {
  const clash = new Map<string, Pick<ParsedDesigns, 'canvases'>>([
    ['zeta', { canvases: { shared: { title: 'Z', url: LINK_A } } }],
    ['alpha', { canvases: { shared: { title: 'A', url: LINK_B } } }],
    ['mine', { canvases: { shared: { title: 'M', url: LINK_A } } }],
  ]);
  const own = resolveCanvas('shared', clash, 'mine');
  assert.equal(own.kind === 'old' && own.backlog, 'mine');
  const other = resolveCanvas('shared', clash, 'none');
  assert.equal(other.kind === 'old' && other.backlog, 'alpha');
});

test('resolveCanvas returns an old link as itself', () => {
  assert.deepEqual(resolveCanvas(` ${LINK_B} `, byBacklog, 'habits'), { kind: 'link', url: LINK_B });
});

test('resolveCanvas reports a name no file defines as unresolved', () => {
  assert.deepEqual(resolveCanvas('ghost-pages', byBacklog, 'habits'), { kind: 'unresolved', name: 'ghost-pages' });
  assert.deepEqual(resolveCanvas('ghost-pages', new Map(), 'habits'), { kind: 'unresolved', name: 'ghost-pages' });
});

// The backlog with the `No design` column, marked for the given story IDs.
const markedBacklog = (ids: string[], extra = ''): ReturnType<typeof backlog> => {
  const lines = [...LINES, ...(extra ? [extra] : [])];
  const withColumn = lines.map((l, i) => (i === 0 ? `${l},No design` : `${l},${ids.some((id) => l.startsWith(`${id},`)) ? 'Yes' : ''}`));
  return backlog(csvOf(...withColumn));
};

test('a marked story with no rows is not reported as new, an unmarked one still is', () => {
  const extra = 'H1-H-0004,Habits,Streaks,Reset a streak,,1,,"AC1: Given a streak, when I reset it, then it is 0.",,,';
  assert.deepEqual(compareIndex(index(), markedBacklog(['H1-H-0004'], extra), designs), { changed: [], missing: [], new: [], stale: false });
  assert.deepEqual(compareIndex(index(), markedBacklog([], extra), designs).new, [{ storyId: 'H1-H-0004', title: 'Reset a streak' }]);
});

test('a marked story with reworded rows is not reported as changed, and one that is not marked is', () => {
  const reworded = LINES[1].replace('streak of 3', 'streak of three');
  const withReword = (ids: string[]) => {
    const lines = [LINES[0], reworded, LINES[2], LINES[3]].map((l, i) => (i === 0 ? `${l},No design` : `${l},${ids.some((id) => l.startsWith(`${id},`)) ? 'Yes' : ''}`));
    return backlog(csvOf(...lines));
  };
  assert.equal(compareIndex(index(), withReword([]), designs).changed.length, 1);
  assert.deepEqual(compareIndex(index(), withReword(['H1-H-0001']), designs), { changed: [], missing: [], new: [], stale: false });
});

test('a marked story with rows is never reported as new or changed', () => {
  const result = compareIndex(index(), markedBacklog(['H1-H-0001', 'H1-H-0002']), designs);
  assert.deepEqual(result, { changed: [], missing: [], new: [], stale: false });
});

test('rows for an ID the backlog lacks are still missing when other stories are marked', () => {
  const result = compareIndex(index(), markedBacklog(['H1-H-0001'], '').filter((s) => s.code !== 'H1-H-0002'), designs);
  assert.deepEqual(result.missing, [{ storyId: 'H1-H-0002', title: 'See my best streak' }]);
});

test('checkCoverage skips the rows of a marked story and still reports an unmarked one', () => {
  const gappy = buildDesignIndex([
    row({ artboards: [] }),
    row({ storyId: 'H1-H-0002', story: 'See my best streak', criterion: AC_BEST, artboards: [] }),
  ]);
  assert.equal(checkCoverage(gappy).noArtboard.length, 2);
  assert.equal(checkCoverage(gappy, markedBacklog([])).noArtboard.length, 2);
  const result = checkCoverage(gappy, markedBacklog(['H1-H-0001']));
  assert.deepEqual(result.noArtboard.map((p) => p.storyId), ['H1-H-0002']);
  assert.equal(checkCoverage(gappy, markedBacklog(['H1-H-0001', 'H1-H-0002'])).ok, true);
});

// The design state of each story of the backlog, in backlog order.
const statesOf = (list: DesignIndexRow[], stories = backlog()) => {
  const states = designStates(list, stories);
  return stories.map((s) => states.get(s.id));
};

test('a story whose rows match and have artboards is complete, and one without rows has no rows', () => {
  assert.deepEqual(statesOf(rows()), [{ state: 'complete' }, { state: 'complete' }, { state: 'no-rows' }]);
});

test('a marked story needs no design, whatever its rows hold', () => {
  const gappy = rows().map((r) => ({ ...r, artboards: [] }));
  assert.deepEqual(statesOf(gappy, markedBacklog(['H1-H-0001', 'H1-H-0003']))[0], { state: 'no-design-needed' });
  assert.deepEqual(statesOf(gappy, markedBacklog(['H1-H-0001', 'H1-H-0003']))[2], { state: 'no-design-needed' });
});

test('a story with no ID has no rows, even beside rows with an empty ID', () => {
  const stories = backlog().map((s) => ({ ...s, code: '' }));
  assert.deepEqual(statesOf([row({ storyId: '' })], stories)[0], { state: 'no-rows' });
});

test('a story with gaps names each criterion and what it lacks', () => {
  const broken = rows();
  broken[0].artboards = [];
  broken[1].artboards = [];
  assert.deepEqual(statesOf(broken)[0], {
    state: 'gaps',
    gaps: [
      { criterion: AC_STREAK, reason: 'no-artboard' },
      { criterion: AC_DUPLICATE, reason: 'no-artboard' },
      { criterion: AC_DUPLICATE, reason: 'no-error-artboard' },
    ],
  });
});

test('a no-screen criterion without artboards leaves the design complete', () => {
  const marked = rows();
  marked[1] = { ...marked[1], kind: 'no-screen', artboards: [] };
  assert.deepEqual(statesOf(marked)[0], { state: 'complete' });
});

test('a changed story that also has gaps carries both', () => {
  const broken = rows();
  broken[2].artboards = [];
  assert.deepEqual(statesOf(broken, backlog(CSV.replace('See my best streak', 'See my longest streak')))[1], {
    state: 'changed', oldTitle: 'See my best streak', removed: [], added: [], gaps: [{ criterion: AC_BEST, reason: 'no-artboard' }],
  });
});
