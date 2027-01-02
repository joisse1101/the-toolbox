import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { putFile, pathOf, putSampleInitials, finishedDesignRows, putDesignRows, FIXTURE_BACKLOG_CSV } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { writeFreeze, checkFreeze } from '../../skills/jois-story-plan/write-freeze.mjs';
import { loadBacklog, serializeBacklog } from '../../skills/jois-story-plan/lib/backlog/model.mjs';
import { parseCsv, toCsv } from '../../skills/jois-story-plan/lib/backlog/csv.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-plan/write-freeze.mjs');

// The sample backlog (initials H1) with H1-HT-0001 frozen; H1-HT-0002 and H1-FT-0001 are not. The accepted backlog freezes nothing, so the test freezes one story itself.
const SAMPLE = fs.readFileSync(FIXTURE_BACKLOG_CSV, 'utf8').replace(/^(H1-HT-0001,.*),,,$/m, '$1,,Yes,');
const TWO = { id: 'H1-HT-0002', title: 'See the best streak' };
const RPT = { id: 'H1-FT-0001', title: 'Count focus sessions by category' };

// Every story of the backlog has a finished design, unless `rows` says otherwise (null: no design-index.csv).
function temp(csv = SAMPLE, rows = finishedDesignRows(csv)) {
  const root = tempProject().dataDir; // the `.plans` of a temp project, so the command line runs from its parent
  putFile(root, 'sample', 'backlog', csv);
  putSampleInitials(root, 'sample');
  if (rows) putDesignRows(root, 'sample', rows);
  return root;
}
const csvPath = (root) => pathOf(root, 'sample', 'backlog');
const run = (root, items) => writeFreeze({ dataDir: root, name: 'sample', input: JSON.stringify(items) });
const check = (root, items) => checkFreeze({ dataDir: root, name: 'sample', input: JSON.stringify(items) });
const cell = (text, id, column) => {
  const rows = parseCsv(text);
  const col = rows[0].indexOf(column);
  return rows.slice(1).find((r) => r[0] === id)[col];
};

test('freezes the named stories and changes no other cell', () => {
  const root = temp();
  const before = parseCsv(fs.readFileSync(csvPath(root), 'utf8'));
  const r = run(root, [TWO, RPT]);
  assert.deepEqual([r.ok, r.changed, r.toFreeze], [true, true, ['H1-HT-0002', 'H1-FT-0001']]);
  const after = parseCsv(fs.readFileSync(csvPath(root), 'utf8'));
  const frozen = before[0].indexOf('Frozen');
  assert.equal(after.length, before.length);
  after.forEach((row, i) => row.forEach((c, j) => {
    if (i > 0 && j === frozen && ['H1-HT-0002', 'H1-FT-0001'].includes(row[0])) assert.equal(c, 'Yes');
    else assert.equal(c, before[i][j], `row ${i} column ${j}`);
  }));
  assert.deepEqual(fs.readdirSync(path.dirname(csvPath(root))).sort(), ['backlog.json', 'design-index.csv', 'user-stories.csv'], 'no temp file left behind');
});

test('--check writes nothing', () => {
  const root = temp();
  const before = fs.readFileSync(csvPath(root));
  const r = check(root, [TWO]);
  assert.deepEqual([r.ok, r.toFreeze], [true, ['H1-HT-0002']]);
  assert.deepEqual(fs.readFileSync(csvPath(root)), before);
});

test('freezing twice leaves the file as the first run left it', () => {
  const root = temp();
  run(root, [TWO]);
  const once = fs.readFileSync(csvPath(root));
  const r = run(root, [TWO]);
  assert.deepEqual([r.ok, r.changed, r.already], [true, false, ['H1-HT-0002']]);
  assert.deepEqual(fs.readFileSync(csvPath(root)), once);
});

test('a story that is already frozen is left as it is', () => {
  const root = temp();
  const before = fs.readFileSync(csvPath(root));
  const r = run(root, [{ id: 'H1-HT-0001', title: 'See the current streak' }]);
  assert.deepEqual([r.ok, r.changed, r.already], [true, false, ['H1-HT-0001']]);
  assert.deepEqual(fs.readFileSync(csvPath(root)), before);
});

test('a story with no ID is refused and the others are still frozen', () => {
  const root = temp(`${SAMPLE.trimEnd()}\n,,,Orphan story,,,,,,,,\n`);
  const r = run(root, [TWO, { id: '', title: 'Orphan story' }]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.toFreeze, ['H1-HT-0002']);
  assert.equal(r.refused.length, 1);
  assert.equal(r.refused[0].kind, 'no-id');
  assert.match(r.refused[0].reason, /Orphan story.*no ID/);
  assert.match(r.text, /refused and not frozen/);
});

// The SAMPLE with the Clarifications cell of one story set to `text`.
function clarified(id, text) {
  const rows = parseCsv(SAMPLE);
  const col = rows[0].indexOf('Clarifications');
  rows.find((r) => r[0] === id)[col] = text;
  return toCsv(rows);
}

test('a story with an open clarification is refused and the others are still frozen', () => {
  const root = temp(clarified('H1-HT-0002', 'Q1: Does a rest day break a streak?\nA1:'));
  const r = run(root, [TWO, RPT]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.toFreeze, ['H1-FT-0001']);
  assert.equal(r.refused.length, 1);
  assert.equal(r.refused[0].id, 'H1-HT-0002');
  assert.equal(r.refused[0].kind, 'clarification');
  assert.match(r.refused[0].reason, /H1-HT-0002 has 1 open clarification.*Does a rest day break a streak\?/);
  assert.match(r.text, /refused and not frozen/);
  const out = fs.readFileSync(csvPath(root), 'utf8');
  assert.equal(cell(out, 'H1-HT-0002', 'Frozen'), '');
  assert.equal(cell(out, 'H1-FT-0001', 'Frozen'), 'Yes');
});

test('--check reports the open clarification and writes nothing', () => {
  const root = temp(clarified('H1-HT-0002', 'Q1: Does a rest day break a streak?\nA1:'));
  const before = fs.readFileSync(csvPath(root));
  const r = check(root, [TWO, RPT]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.toFreeze, ['H1-FT-0001']);
  assert.match(r.refused[0].reason, /open clarification.*Does a rest day break a streak\?/);
  assert.deepEqual(fs.readFileSync(csvPath(root)), before);
});

test('a story whose every clarification is answered is frozen', () => {
  const root = temp(clarified('H1-HT-0002', 'Q1: Does a rest day break a streak?\nA1: Yes\nQ2: Is a streak per habit?\nA2: Yes, per habit'));
  const r = run(root, [TWO]);
  assert.deepEqual([r.ok, r.changed, r.toFreeze, r.refused], [true, true, ['H1-HT-0002'], []]);
  assert.equal(cell(fs.readFileSync(csvPath(root), 'utf8'), 'H1-HT-0002', 'Frozen'), 'Yes');
});

test('a story with no clarification pairs is frozen', () => {
  const root = temp();
  const r = run(root, [TWO]);
  assert.deepEqual([r.ok, r.toFreeze, r.refused], [true, ['H1-HT-0002'], []]);
});

test('free-text clarifications that do not parse are not read as open', () => {
  const root = temp(clarified('H1-HT-0002', 'Ask the product owner about rest days.'));
  const r = run(root, [TWO]);
  assert.deepEqual([r.ok, r.toFreeze, r.refused], [true, ['H1-HT-0002'], []]);
  assert.equal(cell(fs.readFileSync(csvPath(root), 'utf8'), 'H1-HT-0002', 'Frozen'), 'Yes');
});

test('an ID without the backlog initials is refused and the story stays not frozen', () => {
  const old = SAMPLE.replace('H1-HT-0002', 'HT-0002');
  const root = temp(old);
  const r = run(root, [{ id: 'HT-0002', title: 'See the best streak' }]);
  assert.equal(r.ok, true);
  assert.equal(r.changed, false);
  assert.equal(r.refused[0].kind, 'initials');
  assert.match(r.refused[0].reason, /initials \(H1\).*Open the backlog in the portal first/);
  assert.equal(fs.readFileSync(csvPath(root), 'utf8'), old);
});

test('the initials come from backlog.json', () => {
  const root = temp();
  fs.writeFileSync(path.join(path.dirname(csvPath(root)), 'backlog.json'), JSON.stringify({ initials: 'ZZ' }));
  const r = run(root, [TWO]);
  assert.equal(r.ok, true);
  assert.match(r.refused[0].reason, /initials \(ZZ\)/);
});

test('an ID that is not in the file, or a Title that does not match, stops the run with nothing written', () => {
  const root = temp();
  const before = fs.readFileSync(csvPath(root));
  const missing = run(root, [TWO, { id: 'H1-HT-0099', title: 'Nothing' }]);
  assert.equal(missing.ok, false);
  const wrongTitle = run(root, [TWO, { id: 'H1-FT-0001', title: 'Something else' }]);
  assert.equal(wrongTitle.ok, false);
  assert.match(wrongTitle.errors[0], /H1-FT-0001 is now "Count focus sessions by category"/);
  const noTitle = run(root, [{ id: 'H1-FT-0001' }]);
  assert.equal(noTitle.ok, false);
  assert.deepEqual(fs.readFileSync(csvPath(root)), before);
});

test('an ID the portal would rewrite stops the run with nothing written', () => {
  // The stored ID H1-FOC-0001 is not the one the portal derives (H1-FT-0001), which the test sets up itself.
  const root = temp(fs.readFileSync(FIXTURE_BACKLOG_CSV, 'utf8').replace('H1-FT-0001', 'H1-FOC-0001'));
  const before = fs.readFileSync(csvPath(root));
  const r = run(root, [{ id: 'H1-FOC-0001', title: 'Count focus sessions by category' }]);
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /the portal would give the story another ID/);
  assert.deepEqual(fs.readFileSync(csvPath(root)), before);
});

test('input that is not a JSON array is rejected', () => {
  const root = temp();
  assert.equal(writeFreeze({ dataDir: root, name: 'sample', input: '{oops' }).ok, false);
  assert.equal(writeFreeze({ dataDir: root, name: 'sample', input: '[]' }).ok, false);
  assert.equal(writeFreeze({ dataDir: root, name: 'nope', input: JSON.stringify([TWO]) }).ok, false);
});

test('a name that leaves the data folder is refused', () => {
  const root = temp();
  assert.equal(writeFreeze({ dataDir: root, name: '../sample', input: JSON.stringify([TWO]) }).ok, false);
});

test('a file with no Frozen column gets one, empty for every other row', () => {
  // Without a frozen story the portal derives other IDs, so build the file from the IDs it derives.
  const loaded = loadBacklog(SAMPLE.replace(',Yes,', ',,'), { initials: 'H1' });
  const rows = parseCsv(serializeBacklog(loaded));
  const frozenAt = rows[0].indexOf('Frozen');
  const text = toCsv(rows.map((r) => r.filter((_, j) => j !== frozenAt)));
  const [first, second] = loaded.stories;
  const root = temp(text);
  const r = run(root, [{ id: first.code, title: first.title }]);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const out = fs.readFileSync(csvPath(root), 'utf8');
  assert.equal(parseCsv(out)[0].at(-1), 'Frozen');
  assert.equal(cell(out, first.code, 'Frozen'), 'Yes');
  assert.equal(cell(out, second.code, 'Frozen'), '');
  assert.ok(out.includes(String.fromCharCode(13, 10)));
});

test('the command line reads stdin, supports --check and exits 1 on a problem', () => {
  const root = temp();
  const call = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { input, cwd: path.dirname(root), encoding: 'utf8' });
  const ok = call(['sample', '--check'], JSON.stringify([TWO]));
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Check passed; nothing was written/);
  const wrote = call(['sample'], JSON.stringify([TWO]));
  assert.equal(wrote.status, 0, wrote.stderr);
  assert.match(wrote.stdout, /Read back/);
  assert.equal(cell(fs.readFileSync(csvPath(root), 'utf8'), 'H1-HT-0002', 'Frozen'), 'Yes');
  const bad = call(['sample'], JSON.stringify([{ id: 'H1-HT-0099', title: 'x' }]));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Nothing was written/);
  assert.equal(call([], '').status, 2);
});

// ---- the design check ----

const BOTH = 'See the best streak';
const MAIN = 'Given a habit whose longest run was 5 days and whose current streak is 2, when I open the habit list, then it shows a best streak of 5.';
const FAIL = 'Given a habit that was never checked off, when I open the habit list, then it shows no best streak.';
const rowsOf = (csv, id) => finishedDesignRows(csv).filter((r) => r.storyId === id);
// The finished rows with those of one story changed by `change` (one row in, one row or null out).
const withRows = (id, change, csv = SAMPLE) => finishedDesignRows(csv).map((r) => (r.storyId === id ? change(r) : r)).filter(Boolean);
const gapped = (id, csv = SAMPLE) => withRows(id, (r) => ({ ...r, artboards: [] }), csv);
// The SAMPLE with cells of one story set, and the column added when the file has none.
function edited(id, cells) {
  const rows = parseCsv(SAMPLE);
  for (const [column, value] of Object.entries(cells)) {
    if (!rows[0].includes(column)) rows.forEach((r, i) => r.push(i === 0 ? column : ''));
    rows.find((r) => r[0] === id)[rows[0].indexOf(column)] = value;
  }
  return toCsv(rows);
}
const frozenCell = (root, id) => cell(fs.readFileSync(csvPath(root), 'utf8'), id, 'Frozen');

test('a criterion with no artboard refuses its story and the other is still frozen', () => {
  const root = temp(SAMPLE, gapped('H1-HT-0002'));
  const r = run(root, [TWO, RPT]);
  assert.deepEqual([r.ok, r.toFreeze], [true, ['H1-FT-0001']]);
  assert.deepEqual(r.refused.map((x) => [x.id, x.kind]), [['H1-HT-0002', 'design']]);
  assert.ok(r.refused[0].reason.startsWith(`H1-HT-0002 has gaps in its design, so it cannot be frozen: "${MAIN}" has no artboard.`), r.refused[0].reason);
  assert.match(r.refused[0].reason, /jois-story-design.*no-screen.*"No design needed".*Editor/);
  assert.match(r.text, /refused and not frozen/);
  assert.equal(frozenCell(root, 'H1-HT-0002'), '');
  assert.equal(frozenCell(root, 'H1-FT-0001'), 'Yes');
});

test('a story with no rows, or a backlog with no design index, is refused', () => {
  for (const rows of [rowsOf(SAMPLE, 'H1-FT-0001'), null]) {
    const root = temp(SAMPLE, rows);
    const r = run(root, [TWO]);
    assert.deepEqual([r.ok, r.changed, r.toFreeze], [true, false, []]);
    assert.equal(r.refused[0].kind, 'design');
    assert.match(r.refused[0].reason, /^H1-HT-0002 has no design, so it cannot be frozen\. .*jois-story-design/);
    assert.equal(frozenCell(root, 'H1-HT-0002'), '');
  }
});

test('a story changed after its design is refused with what changed and its gaps', () => {
  const root = temp(SAMPLE, withRows('H1-HT-0002', (r) => ({ ...r, story: 'See the longest run', criterion: 'Given the old wording.', artboards: [] })));
  const r = run(root, [TWO]);
  assert.deepEqual([r.ok, r.changed, r.refused[0].kind], [true, false, 'design']);
  const { reason } = r.refused[0];
  assert.match(reason, /^H1-HT-0002 changed after its design, so it cannot be frozen\./);
  assert.ok(reason.includes('its title was "See the longest run"'), reason);
  assert.ok(reason.includes(`criteria added or reworded since: "${MAIN}"`), reason);
  assert.ok(reason.includes('criteria designed and no longer in the story: "Given the old wording."'), reason);
  assert.ok(reason.includes('The design also has gaps: "Given the old wording." has no artboard.'), reason);
});

test('criteria that were only reordered are reported as such', () => {
  const csv = edited('H1-HT-0002', { 'User Acceptance Criteria': `AC1: ${MAIN}\nAC2: ${FAIL}` });
  const root = temp(csv, finishedDesignRows(csv).reverse());
  const r = run(root, [{ id: 'H1-HT-0002', title: BOTH }]);
  assert.match(r.refused[0].reason, /changed after its design.*order or number of its criteria is different/);
});

test('two gaps in one story are both named, each criterion once', () => {
  const csv = edited('H1-HT-0002', { 'User Acceptance Criteria': `AC1: ${MAIN}\nAC2: ${FAIL}` });
  const rows = withRows('H1-HT-0002', (r) => (r.criterion === FAIL ? { ...r, kind: 'failure' } : { ...r, artboards: [] }), csv);
  const r = run(temp(csv, rows), [TWO]);
  assert.ok(r.refused[0].reason.includes(`"${MAIN}" has no artboard; "${FAIL}" has no error-state artboard.`), r.refused[0].reason);

  const bare = withRows('H1-HT-0002', (x) => (x.criterion === FAIL ? { ...x, kind: 'failure', artboards: [] } : x), csv);
  const { reason } = run(temp(csv, bare), [TWO]).refused[0];
  assert.ok(reason.includes(`"${FAIL}" has no artboard and no error-state artboard.`), reason);
  assert.equal(reason.split(FAIL).length, 2, reason);
});

test('a story marked No design is frozen without rows, and its rows are not checked', () => {
  const csv = edited('H1-HT-0002', { 'No design': 'Yes' });
  for (const rows of [null, gapped('H1-HT-0002', csv)]) {
    const root = temp(csv, rows);
    const r = run(root, [TWO]);
    assert.deepEqual([r.ok, r.changed, r.toFreeze, r.refused], [true, true, ['H1-HT-0002'], []]);
    assert.equal(frozenCell(root, 'H1-HT-0002'), 'Yes');
  }
});

test('a criterion marked no-screen needs no artboard', () => {
  const root = temp(SAMPLE, withRows('H1-HT-0002', (r) => ({ ...r, kind: 'no-screen', artboards: [] })));
  const r = run(root, [TWO]);
  assert.deepEqual([r.ok, r.toFreeze, r.refused], [true, ['H1-HT-0002'], []]);
});

test('an already frozen story is not checked for its design', () => {
  const root = temp(SAMPLE, null);
  const r = run(root, [{ id: 'H1-HT-0001', title: 'See the current streak' }]);
  assert.deepEqual([r.ok, r.already, r.refused], [true, ['H1-HT-0001'], []]);
});

test('an open clarification is reported before the design', () => {
  const root = temp(clarified('H1-HT-0002', 'Q1: Does a rest day break a streak?\nA1:'), null);
  assert.deepEqual(run(root, [TWO]).refused.map((x) => x.kind), ['clarification']);
});

test('--check reports a design gap and writes nothing', () => {
  const root = temp(SAMPLE, gapped('H1-HT-0002'));
  const before = fs.readFileSync(csvPath(root));
  const r = check(root, [TWO]);
  assert.deepEqual([r.ok, r.toFreeze, r.refused[0].kind], [true, [], 'design']);
  assert.match(r.text, /Check passed; nothing was written.*has no artboard/);
  assert.deepEqual(fs.readFileSync(csvPath(root)), before);
});

// A design index whose third row of the file has an unknown Kind.
function damaged(csv = SAMPLE) {
  const root = temp(csv, finishedDesignRows(csv));
  const index = path.join(path.dirname(csvPath(root)), 'design-index.csv');
  const rows = parseCsv(fs.readFileSync(index, 'utf8'));
  rows[2][rows[0].indexOf('Kind')] = 'oops';
  fs.writeFileSync(index, toCsv(rows));
  return root;
}

test('an unreadable design index stops the run, naming the file and the row, and freezes nothing', () => {
  const csv = edited('H1-FT-0001', { 'No design': 'Yes' });
  const root = damaged(csv);
  const before = fs.readFileSync(csvPath(root));
  for (const call of [run, check]) {
    const r = call(root, [RPT, TWO]);
    assert.equal(r.ok, false);
    assert.equal(r.errors.length, 1);
    assert.match(r.errors[0], /design-index\.csv cannot be read: row 3: /);
  }
  assert.deepEqual(fs.readFileSync(csvPath(root)), before);
});

test('an unreadable design index does not stop a request that needs no design check', () => {
  const root = damaged(edited('H1-HT-0002', { 'No design': 'Yes' }));
  const r = run(root, [TWO, { id: 'H1-HT-0001', title: 'See the current streak' }]);
  assert.deepEqual([r.ok, r.toFreeze, r.already], [true, ['H1-HT-0002'], ['H1-HT-0001']]);
  const open = damaged(clarified('H1-HT-0002', 'Q1: Does a rest day break a streak?\nA1:'));
  assert.deepEqual(run(open, [TWO]).refused.map((x) => x.kind), ['clarification']);
});

test('the command line prints a design refusal and exits 1 on an unreadable index', () => {
  const call = (root) => spawnSync(process.execPath, [SCRIPT, 'sample'], { input: JSON.stringify([TWO]), cwd: path.dirname(root), encoding: 'utf8' });
  const refused = call(temp(SAMPLE, null));
  assert.equal(refused.status, 0, refused.stderr);
  assert.match(refused.stdout, /refused and not frozen: H1-HT-0002 has no design/);
  const bad = call(damaged());
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Nothing was written[\s\S]*design-index\.csv cannot be read: row 3/);
});
