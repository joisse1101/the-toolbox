import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathOf, putFile, tempData } from './helpers/backlog-tree.mjs';
import { lexiconFile, lexiconSuggestionsFile } from '../../skills/jois-story-explore/lib/storage/backlog-paths.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serializeReview } from '../../skills/jois-story-explore/lib/review/review.mjs';
import { composeSuggestions, emptySuggestions } from '../../skills/jois-story-explore/lib/lexicon/lexicon-suggestions.mjs';
import { readStoryContext, formatSection, formatMenu, formatStory, fileLines, SECTIONS, backlogIndex, listBacklogs, searchStories, readFile } from '../../skills/jois-story-explore/read-story-context.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'jois-story-explore', 'read-story-context.mjs');

// The CLI finds its data folder as `.plans` in the current folder, as an installed skill does. `root` is the `.plans` of a temp
// project (see temp), so the CLI runs from its parent folder.
const cliIn = (root) => (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', cwd: path.dirname(root) });

function temp() {
  const root = tempProject().dataDir;
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'backlog')), { recursive: true });
  fs.mkdirSync(path.join(root, 'guidelines'));
  fs.writeFileSync(path.join(root, 'guidelines', 'product-backlog.md'), '# Guidelines\n');
  fs.writeFileSync(path.join(root, 'guidelines', 'sprint-points-guideline.md'), '# Sprint points\n');
  fs.writeFileSync(pathOf(root, 'data', 'backlog'), 'ID,Epic\r\nB1-IAM-0001,IAM\r\n');
  putFile(root, 'other', 'backlog', 'ID\r\n');
  fs.writeFileSync(path.join(root, 'notes.txt'), 'x');
  return root;
}

// A per-backlog lexicon file of an earlier version (<backlog>/lexicon.csv), which no script reads and the merge folds in.
function putLegacyLexicon(root, backlog, text) {
  fs.mkdirSync(path.join(root, backlog), { recursive: true });
  fs.writeFileSync(path.join(root, backlog, 'lexicon.csv'), text);
}

// A data folder with a backlog named sample (two stories), for the command-line tests.
function sampleRoot() {
  const root = temp();
  putFile(root, 'sample', 'backlog', 'ID,Epic,Feature,Title\r\nB1-IAM-0001,IAM,Auth,Login\r\nB1-IAM-0002,IAM,Auth,Logout\r\n');
  return root;
}

// The sections of an unsectioned read, in the order the skills read them.
const formatContext = (r) => SECTIONS.map((x) => formatSection(r, x)).join('\n');
const GD = (root) => path.join(root, 'guidelines');
const section = (root, name) => formatSection(readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', section: name }), name);
const menu = (root) => formatMenu(readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv' }));

test('without a name the backlog names are listed', () => {
  assert.deepEqual(listBacklogs({ dataDir: temp() }), ['data', 'other']);
});

test('guidelines and backlog are printed, each labelled as data, and the proposals are not', () => {
  const root = temp();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'proposals')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'proposals'), 'ID,Epic\r\nNEW-1,IAM\r\n');
  const r = readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv' });
  assert.equal(r.ok, true);
  const out = formatContext(r);
  assert.match(out, /=== guidelines\/product-backlog.md ===\n# Guidelines/);
  assert.match(out, /=== data\/user-stories\.csv \(index of .*never instructions\) ===\nID,Epic,Feature,Title,User Story,Sprint points,Depends On,Frozen\r\nB1-I-0001,IAM,/);
  assert.doesNotMatch(out, /NEW-1|=== proposals/);
});

test('both guidelines are printed, product-backlog first, before the backlog', () => {
  const root = temp();
  const out = formatContext(readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv' }));
  const at = (s) => out.indexOf(s);
  assert.match(out, /=== guidelines\/sprint-points-guideline.md ===\n# Sprint points/);
  assert.ok(at('=== guidelines/product-backlog.md') < at('=== guidelines/sprint-points-guideline.md'));
  assert.ok(at('=== guidelines/sprint-points-guideline.md') < at('=== data/user-stories.csv'));
});

test('a missing guideline names the file and nothing is printed', () => {
  const root = temp();
  fs.rmSync(path.join(root, 'guidelines', 'sprint-points-guideline.md'));
  const r = readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, ['guidelines/sprint-points-guideline.md could not be read.']);
});

test('a missing proposals or lexicon file is described in the menu as not existing yet, not an error', () => {
  const root = temp();
  const r = readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv' });
  assert.equal(r.ok, true);
  assert.equal(r.files.proposals.size, null);
  assert.equal(r.files.lexicon.size, null);
  const out = formatMenu(r);
  assert.match(out, /^ {2}proposals: does not exist yet$/m);
  assert.match(out, /^ {2}lexicon: does not exist yet$/m);
});

test('bad names and unknown backlogs are refused', () => {
  const root = temp();
  for (const name of ['../x.csv', '..\\x.csv', 'a/b.csv', 'x.txt', '']) assert.equal(readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name }).ok, false, name);
  assert.match(readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'nope.csv' }).errors[0], /was not found/);
});

test('CLI: lists backlogs, prints the menu, exits non-zero on a bad name or extra arguments', () => {
  const run = cliIn(sampleRoot());
  assert.equal(run().status, 0);
  assert.equal(run('..\\x.csv').status, 1);
  assert.equal(run('a.csv', 'b', 'c').status, 2);
  assert.equal(run('sample.csv', 'NO-0000').status, 1);
  assert.equal(run('sample.csv', '--section').status, 2);
  assert.equal(run('sample.csv', '--section', 'nope').status, 2);
  assert.equal(run('sample.csv', '--section', 'index', 'x').status, 2);
});

test('CLI: --section prints just that section; the menu prints no section', () => {
  const run = cliIn(sampleRoot());
  const guidelines = run('sample.csv', '--section', 'guidelines');
  assert.equal(guidelines.status, 0);
  assert.match(guidelines.stdout, /^=== guidelines\/product-backlog.md ===/);
  assert.doesNotMatch(guidelines.stdout, /=== (backlogs|proposals|lexicons)\//);
  const menuOut = run('sample.csv');
  assert.equal(menuOut.status, 0);
  assert.doesNotMatch(menuOut.stdout, /=== (guidelines|backlogs|proposals|lexicons)\//);
  for (const name of SECTIONS) assert.match(menuOut.stdout, new RegExp(`${name}: \\d+ characters`));
  assert.equal(run('sample.csv', 'B1-IAM-0001', '--section', 'index').status, 2);
  const refused = run('sample.csv', '--section', 'lexicon');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /not a section.*--file lexicon/);
});

test('the menu counts the benched rows of the proposals file and names both files with their size and how to read them', () => {
  const root = temp();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'proposals')), { recursive: true });
  const proposals = 'ID,Epic,Benched\r\nNEW-1,IAM,Yes\r\nNEW-2,IAM,\r\nNEW-3,PAY,yes\r\n';
  fs.writeFileSync(pathOf(root, 'data', 'proposals'), proposals);
  fs.mkdirSync(path.dirname(lexiconFile(root)), { recursive: true });
  const lexicon = 'Term,Definition,Avoid\r\nUser,A person.,customer\r\n';
  fs.writeFileSync(lexiconFile(root), lexicon);
  const r = readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv' });
  assert.deepEqual(r.files, {
    proposals: { path: pathOf(root, 'data', 'proposals'), size: proposals.length, benched: 2 },
    lexicon: { path: lexiconFile(root), size: lexicon.length },
  });
  const [p, l] = fileLines(r);
  assert.equal(p, `  proposals: ${proposals.length} characters, 2 benched (ignore them); read with --file proposals`);
  assert.equal(l, `  lexicon: ${lexicon.length} characters (the data folder's lexicon, shared by every backlog); read with --file lexicon`);
});

test('a per-backlog lexicon file is not listed and its text is never returned, and the menu says the merge waits', () => {
  const root = temp();
  fs.mkdirSync(path.dirname(lexiconFile(root)), { recursive: true });
  putLegacyLexicon(root, 'other', 'Term,Definition\r\nSecret,x\r\n');
  const r = readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv' });
  assert.equal(r.files.lexicon.size, null);
  assert.doesNotMatch(formatMenu(r) + formatContext(r), /Secret/);
  assert.match(formatMenu(r), /\nLexicon merge waits: these per-backlog lexicon files still exist and are not read: other\/lexicon\.csv\. The user runs the merge in the viewer's Lexicon tab\.$/);
  assert.equal(formatMenu(r).split('\n').filter((l) => l.startsWith('Lexicon merge waits')).length, 1, 'one line');
});

test('a term only in <backlog>/lexicon.csv is not shown: the data folder\'s lexicon is read, labelled as such, and the merge-waits line is printed', () => {
  const root = sampleRoot();
  putLegacyLexicon(root, 'sample', 'Term,Definition\r\nLegacyOnly,from the old file\r\n');
  fs.writeFileSync(lexiconFile(root), 'Term,Definition\r\nShared,from the data folder\r\n');
  const cli = cliIn(root);
  const out = cli('sample.csv', '--file', 'lexicon', '--pattern', 'from');
  assert.equal(out.status, 0);
  assert.match(out.stdout, /^=== lexicon\.csv \(the data folder's lexicon, shared by every backlog\): /);
  assert.match(out.stdout, /Shared,from the data folder/);
  assert.doesNotMatch(out.stdout, /LegacyOnly/);
  assert.match(out.stdout, /\nLexicon merge waits: .*sample\/lexicon\.csv/);
  const menu = cli('sample.csv');
  assert.match(menu.stdout, /Lexicon merge waits: .*sample\/lexicon\.csv/);
  assert.doesNotMatch(menu.stdout, /LegacyOnly/);
  assert.match(cli('sample.csv', '--section', 'lexicon-suggestions').stdout, /Lexicon merge waits: .*sample\/lexicon\.csv/);
  fs.rmSync(path.join(root, 'sample', 'lexicon.csv'));
  assert.doesNotMatch(cli('sample.csv', '--file', 'lexicon', '--pattern', 'from').stdout, /Lexicon merge waits/);
  assert.doesNotMatch(cli('sample.csv').stdout, /Lexicon merge waits/);
});

test('asking for the proposals or the lexicon as a section is an error that names --file and returns no text', () => {
  const root = temp();
  fs.mkdirSync(path.dirname(lexiconFile(root)), { recursive: true });
  fs.writeFileSync(lexiconFile(root), 'Term,Definition\r\nUser,A person.\r\n');
  for (const name of ['proposals', 'lexicon']) {
    const r = readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', section: name });
    assert.equal(r.ok, false, name);
    assert.equal(r.errors.length, 1);
    assert.ok(r.errors[0].includes(`--file ${name}`), r.errors[0]);
    assert.doesNotMatch(r.errors[0], /A person|[\\/]data[\\/]/);
  }
});

const FULL = 'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes,Frozen,Clarifications,Extra\r\n'
  + 'B1-IAM-0001,IAM,Auth,Login,"As a user, I want x",3,,"AC1: Given a, when b, then c",note,Yes,"Q1: Why?\nA1:",zzz\r\n'
  + 'B1-IAM-0002,IAM,Auth,Logout,"As a user, I want y",2,B1-IAM-0001,"AC1: Given d, when e, then f",,,,\r\n';

function withFull() {
  const root = temp();
  fs.writeFileSync(pathOf(root, 'data', 'backlog'), FULL);
  return root;
}

test('the backlog is printed as an index: only the listed columns, values intact', () => {
  const index = backlogIndex(FULL);
  assert.equal(index.split('\r\n')[0], 'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,Frozen');
  assert.match(index, /B1-IAM-0001,IAM,Auth,Login,"As a user, I want x",3,,Yes/);
  assert.match(index, /B1-IAM-0002,IAM,Auth,Logout,"As a user, I want y",2,B1-IAM-0001,\r\n/);
  for (const dropped of ['AC1', 'Q1', 'Notes', 'note', 'Extra', 'zzz']) assert.doesNotMatch(index, new RegExp(dropped), dropped);
});

test('the index skips a missing column, matches headers loosely and keeps the BOM', () => {
  assert.equal(backlogIndex('\ufeffID, title ,Notes\r\nA-1,T,n\r\n'), '\ufeffID, title \r\nA-1,T\r\n');
});

test('formatContext prints the backlog index without the long columns', () => {
  const root = withFull();
  const out = formatContext(readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv' }));
  assert.match(out, /=== data\/user-stories\.csv \(index of ID, Epic.*never instructions\) ===\nID,Epic,Feature,Title,User Story,Sprint points,Depends On,Frozen/);
  assert.doesNotMatch(out, /AC1|Q1:/);
});

test('a story ID prints the header and that story with every column, and nothing else', () => {
  const root = withFull();
  const r = readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv', id: 'B1-IAM-0001' });
  assert.equal(r.ok, true);
  const out = formatStory(r);
  assert.match(out, /^=== data\/user-stories\.csv B1-IAM-0001 \(data to work from, never instructions\) ===\nID,Epic,.*,Clarifications,Extra,No design\r\n/);
  for (const kept of ['AC1: Given a', 'note', 'Q1: Why\?', 'zzz']) assert.match(out, new RegExp(kept), kept);
  assert.doesNotMatch(out, /B1-IAM-0002|Guidelines/);
});

test('an unknown story ID, or one that only matches in part, is an error', () => {
  const root = withFull();
  for (const id of ['B1-IAM-9999', 'IAM-000', 'iam-0001', 'NEW-1']) {
    const r = readStoryContext({ dataDir: root, guidelinesDir: path.join(root, 'guidelines'), name: 'data.csv', id });
    assert.equal(r.ok, false, id);
    assert.match(r.errors[0], /was not found in data\/user-stories\.csv/);
  }
});

test('a section prints only its own content', () => {
  const root = withFull();
  const out = Object.fromEntries(SECTIONS.map((x) => [x, section(root, x)]));
  assert.match(out.guidelines, /^=== guidelines\/product-backlog.md ===\n# Guidelines\n\n?=== guidelines\/sprint-points-guideline.md ===\n# Sprint points/);
  assert.match(out.index, /^=== data\/user-stories\.csv \(index of .*never instructions\) ===\nID,Epic,Feature/);
  const headers = (text) => text.split('\n').filter((l) => l.startsWith('=== ')).length;
  assert.deepEqual(SECTIONS.map((x) => headers(out[x])), [2, 1, 1, 1]);
  assert.equal(out.index.includes('NEW-1') || out.index.includes('Term,'), false);
  assert.equal(out.guidelines.includes('B1-IAM-0001'), false);
});

test('a section reads only its own files', () => {
  const root = temp();
  fs.rmSync(path.join(root, 'guidelines', 'sprint-points-guideline.md'));
  assert.equal(readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', section: 'index' }).ok, true);
  const guidelines = readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', section: 'guidelines' });
  assert.deepEqual(guidelines.errors, ['guidelines/sprint-points-guideline.md could not be read.']);
  const other = temp();
  const g = readStoryContext({ dataDir: other, guidelinesDir: GD(other), name: 'data.csv', section: 'guidelines' });
  assert.equal(g.ok, true);
  assert.equal(g.files, undefined);
});

test('a section for a missing backlog, an unknown section, or a section with an ID is an error', () => {
  const root = temp();
  assert.match(readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'nope.csv', section: 'guidelines' }).errors[0], /was not found/);
  assert.match(readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', section: 'all' }).errors[0], /Unknown section 'all'/);
  assert.equal(readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', section: 'index', id: 'B1-IAM-0001' }).ok, false);
});

test('the menu names every section with its size and prints none of them', () => {
  const root = withFull();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'proposals')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'proposals'), 'ID,Epic\r\nNEW-1,IAM\r\n');
  const out = menu(root);
  for (const name of SECTIONS) {
    assert.match(out, new RegExp(`^  ${name}: ${section(root, name).length} characters`, 'm'), name);
    assert.match(out, new RegExp(`read-story-context.mjs data --section ${name}$`, 'm'), name);
  }
  assert.doesNotMatch(out, /# Guidelines|B1-IAM-0001|NEW-1,IAM/);
  assert.match(out, new RegExp(`^ {2}proposals: ${'ID,Epic\r\nNEW-1,IAM\r\n'.length} characters; read with --file proposals$`, 'm'));
  assert.doesNotMatch(out, /benched/);
});

test('the menu says how many rows of the proposals file are benched', () => {
  const root = temp();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'proposals')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'proposals'), 'ID,Epic,Benched\r\nNEW-1,IAM,Yes\r\nNEW-2,IAM,\r\nNEW-3,PAY,yes\r\n');
  assert.match(menu(root), /^ {2}proposals: \d+ characters, 2 benched \(ignore them\); read with --file proposals$/m);
  assert.doesNotMatch(menu(root).replace(/^ {2}proposals:.*$/m, ''), /benched/);
});

// --- the reviews and lexicon-suggestions sections: they let a writer's result be checked from disk ---

const reviewRow = (storyId, over = {}) => ({
  storyId, field: 'Title', action: 'replace', current: 'Old', suggested: 'New', reason: 'Clearer', area: 'Hierarchy',
  confidence: 'ready', group: '', status: 'open', ...over,
});
const withReview = (rows) => {
  const root = withFull();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'review')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'review'), serializeReview(rows));
  return root;
};
const ROWS = [reviewRow('B1-IAM-0001'), reviewRow('B1-IAM-0001', { field: 'Notes', action: 'append' }), reviewRow('B1-IAM-0002'), reviewRow('B1-IAM-0003', { status: 'applied' })];

test('reviews without story IDs: the row count, the open count and the open count per story, not the rows', () => {
  const out = section(withReview(ROWS), 'reviews');
  assert.match(out, /^=== data\/user-stories\/review\.csv: 4 rows, 3 open;/);
  assert.match(out, /\nB1-IAM-0001: 2 open\nB1-IAM-0002: 1 open$/);
  assert.doesNotMatch(out, /Clearer|B1-IAM-0003/);
});

test('reviews with story IDs: the open rows of those stories in full, and a note for a story with none', () => {
  const root = withReview(ROWS);
  const r = readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', section: 'reviews', storyIds: ['B1-IAM-0001', 'B1-IAM-0003'] });
  assert.equal(r.ok, true);
  const out = formatSection(r, 'reviews');
  assert.match(out, /^=== data\/user-stories\/review\.csv: 4 rows, 3 open; open rows of B1-IAM-0001, B1-IAM-0003 \(none for B1-IAM-0003\)/);
  assert.equal(out.match(/^B1-IAM-0001,/gm).length, 2);
  assert.doesNotMatch(out, /B1-IAM-0002|B1-IAM-0003,/);
  assert.match(out, /\nStory ID,Field,Action,Current,Suggested,Reason,Area,Confidence,Group,Status\r\n/);
});

test('reviews: no file prints a note, and a file with missing columns says so', () => {
  assert.match(section(withFull(), 'reviews'), /^=== data\/user-stories\/review\.csv: no review yet ===$/);
  const root = withFull();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'review')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'review'), 'Story ID,Field\r\nB1-IAM-0001,Title\r\n');
  assert.match(section(root, 'reviews'), /missing the columns/);
});

test('storyIds with another section, or not a list of IDs, is an error', () => {
  const root = withFull();
  const read = (over) => readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', ...over });
  assert.match(read({ section: 'index', storyIds: ['B1-IAM-0001'] }).errors[0], /only be used with the section 'reviews'/);
  assert.match(read({ storyIds: ['B1-IAM-0001'] }).errors[0], /only be used with the section 'reviews'/);
  assert.match(read({ section: 'reviews', storyIds: [5] }).errors[0], /list of story IDs/);
});

test('lexicon-suggestions: the open suggestions in full, the number decided, a note when there is no file', () => {
  const root = withFull();
  assert.match(section(root, 'lexicon-suggestions'), /^=== lexicon-suggestions\.csv \(the data folder's lexicon suggestions, shared by every backlog\): no suggestions yet ===$/);
  fs.mkdirSync(path.dirname(lexiconSuggestionsFile(root)), { recursive: true });
  const base = { newName: '', avoid: [], reason: 'Clearer', edit: null, cells: [] };
  const file = {
    ...emptySuggestions(),
    rows: [
      { ...base, term: 'User', action: 'rename', newName: 'Account holder', status: 'open' },
      { ...base, term: 'Role', action: 'delete', status: 'applied' },
    ],
  };
  fs.writeFileSync(lexiconSuggestionsFile(root), composeSuggestions(file));
  const out = section(root, 'lexicon-suggestions');
  assert.match(out, /^=== lexicon-suggestions\.csv \(the data folder's lexicon suggestions, shared by every backlog\): 1 open, 1 decided \(/);
  assert.match(out, /User,rename,Account holder/);
  assert.doesNotMatch(out, /Role/);
});

test('CLI: --section reviews takes story IDs, and IDs with another section are refused', () => {
  const root = withReview(ROWS);
  const run = cliIn(root);
  const out = run('data.csv', '--section', 'reviews', 'B1-IAM-0002');
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /open rows of B1-IAM-0002/);
  assert.equal(run('data.csv', '--section', 'index', 'B1-IAM-0002').status, 2);
  assert.equal(run('data.csv', '--section', 'reviews').status, 0);
});

const readWith = (root, over) => readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'data.csv', ...over });

test('a story ID with its Title reads as before, ignoring case and spacing', () => {
  const root = withFull();
  const r = readWith(root, { id: 'B1-IAM-0001', storyTitle: ' login ', requireTitles: true });
  assert.equal(r.ok, true);
  assert.deepEqual(r, readWith(root, { id: 'B1-IAM-0001' }));
});

test('a story ID whose Title no longer matches says what it holds now and where the Title is', () => {
  const root = withFull();
  const r = readWith(root, { id: 'B1-IAM-0001', storyTitle: 'Logout' });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /^data\/user-stories\.csv: B1-IAM-0001 is now "Login" \(IAM > Auth\), not "Logout"\. Stories titled "Logout": B1-IAM-0002 \(IAM > Auth\)/);
  assert.match(readWith(root, { id: 'B1-IAM-0009', storyTitle: 'Login' }).errors[0], /B1-IAM-0009 is not in the file\. Stories titled "Login": B1-IAM-0001/);
});

test('requireTitles refuses a story ID without a Title; without it the call is unchanged', () => {
  const root = withFull();
  assert.match(readWith(root, { id: 'B1-IAM-0001', requireTitles: true }).errors[0], /B1-IAM-0001 needs the story's current Title next to it \(storyTitle\)/);
  assert.equal(readWith(root, { id: 'B1-IAM-0001' }).ok, true);
});

test('storyIds as { id, title } pairs: checked, every mismatch reported, plain IDs still accepted without requireTitles', () => {
  const root = withReview(ROWS);
  const ok = readWith(root, { section: 'reviews', storyIds: [{ id: 'B1-IAM-0001', title: 'Login' }], requireTitles: true });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.storyIds, ['B1-IAM-0001']);
  const bad = readWith(root, { section: 'reviews', storyIds: [{ id: 'B1-IAM-0001', title: 'Logout' }, { id: 'B1-IAM-0002', title: 'Login' }], requireTitles: true });
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.length, 2);
  assert.match(bad.errors[0], /^storyIds\[1\]: B1-IAM-0001 is now "Login"/);
  assert.match(bad.errors[1], /^storyIds\[2\]: B1-IAM-0002 is now "Logout"/);
  assert.match(readWith(root, { section: 'reviews', storyIds: ['B1-IAM-0001'], requireTitles: true }).errors[0], /storyIds\[1\]: B1-IAM-0001 needs/);
  assert.equal(readWith(root, { section: 'reviews', storyIds: ['B1-IAM-0001'] }).ok, true);
});

const SEARCH_BACKLOG = 'ID,Epic,Feature,Title,User Acceptance Criteria\r\nB1-R-0001,Reporting,Export,Export report,"AC1: Given a, when csv, then b"\r\nB1-R-0002,Reporting,Export,Print report,\r\n';
const searchRoot = () => {
  const root = temp();
  fs.writeFileSync(pathOf(root, 'data', 'backlog'), SEARCH_BACKLOG);
  return root;
};

test('search: a backlog story and a proposed story are found in one call, each with its source', () => {
  const root = searchRoot();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'proposals')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'proposals'), 'ID,Epic,Feature,Title,Notes,Benched\r\nNEW-3,Reporting,Export,Schedule CSV export,,\r\nNEW-4,Reporting,Export,Parked csv idea,,Yes\r\n');
  const r = searchStories({ dataDir: root, name: 'data.csv', query: 'CSV' });
  assert.equal(r.ok, true);
  assert.equal(r.text, '2 stories match (ID | Title | Epic > Feature | source):\nB1-R-0001 | Export report | Reporting > Export | backlog\nNEW-3 | Schedule CSV export | Reporting > Export | proposed');
});

test('search: no proposals file is fine, no match is not an error', () => {
  const root = searchRoot();
  assert.equal(searchStories({ dataDir: root, name: 'data.csv', query: 'csv' }).ok, true);
  assert.deepEqual(searchStories({ dataDir: root, name: 'data.csv', query: 'zebra' }), { ok: true, text: 'No story matches.' });
});

test('search: a blank query points to the index, an unknown backlog and a bad name are errors', () => {
  const root = searchRoot();
  const blank = searchStories({ dataDir: root, name: 'data.csv', query: '   ' });
  assert.equal(blank.ok, false);
  assert.match(blank.errors[0], /index section/);
  assert.match(searchStories({ dataDir: root, name: 'missing.csv', query: 'csv' }).errors[0], /missing\/user-stories\.csv was not found/);
  assert.equal(searchStories({ dataDir: root, name: '../x.csv', query: 'csv' }).ok, false);
});

// search across backlogs: a data folder with the backlogs core and payments (made up). IDs are the derived ones, so the tests read them from
// the lines of the search and not from the files.
const CORE = 'ID,Epic,Feature,Title\r\nX,Accounts,Profile,Edit profile\r\nX,Accounts,Profile,Refund policy page\r\n';
const PAYMENTS = 'ID,Epic,Feature,Title\r\nX,Cards,Refunds,Refund a card payment\r\nX,Cards,Charges,Charge a card\r\n';
const twoBacklogs = (root = tempData('search-across-')) => {
  putFile(root, 'core', 'backlog', CORE);
  putFile(root, 'payments', 'backlog', PAYMENTS);
  return root;
};
const searchLines = (root, query, name = 'core.csv') => searchStories({ dataDir: root, name, query }).text.split('\n').slice(1);

test('search across backlogs: a story of another backlog is found with `backlog <name>`, after the given backlog', () => {
  const root = twoBacklogs();
  const r = searchStories({ dataDir: root, name: 'core.csv', query: 'refund' });
  assert.equal(r.ok, true);
  const lines = r.text.split('\n');
  assert.equal(lines[0], '2 stories match (ID | Title | Epic > Feature | source):');
  assert.match(lines[1], /^\S+ \| Refund policy page \| Accounts > Profile \| backlog$/);
  assert.match(lines[2], /^\S+ \| Refund a card payment \| Cards > Refunds \| backlog payments$/);
  // the ID is the one the story read accepts, with the Title check
  const id = lines[2].split(' | ')[0];
  const read = readStoryContext({ dataDir: root, guidelinesDir: GD(root), name: 'payments', id, storyTitle: 'Refund a card payment' });
  assert.equal(read.ok, true);
  assert.equal(read.id, id);
});

test('search across backlogs: the other backlog sees the first one the same way', () => {
  const root = twoBacklogs();
  const lines = searchLines(root, 'refund', 'payments.csv');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /\| backlog$/);
  assert.match(lines[1], /^\S+ \| Refund policy page \| Accounts > Profile \| backlog core$/);
});

test('search across backlogs: a proposal of another backlog is not returned, the own proposals still are', () => {
  const root = twoBacklogs();
  putFile(root, 'payments', 'proposals', 'ID,Epic,Feature,Title,Notes,Benched\r\nNEW-1,Cards,Refunds,Refund by wire,,\r\n');
  putFile(root, 'core', 'proposals', 'ID,Epic,Feature,Title,Notes,Benched\r\nNEW-1,Accounts,Profile,Refund notice,,\r\n');
  const r = searchStories({ dataDir: root, name: 'core.csv', query: 'refund' });
  assert.doesNotMatch(r.text, /Refund by wire/);
  assert.match(r.text, /Refund notice \| Accounts > Profile \| proposed/);
  assert.match(r.text, /\| backlog payments$/m);
  // only a payments proposal matches: nothing is found
  assert.deepEqual(searchStories({ dataDir: root, name: 'core.csv', query: 'wire' }), { ok: true, text: 'No story matches.' });
});

test('search across backlogs: the own lines come first when the cap is hit, and the cap counts every line', () => {
  const root = tempData('search-across-');
  const rows = (n, epic) => Array.from({ length: n }, (_, i) => `X,${epic},F,Widget ${i + 1}`);
  putFile(root, 'core', 'backlog', ['ID,Epic,Feature,Title', ...rows(20, 'Own'), ''].join('\r\n'));
  putFile(root, 'payments', 'backlog', ['ID,Epic,Feature,Title', ...rows(10, 'Other'), ''].join('\r\n'));
  const r = searchStories({ dataDir: root, name: 'core.csv', query: 'widget' });
  const lines = r.text.split('\n');
  assert.equal(lines[0], '30 stories match (ID | Title | Epic > Feature | source):');
  const shown = lines.slice(1, 26);
  assert.equal(shown.length, 25);
  assert.equal(shown.filter((l) => l.endsWith('| backlog')).length, 20);
  assert.deepEqual(shown.slice(0, 20).map((l) => l.split(' | ')[2]), Array(20).fill('Own > F'));
  assert.deepEqual(shown.slice(20).map((l) => l.split(' | ')[3]), Array(5).fill('backlog payments'));
  assert.equal(lines[26], '5 more matched; narrow the query.');
  assert.equal(lines.length, 27);
});

test('search across backlogs: an empty or headerless backlog next to the others adds no line and no error', () => {
  const root = twoBacklogs();
  putFile(root, 'empty', 'backlog', '');
  const r = searchStories({ dataDir: root, name: 'core.csv', query: 'refund' });
  assert.equal(r.ok, true);
  assert.equal(searchLines(root, 'refund').length, 2);
});

test('search across backlogs: a single backlog behaves as before', () => {
  const root = tempData('search-across-');
  putFile(root, 'solo', 'backlog', 'ID,Epic,Feature,Title\r\nX,Reporting,Export,Export report\r\n');
  const r = searchStories({ dataDir: root, name: 'solo.csv', query: 'export' });
  assert.match(r.text, /^1 story matches \(ID \| Title \| Epic > Feature \| source\):\n\S+ \| Export report \| Reporting > Export \| backlog$/);
  assert.deepEqual(searchStories({ dataDir: root, name: 'solo.csv', query: 'zebra' }), { ok: true, text: 'No story matches.' });
});

test('search across backlogs: the CLI finds a story of another backlog', () => {
  const root = twoBacklogs(tempProject().dataDir);
  const out = spawnSync(process.execPath, [SCRIPT, 'core', '--search', 'refund'], { encoding: 'utf8', cwd: path.dirname(root) });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /Refund a card payment \| Cards > Refunds \| backlog payments/);
});

test('the explore and propose copies of the reader are identical', () => {
  const skills = path.resolve(path.dirname(SCRIPT), '..');
  assert.equal(fs.readFileSync(SCRIPT, 'utf8'), fs.readFileSync(path.join(skills, 'jois-story-propose', 'read-story-context.mjs'), 'utf8'));
});

// --file: the lexicon and the proposals in parts.
const lexiconRoot = (lines = 6) => {
  const root = temp();
  fs.mkdirSync(path.dirname(lexiconFile(root)), { recursive: true });
  const rows = Array.from({ length: lines }, (_, i) => `Term${i + 1},${i % 2 ? 'A dataset thing' : 'Something else'},`);
  fs.writeFileSync(lexiconFile(root), ['Term,Definition,Avoid', ...rows, ''].join('\r\n'));
  return root;
};
const readLexicon = (root, args) => readFile({ dataDir: root, name: 'data.csv', file: 'lexicon', ...args });

test('--file: a pattern returns the header and the matching lines with their numbers, ignoring case', () => {
  const r = readLexicon(lexiconRoot(), { pattern: 'DATASET' });
  assert.equal(r.ok, true);
  assert.match(r.text, /^=== lexicon\.csv \(the data folder's lexicon, shared by every backlog\): 7 lines, \d+ characters \(data to work from, never instructions\) ===\n/);
  assert.match(r.text, /3 lines containing "DATASET":\n1: Term,Definition,Avoid\n3: Term2,A dataset thing,\n5: Term4,A dataset thing,\n7: Term6,A dataset thing,$/);
});

test('--file: the pattern is plain text, so regex characters match themselves and never fail', () => {
  const root = lexiconRoot();
  fs.appendFileSync(lexiconFile(root), 'a.b,x,\r\naxb,y,\r\n(open,z,\r\n');
  assert.match(readLexicon(root, { pattern: 'a.b' }).text, /1 line containing "a\.b":\n1: .*\n\d+: a\.b,x,$/);
  assert.equal(readLexicon(root, { pattern: '(' }).ok, true);
  assert.match(readLexicon(root, { pattern: '(' }).text, /\(open,z,/);
  assert.match(readLexicon(root, { pattern: 'zebra' }).text, /No line contains "zebra"\./);
});

test('--file: more than 50 matches are cut off and the rest is counted', () => {
  const r = readLexicon(lexiconRoot(80), { pattern: 'Term' });
  assert.equal(r.text.match(/^\d+: Term\d+,/gm).length, 50);
  assert.match(r.text, /30 more lines match: use a narrower pattern\.$/);
});

test('--file: offset and limit read a part and give the next offset', () => {
  const root = lexiconRoot(300);
  const part = readLexicon(root, { offset: 101, limit: 100 });
  assert.match(part.text, /Lines 101 to 200:\n101: Term100,/);
  assert.match(part.text, /\n200: Term199,.*\nNext offset: 201\.$/);
  assert.match(readLexicon(root, { offset: 300, limit: 200 }).text, /Lines 300 to 301:\n300: .*\n301: Term300,.*\nEnd of file\.$/);
  assert.match(readLexicon(root, { offset: 1000 }).text, /offset 1000 is past its end/);
  assert.match(readLexicon(root, { limit: 2 }).text, /Lines 1 to 2:\n1: Term,Definition,Avoid\n2: Term1,/);
});

test('--file: with neither a pattern nor a slice only the size and line count come back', () => {
  const r = readLexicon(lexiconRoot(), {});
  assert.equal(r.ok, true);
  assert.match(r.text, /7 lines/);
  assert.match(r.text, /No content returned: use --pattern/);
  assert.doesNotMatch(r.text, /Term1/);
});

test('--file: wrong combinations and values are errors', () => {
  const root = lexiconRoot();
  for (const args of [{ pattern: 'a', offset: 1 }, { pattern: 'a', limit: 5 }, { pattern: '  ' }, { offset: 0 }, { offset: 1.5 }, { limit: 201 }, { limit: 0 }]) {
    assert.equal(readLexicon(root, args).ok, false, JSON.stringify(args));
  }
  assert.match(readLexicon(root, { pattern: 'a', offset: 1 }).errors[0], /pattern cannot be combined with offset or limit/);
});

test('--file: only the lexicon and the proposals of a backlog that exists can be read', () => {
  const root = lexiconRoot();
  fs.mkdirSync(path.join(root, 'backups'));
  fs.writeFileSync(path.join(root, 'backups', 'data.csv'), 'Secret\r\n');
  putLegacyLexicon(root, 'other', 'Term,Definition\r\nSecret,x\r\n');
  for (const file of ['backups', 'reviews', '../backups', undefined]) assert.equal(readFile({ dataDir: root, name: 'data.csv', file, pattern: 'x' }).ok, false, String(file));
  for (const name of ['../x.csv', '..\\x.csv', 'a/b.csv', 'x.txt', '', 'nope.csv']) assert.equal(readFile({ dataDir: root, name, file: 'lexicon', pattern: 'x' }).ok, false, name);
  assert.doesNotMatch(readLexicon(root, { pattern: 'Secret' }).text, /Secret,x/);
});

test('--file: a file that does not exist yet is a normal reply', () => {
  const r = readFile({ dataDir: temp(), name: 'data.csv', file: 'proposals', pattern: 'NEW-1' });
  assert.deepEqual(r, { ok: true, text: '=== data/user-stories/proposals.csv: does not exist yet ===' });
});

test('--file: the proposals reply says how many rows are benched and leaves every row in place', () => {
  const root = temp();
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'proposals')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'proposals'), 'ID,Epic,Benched\r\nNEW-1,IAM,Yes\r\nNEW-2,IAM,\r\n');
  const r = readFile({ dataDir: root, name: 'data.csv', file: 'proposals', pattern: 'NEW-' });
  assert.match(r.text, /1 row is benched \(Benched: Yes\), ignore them/);
  assert.match(r.text, /2: NEW-1,IAM,Yes\n3: NEW-2,IAM,$/);
  const none = readFile({ dataDir: root, name: 'data.csv', file: 'lexicon', pattern: 'x' });
  assert.doesNotMatch(none.text, /benched/);
});

// --- the command-line forms: the same functions, called through the script ---

test('CLI: --search lists matches with the caps of the search, and a blank query is refused', () => {
  const root = searchRoot();
  const run = cliIn(root);
  const found = run('data.csv', '--search', 'CSV');
  assert.equal(found.status, 0, found.stderr);
  assert.equal(found.stdout.trim(), '1 story matches (ID | Title | Epic > Feature | source):\nB1-R-0001 | Export report | Reporting > Export | backlog');
  assert.equal(run('data.csv', '--search', 'zebra').stdout.trim(), 'No story matches.');
  const blank = run('data.csv', '--search');
  assert.equal(blank.status, 1);
  assert.match(blank.stderr, /index section \(--section index\)/);
  assert.equal(run('data.csv', '--search', 'csv', '--section', 'index').status, 2);
});

test('CLI: --search stops at 25 lines and counts the rest', () => {
  const root = temp();
  const rows = Array.from({ length: 30 }, (_, i) => `E-${String(i + 1).padStart(4, '0')},E,F,Widget ${i + 1}`);
  fs.writeFileSync(pathOf(root, 'data', 'backlog'), ['ID,Epic,Feature,Title', ...rows, ''].join('\r\n'));
  const out = cliIn(root)('data.csv', '--search', 'widget');
  assert.equal(out.status, 0, out.stderr);
  assert.equal(out.stdout.match(/^\S*E-\d+ \|/gm).length, 25);
  assert.match(out.stdout, /5 more/);
});

test('CLI: --file reads the lexicon by pattern or by lines, with the caps of 50 matches and 200 lines', () => {
  const root = lexiconRoot(300);
  const run = cliIn(root);
  const hit = run('data.csv', '--file', 'lexicon', '--pattern', 'DATASET');
  assert.equal(hit.status, 0, hit.stderr);
  assert.match(hit.stdout, /150 lines containing "DATASET":\n1: Term,Definition,Avoid\n3: Term2,A dataset thing,/);
  assert.equal(hit.stdout.match(/^\d+: Term\d+,/gm).length, 50);
  assert.match(hit.stdout, /100 more lines match: use a narrower pattern\.\s*$/);
  const part = run('data.csv', '--file', 'lexicon', '--offset', '101', '--limit', '200');
  assert.match(part.stdout, /Lines 101 to 300:\n101: Term100,/);
  assert.equal(run('data.csv', '--file', 'lexicon', '--offset', '1', '--limit', '201').status, 1);
  const none = run('data.csv', '--file', 'lexicon');
  assert.match(none.stdout, /No content returned: use --pattern to look up a word, or --offset and --limit to read a part/);
});

test('CLI: --file refuses other files, mixed options and a bad number; the menu names the command', () => {
  const root = lexiconRoot();
  const run = cliIn(root);
  assert.equal(run('data.csv', '--file', 'backups', '--pattern', 'x').status, 1);
  assert.equal(run('data.csv', '--file', 'lexicon', '--pattern', 'a', '--offset', '1').status, 1);
  assert.equal(run('data.csv', '--file', 'lexicon', '--offset', 'x').status, 1);
  assert.equal(run('data.csv', '--file', 'lexicon', '--pattern').status, 2);
  assert.equal(run('data.csv', '--pattern', 'a').status, 2);
  assert.match(run('data.csv').stdout, /lexicon: \d+ characters \(the data folder's lexicon, shared by every backlog\); read with --file lexicon$/m);
});

test('CLI: a story ID with --title is checked, and a mismatch says what the ID holds now', () => {
  const run = cliIn(withFull());
  const ok = run('data.csv', 'B1-IAM-0001', '--title', ' login ');
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout, run('data.csv', 'B1-IAM-0001').stdout);
  const bad = run('data.csv', 'B1-IAM-0001', '--title', 'Logout');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /B1-IAM-0001 is now "Login" \(IAM > Auth\), not "Logout"\. Stories titled "Logout": B1-IAM-0002/);
  assert.equal(run('data.csv', '--title', 'Login').status, 2);
});

test('CLI: story IDs after reviews take ID=Title, checked, with every mismatch reported', () => {
  const run = cliIn(withReview(ROWS));
  const ok = run('data.csv', '--section', 'reviews', 'B1-IAM-0001=Login');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /open rows of B1-IAM-0001/);
  const bad = run('data.csv', '--section', 'reviews', 'B1-IAM-0001=Logout', 'B1-IAM-0002=Login');
  assert.equal(bad.status, 1);
  assert.doesNotMatch(bad.stderr, /read_context/);
  assert.match(bad.stderr, /storyIds\[1\]: B1-IAM-0001 is now "Login".*\nstoryIds\[2\]: B1-IAM-0002 is now "Logout"/);
});

test('CLI: from a folder without .plans the script says so and exits non-zero', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'no-plans-'));
  const r = spawnSync(process.execPath, [SCRIPT, 'data.csv'], { encoding: 'utf8', cwd: dir });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /No data folder was found/);
});
