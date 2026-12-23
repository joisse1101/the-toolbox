import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { planSkillCopy } from './helpers/plan-skill.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { DRAFT, SLICE_JSON, fixtureText, putDraft, draftProject, runScript, snapshot } from './helpers/draft-folder.mjs';

// read-diagrams.mjs --compare <folder> says whether the stored slice equals a draft folder, without printing either text.
const plan = planSkillCopy();
const CURRENT = 'T-streaks-current-count';
const BEST = 'T-streaks-best-count';
const DOCUMENT_TEXT = /A person opens|returning person|classDiagram|sequenceDiagram|Verify:|Satisfies:|habit checked off/;

// A project whose slice has been written from its draft folder.
function writtenProject() {
  const p = draftProject();
  const wrote = runScript(plan, p.projectDir, 'write-diagram.mjs', ['sample', '--draft', DRAFT]);
  assert.equal(wrote.status, 0, wrote.stderr);
  return p;
}
const compare = (p, { slice = 'streaks', folder = DRAFT } = {}) => runScript(plan, p.projectDir, 'read-diagrams.mjs', ['sample', '--slice', slice, '--compare', folder]);
const edit = (file, change) => fs.writeFileSync(file, change(fs.readFileSync(file, 'utf8')));

test('reports a match, the staleness line and the task count, and prints no document text', () => {
  const p = writtenProject();

  const r = compare(p);

  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^streaks \| Feature: Habit tracking > Streaks \| 2 stories \| up to date$/m);
  assert.match(r.stdout, /^compare: match$/m);
  assert.match(r.stdout, /^tasks: 0 of 2 done$/m);
  assert.doesNotMatch(r.stdout, DOCUMENT_TEXT);
});

test('matches when only the line endings, the generated story list and carried ticks differ', () => {
  const p = writtenProject();
  edit(path.join(p.sliceDir, 'tasks.md'), (t) => t.replace(`- [ ] ${CURRENT}`, `- [x] ${CURRENT}`));
  edit(path.join(p.draftDir, 'UC-streaks.md'), (t) => t.replace('- H1-HT-0001 See the current streak', '- invented').replace(/\n/g, '\r\n'));

  const r = compare(p);

  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^compare: match$/m);
  assert.match(r.stdout, /^tasks: 1 of 2 done$/m);
});

test('names the file and the "##" section of a changed section, without its text', () => {
  const p = writtenProject();
  edit(path.join(p.draftDir, 'UC-streaks.md'), (t) => t.replace('A person opens', 'A returning person opens').replace('STORE-->>SVC: 2.10 ok', 'STORE-->>SVC: 2.10 stored'));

  const r = compare(p);

  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /compare: differs\n {2}UC-streaks\.md: ## Description\n {2}UC-streaks\.md: ## Sequence diagrams\ntasks:/);
  assert.doesNotMatch(r.stdout, DOCUMENT_TEXT);
});

test('names the task id of a changed task and of a task only one side holds', () => {
  const p = writtenProject();
  edit(path.join(p.draftDir, 'tasks.md'), (t) => `${t.replace('see a streak of 3', 'see a streak of three')}- [ ] T-streaks-extra Another task\n`);

  const r = compare(p);

  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, new RegExp(`compare: differs\\n {2}tasks\\.md: task ${CURRENT}\\n {2}tasks\\.md: task T-streaks-extra\\ntasks:`));
  assert.doesNotMatch(r.stdout, new RegExp(`task ${BEST}|Another task`));
  assert.doesNotMatch(r.stdout, DOCUMENT_TEXT);
});

test('says STALE when a story was reworded since the slice was drawn', () => {
  const p = writtenProject();
  edit(path.join(p.dataDir, 'sample', 'user-stories.csv'), (t) => t.replace('then it shows a best streak of 5', 'then it shows a longest run of 5'));

  const r = compare(p);

  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\| STALE$/m);
  assert.match(r.stdout, /^ {2}changed: "See the best streak" was reworded/m);
});

test('prints the canvases and copies of the Design lines', () => {
  const p = writtenProject();
  const withDesign = (t) => t.replace(/(Satisfies: AC-streaks-current .*\n)/, '$1  Design: habits-pages#artboard-streaks-list\n');
  for (const file of [path.join(p.sliceDir, 'tasks.md'), path.join(p.draftDir, 'tasks.md')]) edit(file, withDesign);

  const r = compare(p);

  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /compare: match\ncanvases:\n {2}habits-pages -> unresolved on this machine\ncopies:\n {2}streaks-list -> no copy\ntasks: 0 of 2 done/);
});

test('refuses a draft folder outside the current folder and leaves the slice as it is', () => {
  const p = writtenProject();
  const outside = putDraft(path.join(tempProject().cwd, 'draft'));
  const before = snapshot(p.sliceDir);

  const r = compare(p, { folder: outside });

  assert.equal(r.status, 1);
  assert.match(r.stderr, /outside the current folder/);
  assert.equal(r.stdout, '');
  assert.deepEqual(snapshot(p.sliceDir), before);
});

test('refuses a draft of another slice name', () => {
  const p = writtenProject();
  putDraft(p.draftDir, { sliceJson: { ...SLICE_JSON, slice: 'other' }, files: [{ name: 'UC-other.md', content: fixtureText('UC-streaks.md') }, { name: 'tasks.md', content: fixtureText('tasks.md') }] });

  const r = compare(p);

  assert.equal(r.status, 1);
  assert.match(r.stderr, /holds the slice "other", not "streaks"/);
});

test('needs --slice with --compare', () => {
  const p = writtenProject();

  const r = runScript(plan, p.projectDir, 'read-diagrams.mjs', ['sample', '--compare', DRAFT]);

  assert.equal(r.status, 2);
  assert.match(r.stderr, /Usage: .*--compare <folder>/);
});
