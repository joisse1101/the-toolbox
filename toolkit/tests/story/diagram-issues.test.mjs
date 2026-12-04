import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadBacklog } from '../../skills/jois-story-plan/lib/backlog/model.mjs';
import { buildSource, compareSource, issuesOf } from '../../skills/jois-story-plan/diagrams/source.js';
import { sampleTree, pathOf, slicesPath } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { planSkillCopy } from './helpers/plan-skill.mjs';

// The source issues of a story: `Source issue: <url>` lines of its Notes, kept in source.json by the slice writer and refreshed by the read script.
const plan = planSkillCopy();
const { readDiagrams, formatDiagrams } = await plan.load('read-diagrams.mjs');
const { checkDiagram, writeDiagram } = await plan.load('write-diagram.mjs');

const HEADER = 'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes,Frozen,Clarifications';
const row = (title, notes = '') => `,Identity,Sign in,${title},"As a member, I want ${title}, so that it works.",3,,"AC1: Given a, when b, then c.","${notes}",,`;
const load = (...rows) => loadBacklog([HEADER, ...rows].join('\n'), { initials: 'B1' }).stories;
const SCOPE = { type: 'feature', epic: 'Identity', feature: 'Sign in' };
const U1 = 'https://github.com/acme/app/issues/1';
const U2 = 'https://gitlab.com/acme/app/-/issues/2';
const OLD_NONE = '{"id":"B1-I-0001","title":"Sign in with email","hash":"HASH","epic":"Identity","feature":"Sign in"}';

test('a story with one source issue gets issues with that URL, last in the entry', () => {
  const source = buildSource(load(row('Sign in with email', `Source issue: ${U1}`)), SCOPE);
  assert.deepEqual(source.stories[0].issues, [U1]);
  assert.deepEqual(Object.keys(source.stories[0]), ['id', 'title', 'hash', 'epic', 'feature', 'issues']);
});

test('a story with two source issues keeps their order and drops repeats, blank URLs and other lines', () => {
  const notes = `Remember the proxy.\nSource issue: ${U2}\n  Source issue:   ${U1}  \nSource issue: ${U2}\nSource issue:`;
  const [story] = load(row('Sign in with email', notes));
  assert.deepEqual(issuesOf(story), [U2, U1]);
  assert.deepEqual(buildSource([story], SCOPE).stories[0].issues, [U2, U1]);
});

test('a story with no source issue has no issues key, and its entry is the old bytes', () => {
  for (const notes of ['', 'A plain note', 'see Source issue: later']) {
    const stories = load(row('Sign in with email', notes));
    const entry = buildSource(stories, SCOPE).stories[0];
    assert.equal('issues' in entry, false);
    assert.equal(JSON.stringify(entry), OLD_NONE.replace('HASH', entry.hash));
  }
});

test('compare: a line added after planning is added to issues, reported, and never stale', () => {
  const source = buildSource(load(row('Sign in with email')), SCOPE);
  const r = compareSource(source, load(row('Sign in with email', `Source issue: ${U1}`)));
  assert.deepEqual(r.source.stories[0].issues, [U1]);
  assert.deepEqual(r.issuesChanged, [{ title: 'Sign in with email', from: [], to: [U1] }]);
  assert.equal(r.stale, false);
  assert.deepEqual(r.healed, []);
});

test('compare: a line removed drops the key, reported, never stale; unchanged issues report nothing', () => {
  const source = buildSource(load(row('Sign in with email', `Source issue: ${U1}`)), SCOPE);
  const gone = compareSource(source, load(row('Sign in with email')));
  assert.equal('issues' in gone.source.stories[0], false);
  assert.deepEqual(gone.issuesChanged, [{ title: 'Sign in with email', from: [U1], to: [] }]);
  assert.equal(gone.stale, false);
  assert.deepEqual(compareSource(source, load(row('Sign in with email', `Source issue: ${U1}`))).issuesChanged, []);
});

test('compare: a renumber keeps issues, and refreshes them in the same pass', () => {
  const source = buildSource(load(row('Sign in with email', `Source issue: ${U1}`), row('Reset a password', `Source issue: ${U1}`)), SCOPE);
  const shifted = load(row('Verify the email'), row('Sign in with email', `Source issue: ${U1}`), row('Reset a password', `Source issue: ${U2}`));
  const r = compareSource(source, shifted);
  assert.deepEqual(r.healed.map((h) => h.to), ['B1-I-0002', 'B1-I-0003']);
  assert.deepEqual(r.source.stories.map((s) => [s.id, s.issues]), [['B1-I-0002', [U1]], ['B1-I-0003', [U2]]]);
  assert.deepEqual(r.issuesChanged.map((c) => c.title), ['Reset a password']);
});

// ---- the scripts ----

const setup = () => sampleTree({ withSlice: true, into: tempProject().dataDir });
const sliceDir = (root) => path.join(slicesPath(root, 'sample'), 'streaks');
const csvPath = (root) => pathOf(root, 'sample', 'backlog');
const editCsv = (root, edit) => fs.writeFileSync(csvPath(root), edit(fs.readFileSync(csvPath(root), 'utf8')));
const NOTE_AT = 'then it shows a streak of 3.",,,';
const addNote = (root, url) => editCsv(root, (t) => t.replace(NOTE_AT, `then it shows a streak of 3.","Source issue: ${url}",,`));
const sourceOf = (root) => JSON.parse(fs.readFileSync(path.join(sliceDir(root), 'source.json'), 'utf8'));

test('read: a Notes line added after planning is written to source.json and reported; the slice stays up to date', () => {
  const root = setup();
  addNote(root, U1);
  const before = fs.readFileSync(path.join(sliceDir(root), 'UC-streaks.md'), 'utf8');
  const r = readDiagrams({ dataDir: root, name: 'sample', slice: 'streaks' });
  assert.equal(r.slices[0].stale, false);
  assert.deepEqual(sourceOf(root).stories[0].issues, [U1]);
  assert.equal(fs.readFileSync(path.join(sliceDir(root), 'UC-streaks.md'), 'utf8'), before);
  assert.match(formatDiagrams(r), /issues: "See the current streak" now https:\/\/github\.com\/acme\/app\/issues\/1 \(was none\)/);
  assert.match(formatDiagrams(r), /up to date/);
  const again = readDiagrams({ dataDir: root, name: 'sample', slice: 'streaks' });
  assert.doesNotMatch(formatDiagrams(again), /issues:/);
});

test('read: a Notes line removed after planning drops issues from source.json', () => {
  const root = setup();
  addNote(root, U1);
  readDiagrams({ dataDir: root, name: 'sample', slice: 'streaks' });
  editCsv(root, (t) => t.replace(`"Source issue: ${U1}"`, ''));
  const r = readDiagrams({ dataDir: root, name: 'sample', slice: 'streaks' });
  assert.equal('issues' in sourceOf(root).stories[0], false);
  assert.match(formatDiagrams(r), /issues: "See the current streak" now has no source issue \(was https:\/\/github\.com/);
  assert.equal(r.slices[0].stale, false);
});

test('read: a renumber keeps issues in source.json', () => {
  const root = setup();
  addNote(root, U1);
  readDiagrams({ dataDir: root, name: 'sample', slice: 'streaks' });
  editCsv(root, (t) => t.replace('H1-HT-0002,Habit tracking,Streaks,See the best streak', ',Habit tracking,Streaks,Name a habit,"As a person building habits, I want to name a habit, so that I know it.",2,Low,,"AC1: Given a, when b, then c.",,,\nH1-HT-0002,Habit tracking,Streaks,See the best streak'));
  readDiagrams({ dataDir: root, name: 'sample', slice: 'streaks' });
  const [a, b] = sourceOf(root).stories;
  assert.deepEqual(a.issues, [U1]);
  assert.equal(b.id, 'H1-HT-0003');
  assert.equal('issues' in b, false);
});

test('write: an issues key at the top or on a story is refused, nothing is written, and the message says it reads the backlog', async () => {
  const root = tempProject().dataDir;
  sampleTree({ into: root });
  const files = [];
  const pairs = [{ id: 'H1-HT-0001', title: 'See the current streak' }, { id: 'H1-HT-0002', title: 'See the best streak' }];
  const scope = { type: 'feature', epic: 'Habit tracking', feature: 'Streaks' };
  const base = { dataDir: root, name: 'sample', slice: 'streaks', scope, stories: pairs, files };
  const variants = [{ ...base, issues: [U1] }, { ...base, stories: [{ ...pairs[0], issues: [U1] }, pairs[1]] }];
  for (const run of [writeDiagram, checkDiagram]) {
    for (const v of variants) {
      const r = await run(v);
      assert.equal(r.ok, false);
      assert.match((r.errors ?? [r.text]).join('\n'), /issues key.*reads the source issues of each story from the Notes of the backlog/);
    }
  }
  assert.equal(fs.existsSync(slicesPath(root, 'sample')), false);
});
