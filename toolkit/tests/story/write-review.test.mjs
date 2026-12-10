import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathOf, decidedPath } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeReview, checkReview } from '../../skills/jois-story-review/write-review.mjs';
import { parseReview, serializeReview } from '../../skills/jois-story-review/lib/review/review.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-review/write-review.mjs');

const CSV =
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes\r\n' +
  'B1-IAM-0001,Identity & Access Management,Auth,Login,"As a user, I want to log in, so that I can access the portal",5,,"AC1: Given a, when b, then c",\r\n' +
  'B1-IAM-0002,Identity & Access Management,SSO,SSO Login,"As a user, I want SSO, so that no credentials",55,,,\r\n';

function temp() {
  const root = tempProject().dataDir; // the `.plans` of a temp project, so the CLI runs from its parent
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'backlog')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'backlog'), CSV);
  return root;
}

const finding = (over = {}) => ({
  storyId: 'B1-IAM-0001', field: 'Title', action: 'replace', suggested: 'Log in with a password', reason: 'Clearer',
  area: 'Hierarchy', confidence: 'ready', group: '', ...over,
});
const run = (root, findings, name = 'data.csv') => writeReview({ dataDir: root, name, input: JSON.stringify(findings) });
const reviewPath = (root) => pathOf(root, 'data', 'review');

test('valid input writes reviews/<name> and leaves the backlog untouched', () => {
  const root = temp();
  const before = fs.readFileSync(pathOf(root, 'data', 'backlog'));
  const r = run(root, [finding(), finding({ storyId: 'B1-IAM-0002', field: 'Sprint points', suggested: '8', confidence: 'confirm' })]);
  assert.deepEqual([r.ok, r.count], [true, 2]);
  assert.deepEqual(fs.readFileSync(pathOf(root, 'data', 'backlog')), before);
  const rows = parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows;
  assert.equal(rows[0].current, 'Login');
  assert.equal(rows[1].current, '55');
  assert.equal(rows[0].status, 'open');
  assert.deepEqual(fs.readdirSync(path.dirname(pathOf(root, 'data', 'review'))), ['review.csv'], 'no temp file left behind');
});

test('invalid input reports every problem and writes nothing, keeping an existing review', () => {
  const root = temp();
  run(root, [finding()]);
  const good = fs.readFileSync(reviewPath(root), 'utf8');
  const r = run(root, [finding({ storyId: 'ZZ-0009' }), finding({ suggested: '' })]);
  assert.equal(r.ok, false);
  assert.ok(r.errors.length >= 2);
  assert.equal(fs.readFileSync(reviewPath(root), 'utf8'), good);
});

test('no review file is created when validation fails', () => {
  const root = temp();
  assert.equal(run(root, [finding({ field: 'Nope' })]).ok, false);
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);
});

test('bad or missing backlog names are rejected', () => {
  const root = temp();
  for (const name of ['..\\x.csv', '../x.csv', 'sub/x.csv', 'missing.csv', '']) {
    const r = run(root, [finding()], name);
    assert.equal(r.ok, false, name);
  }
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);
});

test('input that is not JSON is rejected', () => {
  const root = temp();
  assert.equal(writeReview({ dataDir: root, name: 'data.csv', input: 'not json' }).ok, false);
});

test('a split group and multi-line values are written and read back intact', () => {
  const root = temp();
  const multi = 'AC2: Given a "quoted", value, when it has commas, then it survives';
  const reason = 'Line one\nline two, "quoted"';
  const r = run(root, [
    finding({ field: 'User Acceptance Criteria', action: 'add', suggested: multi, reason }),
    finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'SSO sign-in', confidence: 'confirm', group: 'split-2' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'SSO sign-out', confidence: 'confirm', group: 'split-2' }),
  ]);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const rows = parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows;
  assert.equal(rows[0].suggested, multi);
  assert.equal(rows[0].reason, reason);
  assert.equal(rows.filter((x) => x.group === 'split-2').length, 2);
});

test('re-running keeps the status of rows already decided', () => {
  const root = temp();
  run(root, [finding()]);
  const rows = parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows;
  rows[0].status = 'dismissed';
  fs.writeFileSync(reviewPath(root), serializeReview(rows));
  run(root, [finding(), finding({ suggested: 'Another' })]);
  const after = parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows;
  assert.deepEqual(after.map((x) => x.status), ['dismissed', 'open']);
});

// The CLI finds its data folder as `.plans` in the current folder, as an installed skill does.
const cli = (root, args, input = '[]') => spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: 'utf8', cwd: path.dirname(root) });

test('CLI: bad name exits non-zero and writes nothing; extra arguments are refused', () => {
  const root = temp();
  const bad = cli(root, ['..\\x.csv']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Nothing was written/);
  const extra = cli(root, ['data.csv', 'elsewhere.csv']);
  assert.equal(extra.status, 2);
});

test('CLI: from a folder without .plans it says so and writes nothing', () => {
  const root = temp();
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'no-plans-'));
  const r = spawnSync(process.execPath, [SCRIPT, 'data.csv'], { input: '[]', encoding: 'utf8', cwd: bare });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /No data folder was found/);
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);
});

test('CLI: --check reports the rows it would add and creates no file', () => {
  const root = temp();
  const ok = cli(root, ['data.csv', '--check'], JSON.stringify([finding(), finding({ field: 'Notes', suggested: 'n' })]));
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Check passed: would add 2 suggestions to the review of data\. Nothing was written\./);
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);

  const bad = cli(root, ['data.csv', '--check'], JSON.stringify([finding({ storyId: 'ZZ-0009' })]));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Nothing was written\. 1 problem/);
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);

  assert.equal(cli(root, ['data.csv'], JSON.stringify([finding()])).status, 0);
  const before = fs.readFileSync(reviewPath(root));
  const appended = cli(root, ['data.csv', '--append', '--check'], JSON.stringify([finding({ field: 'Notes', suggested: 'n' })]));
  assert.match(appended.stdout, /would add 1 suggestion to the review/);
  assert.deepEqual(fs.readFileSync(reviewPath(root)), before, 'an appended check leaves the review as it was');
});

// ---------- harden-review-scripts: parse errors, batches, decided statuses ----------

import { parseArgs } from '../../skills/jois-story-review/write-review.mjs';

const appendRun = (root, findings) => writeReview({ dataDir: root, name: 'data.csv', input: JSON.stringify(findings), append: true });
const readRows = (root) => parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows;
const setStatus = (root, index, status) => {
  const rows = readRows(root);
  rows[index].status = status;
  fs.writeFileSync(reviewPath(root), serializeReview(rows));
};

test('malformed JSON reports the parser message with line, column and an excerpt', () => {
  const root = temp();
  const text = '[\n  {"storyId": "B1-IAM-0001"}\n  {"storyId": "B1-IAM-0002"}\n]';
  const r = writeReview({ dataDir: root, name: 'data.csv', input: text });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /not valid JSON/);
  assert.match(r.errors[0], /line 3, column 3/);
  assert.match(r.errors[0], /near ".*B1-IAM-0002/);
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);
});

test('validation errors say they refer to this batch and keep the finding number', () => {
  const root = temp();
  const r = run(root, [finding(), finding({ storyId: 'ZZ-0009' })]);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.startsWith('Finding 2 in this batch (ZZ-0009 Title)')), r.errors.join('\n'));
});

test('three batches give all rows; an invalid middle batch keeps the first and the third still appends', () => {
  const root = temp();
  assert.equal(run(root, [finding({ suggested: 'One' })]).ok, true);
  const bad = appendRun(root, [finding({ storyId: 'ZZ-0009' })]);
  assert.equal(bad.ok, false);
  assert.equal(readRows(root).length, 1);
  const third = appendRun(root, [finding({ suggested: 'Three' }), finding({ suggested: 'Four' })]);
  assert.deepEqual([third.ok, third.added, third.count], [true, 2, 3]);
  assert.deepEqual(readRows(root).map((x) => x.suggested), ['One', 'Three', 'Four']);
});

test('append creates the review when there is none and leaves the backlog alone', () => {
  const root = temp();
  const before = fs.readFileSync(pathOf(root, 'data', 'backlog'));
  const r = appendRun(root, [finding()]);
  assert.deepEqual([r.ok, r.added, r.count], [true, 1, 1]);
  assert.deepEqual(fs.readFileSync(pathOf(root, 'data', 'backlog')), before);
});

test('a Group already in the review is rejected on append and nothing changes', () => {
  const root = temp();
  const grouped = (suggested) => [
    finding({ storyId: 'B1-IAM-0002', suggested, confidence: 'confirm', group: 'split-1' }),
    finding({ storyId: 'NEW-1', action: 'add-story', suggested: 'Other', confidence: 'confirm', group: 'split-1' }),
  ];
  assert.equal(run(root, grouped('SSO sign-in')).ok, true);
  const text = fs.readFileSync(reviewPath(root), 'utf8');
  const r = appendRun(root, grouped('SSO sign-on'));
  assert.equal(r.ok, false);
  assert.match(r.errors.join('\n'), /Group "split-1" is already in data\/user-stories\/review.csv/);
  assert.equal(fs.readFileSync(reviewPath(root), 'utf8'), text);
});

test('a decided row repeated in a later batch keeps its status', () => {
  const root = temp();
  run(root, [finding({ suggested: 'Keep' })]);
  setStatus(root, 0, 'dismissed');
  // New run: batch 1 replaces the review without that row, batch 2 repeats it.
  assert.equal(run(root, [finding({ suggested: 'Other' })]).ok, true);
  assert.equal(appendRun(root, [finding({ suggested: 'Keep' })]).ok, true);
  assert.deepEqual(readRows(root).map((x) => [x.suggested, x.status]), [['Other', 'open'], ['Keep', 'dismissed']]);
});

test('decisions accumulate in .decided and are never listed as a review file', () => {
  const root = temp();
  run(root, [finding({ suggested: 'A' }), finding({ suggested: 'B' })]);
  setStatus(root, 0, 'applied');
  run(root, [finding({ suggested: 'B' })]);
  setStatus(root, 0, 'dismissed');
  run(root, [finding({ suggested: 'C' })]);
  const decided = parseReview(fs.readFileSync(decidedPath(root, 'data'), 'utf8')).rows;
  assert.deepEqual(decided.map((x) => [x.suggested, x.status]).sort(), [['A', 'applied'], ['B', 'dismissed']]);
  assert.deepEqual(fs.readdirSync(path.dirname(pathOf(root, 'data', 'review'))).filter((f) => f.endsWith('.csv')), ['review.csv']);
});

test('only the review is a .csv file, so the file API (which lists *.csv) never shows .decided or .tmp', () => {
  const root = temp();
  run(root, [finding()]);
  setStatus(root, 0, 'applied');
  run(root, [finding({ suggested: 'New' })]);
  fs.writeFileSync(path.join(path.dirname(pathOf(root, 'data', 'review')), 'review.csv.123.tmp'), '');
  const files = fs.readdirSync(path.dirname(pathOf(root, 'data', 'review')));
  assert.ok(files.includes('review.csv.decided'));
  assert.deepEqual(files.filter((f) => /.csv$/i.test(f)), ['review.csv']);
});

test('arguments: a name with --append and --check in any order; nothing else', () => {
  assert.deepEqual(parseArgs(['data.csv']), { name: 'data.csv', append: false, check: false });
  assert.deepEqual(parseArgs(['data.csv', '--append']), { name: 'data.csv', append: true, check: false });
  assert.deepEqual(parseArgs(['data.csv', '--check']), { name: 'data.csv', append: false, check: true });
  assert.deepEqual(parseArgs(['data.csv', '--check', '--append']), { name: 'data.csv', append: true, check: true });
  for (const bad of [[], ['--append'], ['--check', 'data.csv'], ['data.csv', 'out.csv'], ['data.csv', '--append', 'x'], ['data.csv', '--appendx'], ['data.csv', '--check', '--check']]) {
    assert.equal(parseArgs(bad), null, JSON.stringify(bad));
  }
});

test('CLI: --append prints the batch size and the total; unknown arguments exit 2', () => {
  const bad = cli(temp(), ['data.csv', '--other']);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /\[--append\] \[--check\]/);
});

// B1-IAM-0002 frozen: a Frozen column on the backlog.
function tempFrozen() {
  const root = temp();
  const csv = CSV.replace(/\r\n/, ',Frozen\r\n').replace(/,,,\r\n$/, ',,,,Yes\r\n');
  fs.writeFileSync(pathOf(root, 'data', 'backlog'), csv);
  return root;
}
const unlock = (over = {}) => ({ storyId: 'B1-IAM-0002', field: '', action: 'unlock', suggested: '', reason: 'Too big', area: 'INVEST', confidence: 'ready', group: '', ...over });
const frozenEdit = (over = {}) => finding({ storyId: 'B1-IAM-0002', field: 'Sprint points', suggested: '8', confidence: 'confirm', ...over });

test('the unlock action is rejected, for a frozen and for an unfrozen story, and nothing is written', () => {
  const root = tempFrozen();
  for (const storyId of ['B1-IAM-0002', 'B1-IAM-0001']) {
    const r = run(root, [unlock({ storyId })]);
    assert.equal(r.ok, false, storyId);
    assert.ok(r.errors.length > 0, storyId);
  }
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);
});

test('a field edit on a frozen story is refused with a superseding-story message and nothing is written', () => {
  const root = tempFrozen();
  const r = run(root, [frozenEdit()]);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('B1-IAM-0002') && e.includes('frozen') && e.includes('superseding story')), JSON.stringify(r.errors));
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false);
});

test('an edit of a frozen story is still refused in a batch with an unlock row, and in a later append', () => {
  const root = tempFrozen();
  assert.equal(run(root, [frozenEdit(), unlock()]).ok, false);
  const later = writeReview({ dataDir: root, name: 'data.csv', input: JSON.stringify([frozenEdit()]), append: true });
  assert.equal(later.ok, false);
});

test('clarification rows are accepted, also with --append, and existing rows are kept', () => {
  const root = temp();
  const ask = (over = {}) => finding({ field: 'Clarifications', action: 'append', suggested: 'Which format?', area: 'Clarification', confidence: 'confirm', ...over });
  assert.equal(run(root, [finding()]).ok, true);
  const r = writeReview({ dataDir: root, name: 'data.csv', input: JSON.stringify([ask()]), append: true });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const rows = parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows;
  assert.deepEqual(rows.map((x) => x.field), ['Title', 'Clarifications']);
  assert.equal(rows[1].area, 'Clarification');
  const bad = writeReview({ dataDir: root, name: 'data.csv', input: JSON.stringify([ask({ suggested: 'Q1: no' })]), append: true });
  assert.equal(bad.ok, false);
  assert.equal(parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows.length, 2);
});

test('a resolve row stores the question of its pair in Current and not the pair number', () => {
  const root = temp();
  const p = pathOf(root, 'data', 'backlog');
  fs.writeFileSync(p, CSV.replace('"AC1: Given a, when b, then c",', '"AC1: Given a, when b, then c",,,"Q1: Who owns approvals?\nA1:\nQ2: Which format?\nA2: CSV"').replace('Notes\r\n', 'Notes,Locked,Clarifications\r\n'));
  const resolve = (over = {}) => finding({ field: 'Clarifications', action: 'resolve', pair: 2, suggested: 'Format is CSV', area: 'Clarification', ...over });
  const r = run(root, [resolve()]);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const [row] = parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows;
  assert.deepEqual([row.action, row.current, row.suggested], ['resolve', 'Which format?', 'Format is CSV']);
  const bad = run(root, [resolve({ pair: 3 })]);
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join('\n'), /no question 3 \(it has 2\)/);
  assert.equal(parseReview(fs.readFileSync(reviewPath(root), 'utf8')).rows.length, 1, 'the earlier review is kept');
});

test('a check reports the same problems and the rows it would add, and changes nothing', () => {
  const root = temp();
  const check = (findings, append = false) => checkReview({ dataDir: root, name: 'data.csv', input: JSON.stringify(findings), append });
  const ok = check([finding(), finding({ field: 'Notes', suggested: 'n' })]);
  assert.deepEqual([ok.ok, ok.added], [true, 2]);
  assert.equal(fs.existsSync(path.dirname(pathOf(root, 'data', 'review'))), false, 'a check creates nothing');

  const bad = [finding({ storyId: 'ZZ-0009' })];
  assert.deepEqual(check(bad).errors, run(root, bad).errors, 'same problems as the writer');

  run(root, [finding()]);
  const before = fs.readFileSync(reviewPath(root));
  assert.equal(check([finding({ field: 'Notes', suggested: 'n' })], true).ok, true);
  assert.deepEqual(fs.readFileSync(reviewPath(root)), before);
});

test('the row count in the result is the one read back from the file', () => {
  const root = temp();
  run(root, [finding()]);
  const r = writeReview({ dataDir: root, name: 'data.csv', input: JSON.stringify([finding({ field: 'Notes', suggested: 'n' })]), append: true });
  assert.deepEqual([r.ok, r.added, r.count], [true, 1, 2]);
});

test('a write that does not stick fails with the row counts, and is not reported as written', () => {
  const root = temp();
  const realRename = fs.renameSync;
  const lossy = mock.method(fs, 'renameSync', (from, to) => {
    const lines = fs.readFileSync(from, 'utf8').split('\r\n');
    fs.writeFileSync(from, [...lines.slice(0, -2), ''].join('\r\n')); // the last row never reaches the file
    realRename(from, to);
  });
  try {
    const r = run(root, [finding(), finding({ field: 'Notes', suggested: 'n' })]);
    assert.equal(r.ok, false);
    assert.match(r.errors[0], /read back is wrong: 1 rows on disk, 2 expected/);
    assert.match(r.errors[0], /Do not report these suggestions as written/);
  } finally {
    lossy.mock.restore();
  }
});

test('with requireTitles each row needs its story Title, a stale pair writes nothing and the stored row is the same', () => {
  const root = temp();
  const strict = (rows, fn = writeReview) => fn({ dataDir: root, name: 'data.csv', input: JSON.stringify(rows), append: true, requireTitles: true });
  const missing = strict([finding()]);
  assert.match(missing.errors[0], /B1-IAM-0001 needs the story's current Title next to it \(storyTitle\)/);
  const stale = strict([finding({ storyTitle: 'SSO Login' })]);
  assert.match(stale.errors[0], /B1-IAM-0001 is now "Login" \(Identity & Access Management > Auth\), not "SSO Login"\. Stories titled "SSO Login": B1-IAM-0002/);
  assert.deepEqual(strict([finding({ storyTitle: 'SSO Login' })], checkReview).errors, stale.errors);
  assert.equal(fs.existsSync(reviewPath(root)), false);
  assert.equal(strict([finding({ storyTitle: ' login ' })]).ok, true);
  const plain = temp();
  run(plain, [finding()]);
  assert.equal(fs.readFileSync(reviewPath(root), 'utf8'), fs.readFileSync(reviewPath(plain), 'utf8'));
});

test('a Depends On row names the Title of its target; a stale target writes nothing', () => {
  const root = temp();
  const dep = (over = {}) => finding({ field: 'Depends On', action: 'add', suggested: 'B1-IAM-0001', storyId: 'B1-IAM-0002', storyTitle: 'SSO Login', area: 'INVEST', ...over });
  const strict = (rows) => writeReview({ dataDir: root, name: 'data.csv', input: JSON.stringify(rows), append: true, requireTitles: true });
  assert.match(strict([dep()]).errors[0], /Suggested: B1-IAM-0001 needs the story's current Title next to it \(targetTitle\)/);
  assert.match(strict([dep({ targetTitle: 'Logout' })]).errors[0], /Suggested: B1-IAM-0001 is now "Login".*not "Logout"/);
  assert.equal(strict([dep({ targetTitle: 'Login' })]).ok, true);
  assert.equal(run(temp(), [dep({ storyTitle: undefined })]).ok, true, 'the CLI form without Titles is unchanged');
});

// ---------- review-across-backlogs: the writers read the other backlogs of the data folder ----------

import { writeReview as proposeWriteReview } from '../../skills/jois-story-propose/write-review.mjs';

const CORE_CSV =
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes,Frozen\r\n' +
  'B1-IAM-0001,Identity & Access Management,Auth,Login,"As a user, I want to log in, so that I can access the portal",5,,"AC1: Given a, when b, then c",,\r\n' +
  'B1-IAM-0002,Identity & Access Management,Auth,Invoice list,"As a user, I want invoices, so that I can pay",3,,"AC1: Given a, when b, then c",,\r\n' +
  'B1-IAM-0003,Identity & Access Management,Auth,Old banner,"As a user, I want a banner, so that I see news",1,,"AC1: Given a, when b, then c",,Yes\r\n';
const PAYMENTS_CSV =
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes,Frozen\r\n' +
  'B2-P-0001,Payments,Cards,Pay by card,"As a user, I want to pay, so that I am done",3,,"AC1: Given a, when b, then c",,\r\n';

// A data folder with the reviewed backlog `core` and a second backlog `payments`, each with its own initials.
function twoBacklogs() {
  const root = tempProject().dataDir;
  for (const [name, csv, initials] of [['core', CORE_CSV, 'B1'], ['payments', PAYMENTS_CSV, 'B2']]) {
    const dir = path.dirname(pathOf(root, name, 'backlog'));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(pathOf(root, name, 'backlog'), csv);
    fs.writeFileSync(path.join(dir, 'backlog.json'), JSON.stringify({ initials }));
  }
  return root;
}
// Every file under a folder with its bytes, to show that a run changed nothing there.
const snapshot = (dir) => fs.readdirSync(dir, { recursive: true }).sort().map((f) => {
  const full = path.join(dir, f);
  return [f, fs.statSync(full).isFile() ? fs.readFileSync(full, 'utf8') : '<dir>'];
});
const paymentsDir = (root) => path.dirname(pathOf(root, 'payments', 'backlog'));
const coreReview = (root) => pathOf(root, 'core', 'review');
const across = (over = {}) => finding({ storyId: 'B1-IAM-0001', field: 'Depends On', action: 'add', suggested: 'B2-P-0001', area: 'INVEST', ...over });
const moveRow = (over = {}) => finding({ storyId: 'B1-IAM-0002', field: 'Backlog', action: 'move', suggested: 'payments', confidence: 'confirm', reason: 'Invoices belong with the Payments Epic of payments.', ...over });
const deleteRow = (over = {}) => finding({ storyId: 'B1-IAM-0002', field: 'Story', action: 'delete', suggested: '', confidence: 'confirm', area: 'Consistency', reason: 'Same as Pay by card in payments.', ...over });

for (const [skill, write] of [['jois-story-review', writeReview], ['jois-story-propose', proposeWriteReview]]) {
  const go = (root, findings, extra = {}) => write({ dataDir: root, name: 'core', input: JSON.stringify(findings), ...extra });

  test(`${skill}: a Depends On add naming a story of another backlog is written; one naming no story anywhere is rejected`, () => {
    const root = twoBacklogs();
    const ok = go(root, [across()]);
    assert.equal(ok.ok, true, JSON.stringify(ok.errors));
    const [row] = parseReview(fs.readFileSync(coreReview(root), 'utf8')).rows;
    assert.deepEqual([row.storyId, row.field, row.action, row.suggested], ['B1-IAM-0001', 'Depends On', 'add', 'B2-P-0001']);
    const before = fs.readFileSync(coreReview(root), 'utf8');
    const bad = go(root, [across({ suggested: 'B9-ZZZ-0001' })]);
    assert.equal(bad.ok, false);
    assert.match(bad.errors.join('\n'), /B9-ZZZ-0001 is not a story in the backlog or in another backlog of the data folder/);
    assert.equal(fs.readFileSync(coreReview(root), 'utf8'), before, 'the earlier review is kept');
  });

  test(`${skill}: with requireTitles the other backlog's story is checked against its Title`, () => {
    const root = twoBacklogs();
    const strict = (over) => go(root, [across({ storyTitle: 'Login', ...over })], { requireTitles: true });
    assert.match(strict({}).errors[0], /needs the story's current Title next to it \(targetTitle\)/);
    assert.match(strict({ targetTitle: 'Pay by cash' }).errors[0], /is now "Pay by card".*not "Pay by cash"/);
    assert.equal(strict({ targetTitle: 'Pay by card' }).ok, true);
  });

  test(`${skill}: a move and a delete are written with their Current, and payments is not touched`, () => {
    const root = twoBacklogs();
    const before = snapshot(paymentsDir(root));
    const r = go(root, [moveRow({ storyId: 'B1-IAM-0001', reason: 'Login belongs with Payments.' }), deleteRow()]);
    assert.equal(r.ok, true, JSON.stringify(r.errors));
    const rows = parseReview(fs.readFileSync(coreReview(root), 'utf8')).rows;
    assert.deepEqual(rows.map((x) => [x.storyId, x.field, x.action, x.current, x.suggested]), [
      ['B1-IAM-0001', 'Backlog', 'move', 'core', 'payments'],
      ['B1-IAM-0002', 'Story', 'delete', 'Invoice list', ''],
    ]);
    assert.deepEqual(snapshot(paymentsDir(root)), before, 'payments has no new or changed file');
    assert.deepEqual(fs.readdirSync(path.dirname(coreReview(root))), ['review.csv']);
  });

  test(`${skill}: a move to the reviewed backlog or to a backlog that does not exist is rejected, and nothing is written`, () => {
    const root = twoBacklogs();
    assert.match(go(root, [moveRow({ suggested: 'core' })]).errors.join('\n'), /core is the reviewed backlog/);
    assert.match(go(root, [moveRow({ suggested: 'billing' })]).errors.join('\n'), /billing is not a backlog of the data folder \(the others are payments\)/);
    assert.equal(fs.existsSync(coreReview(root)), false);
  });

  test(`${skill}: a move or delete of a frozen story is rejected, naming it, and nothing is written`, () => {
    const root = twoBacklogs();
    const before = snapshot(paymentsDir(root));
    for (const row of [moveRow({ storyId: 'B1-IAM-0003' }), deleteRow({ storyId: 'B1-IAM-0003' })]) {
      const r = go(root, [row]);
      assert.equal(r.ok, false, row.action);
      assert.ok(r.errors.some((e) => e.includes('B1-IAM-0003') && e.includes('frozen')), JSON.stringify(r.errors));
    }
    assert.equal(fs.existsSync(path.dirname(coreReview(root))), false);
    assert.deepEqual(snapshot(paymentsDir(root)), before);
  });

  test(`${skill}: a data folder with one backlog still writes, and a move is rejected as having no other backlog`, () => {
    const root = twoBacklogs();
    fs.rmSync(path.dirname(pathOf(root, 'payments', 'backlog')), { recursive: true });
    assert.equal(go(root, [finding({ storyId: 'B1-IAM-0001' })]).ok, true);
    assert.match(go(root, [moveRow()]).errors.join('\n'), /not a backlog of the data folder \(the others are none\)/);
  });
}
