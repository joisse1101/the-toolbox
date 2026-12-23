import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sampleTree, slicesPath } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { planSkillCopy } from './helpers/plan-skill.mjs';
import { SCOPE, PAIRS, fixtureFiles, fixtureText, draftProject, runScript, snapshot } from './helpers/draft-folder.mjs';
import { readDependsOn } from '../../skills/jois-story-plan/diagrams/document.js';

// The scripts run from a temp copy of the skill folder that has the Mermaid packages (see helpers/plan-skill.mjs).
const plan = planSkillCopy();
const { checkDiagram, writeDiagram } = await plan.load('write-diagram.mjs');
const { readDiagrams, formatDiagrams } = await plan.load('read-diagrams.mjs');

const withLine = (document, line) => document.replace('**Stories**', `${line}\n\n**Stories**`);
const filesWith = (line) => fixtureFiles().map((f) => (f.name === 'UC-streaks.md' ? { name: f.name, content: withLine(f.content, line) } : f));

// Another slice of the data folder: its document holds only a header, or it is archived and has no document. A moved one
// sits in slices/archived/.
function putSlice(dataDir, backlog, slice, { line, archived = false, moved = false } = {}) {
  const dir = path.join(slicesPath(dataDir, backlog), ...(moved ? ['archived'] : []), slice);
  fs.mkdirSync(dir, { recursive: true });
  if (archived) fs.writeFileSync(path.join(dir, 'ARCHIVED.md'), '# Archived\n');
  else fs.writeFileSync(path.join(dir, `UC-${slice}.md`), `# UC-${slice}\n\n${line ? `${line}\n\n` : ''}## Description\nMock.\n`);
}

const setup = () => sampleTree({ into: tempProject().dataDir });
const otherBacklog = (dataDir) => fs.cpSync(path.join(dataDir, 'sample'), path.join(dataDir, 'mock-billing'), { recursive: true });
const input = (dataDir, line) => ({ dataDir, name: 'sample', slice: 'streaks', scope: SCOPE, stories: PAIRS, files: line === undefined ? fixtureFiles() : filesWith(line) });
const streaksDir = (dataDir) => path.join(slicesPath(dataDir, 'sample'), 'streaks');

async function assertRefused(dataDir, line, message) {
  const r = await writeDiagram(input(dataDir, line));
  assert.equal(r.ok, false);
  assert.match(r.errors.join('\n'), message);
  assert.equal(fs.existsSync(streaksDir(dataDir)), false, 'nothing is written');
}

test('readDependsOn: null without the line, empty for none, else the names', () => {
  assert.equal(readDependsOn('# UC-a\n\n## Description\n'), null);
  assert.deepEqual(readDependsOn('# UC-a\n\nDepends on: none\n'), []);
  assert.deepEqual(readDependsOn('# UC-a\r\n\r\nDepends on: accounts, mock-billing/invoices\r\n'), ['accounts', 'mock-billing/invoices']);
});

test('readDependsOn: a line after the first section is not the header line', () => {
  assert.equal(readDependsOn('# UC-a\n\n## Description\nDepends on: accounts\n'), null);
});

test('write: "Depends on: none" is accepted and kept in the document', async () => {
  const dataDir = setup();
  const r = await writeDiagram(input(dataDir, 'Depends on: none'));
  assert.equal(r.ok, true, r.errors?.join('\n'));
  assert.deepEqual(readDependsOn(fs.readFileSync(path.join(streaksDir(dataDir), 'UC-streaks.md'), 'utf8')), []);
});

test('write: a slice of the same backlog and one of another backlog are accepted', async () => {
  const dataDir = setup();
  otherBacklog(dataDir);
  putSlice(dataDir, 'sample', 'accounts');
  putSlice(dataDir, 'mock-billing', 'invoices', { line: 'Depends on: none' });
  const r = await writeDiagram(input(dataDir, 'Depends on: accounts, mock-billing/invoices'));
  assert.equal(r.ok, true, r.errors?.join('\n'));
});

test('write: an archived slice without its document counts as a slice', async () => {
  const dataDir = setup();
  putSlice(dataDir, 'sample', 'accounts', { archived: true });
  const r = await checkDiagram(input(dataDir, 'Depends on: accounts'));
  assert.equal(r.ok, true, r.errors?.join('\n'));
});

test('write: a moved slice of this backlog and one of another count as slices', async () => {
  const dataDir = setup();
  otherBacklog(dataDir);
  putSlice(dataDir, 'sample', 'accounts', { archived: true, moved: true });
  putSlice(dataDir, 'mock-billing', 'invoices', { archived: true, moved: true });
  const r = await writeDiagram(input(dataDir, 'Depends on: accounts, mock-billing/invoices'));
  assert.equal(r.ok, true, r.errors?.join('\n'));
});

test('write: "archived" is no slice that a line can name', async () => {
  const dataDir = setup();
  putSlice(dataDir, 'sample', 'accounts', { archived: true, moved: true });
  await assertRefused(dataDir, 'Depends on: archived', /names "archived", which is not a slice/);
});

test('write: a named slice with two copies is still a known name', async () => {
  const dataDir = setup();
  putSlice(dataDir, 'sample', 'accounts', { archived: true });
  putSlice(dataDir, 'sample', 'accounts', { archived: true, moved: true });
  const r = await checkDiagram(input(dataDir, 'Depends on: accounts'));
  assert.equal(r.ok, true, r.errors?.join('\n'));
});

test('write: an unknown slice is refused and named', async () => {
  await assertRefused(setup(), 'Depends on: acounts', /names "acounts", which is not a slice/);
});

test('write: a bare name does not reach a slice of another backlog', async () => {
  const dataDir = setup();
  otherBacklog(dataDir);
  putSlice(dataDir, 'mock-billing', 'invoices');
  await assertRefused(dataDir, 'Depends on: invoices', /names "invoices", which is not a slice/);
});

test('write: a slice that names itself is refused, bare or with its backlog', async () => {
  await assertRefused(setup(), 'Depends on: streaks', /names the slice itself, "streaks"/);
  await assertRefused(setup(), 'Depends on: sample/streaks', /names the slice itself, "sample\/streaks"/);
});

test('write: a cycle of two slices is refused and names both', async () => {
  const dataDir = setup();
  putSlice(dataDir, 'sample', 'accounts', { line: 'Depends on: streaks' });
  await assertRefused(dataDir, 'Depends on: accounts', /makes a cycle: streaks needs accounts needs streaks/);
});

test('write: a cycle through another backlog is refused', async () => {
  const dataDir = setup();
  otherBacklog(dataDir);
  putSlice(dataDir, 'mock-billing', 'invoices', { line: 'Depends on: sample/streaks' });
  await assertRefused(dataDir, 'Depends on: mock-billing/invoices', /makes a cycle: streaks needs mock-billing\/invoices needs streaks/);
});

test('write: an empty name and a second line are refused', async () => {
  await assertRefused(setup(), 'Depends on:', /has an empty name/);
  await assertRefused(setup(), 'Depends on: none\nDepends on: none', /a second "Depends on:" line/);
});

test('draft folder: the line is checked against the slices of the data folder', () => {
  const content = withLine(fixtureText('UC-streaks.md'), 'Depends on: acounts');
  const files = fixtureFiles().map((f) => (f.name === 'UC-streaks.md' ? { name: f.name, content } : f));
  const { projectDir, sliceRoot } = draftProject({ files });
  const run = runScript(plan, projectDir, 'write-diagram.mjs', ['sample', '--draft', path.join('.scratch', 'plan', 'sample', 'streaks')]);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /names "acounts"/);
  assert.equal(fs.existsSync(sliceRoot), false);
});

test('read: a slice written without the line is current, and nothing is changed', async () => {
  const dataDir = sampleTree({ withSlice: true, into: tempProject().dataDir });
  const before = snapshot(streaksDir(dataDir));
  assert.equal(readDependsOn(before['UC-streaks.md']), null);
  const read = readDiagrams({ dataDir, name: 'sample' });
  assert.deepEqual(read.slices.map((s) => [s.slice, s.stale]), [['streaks', false]]);
  assert.match(formatDiagrams(read), /up to date/);
  assert.deepEqual(snapshot(streaksDir(dataDir)), before);
  const checked = await checkDiagram(input(dataDir));
  assert.equal(checked.ok, true, checked.errors?.join('\n'));
});
