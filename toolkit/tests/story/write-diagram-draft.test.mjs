import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { planSkillCopy } from './helpers/plan-skill.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { DRAFT, SLICE_JSON, fixtureFiles, putDraft, draftProject, runScript, snapshot } from './helpers/draft-folder.mjs';

// write-diagram.mjs --draft <folder> takes slice.json, UC-<slice>.md and tasks.md in place of the JSON on standard input.
const plan = planSkillCopy();
const write = (p, args, input) => runScript(plan, p.projectDir, 'write-diagram.mjs', ['sample', ...args], input);
const stdinBody = () => JSON.stringify({ ...SLICE_JSON, files: fixtureFiles() });
// source.json carries the time of the first write, the one byte that may differ between two writes.
const withoutTime = (files) => ({ ...files, 'source.json': { ...JSON.parse(files['source.json']), drawnAt: null } });

test('writes the same files from a draft folder as from standard input', () => {
  const fromFolder = draftProject();
  const fromStdin = draftProject();

  const folderRun = write(fromFolder, ['--draft', DRAFT]);
  const stdinRun = write(fromStdin, [], stdinBody());

  assert.equal(folderRun.status, 0, folderRun.stderr);
  assert.equal(stdinRun.status, 0, stdinRun.stderr);
  assert.equal(folderRun.stdout, stdinRun.stdout);
  assert.deepEqual(withoutTime(snapshot(fromFolder.sliceDir)), withoutTime(snapshot(fromStdin.sliceDir)));
});

test('does not wait for standard input when the draft folder is given and stdin stays open', async () => {
  const p = draftProject();
  const child = spawn(process.execPath, [path.join(plan.dir, 'write-diagram.mjs'), 'sample', '--draft', DRAFT, '--check'], { cwd: p.projectDir });
  // A script that waits for standard input never ends. The limit is long because Mermaid loads slowly on a busy machine.
  const timer = setTimeout(() => child.kill(), 180000);

  const status = await new Promise((resolve) => child.on('exit', resolve));
  clearTimeout(timer);

  assert.equal(status, 0);
});

test('checks a draft folder and writes nothing with --check', () => {
  const p = draftProject();

  const r = write(p, ['--draft', DRAFT, '--check']);

  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Check passed; nothing was written/);
  assert.equal(fs.existsSync(p.sliceRoot), false);
});

test('refuses a draft folder with a missing file, naming it', () => {
  for (const name of ['slice.json', 'UC-streaks.md', 'tasks.md']) {
    const p = draftProject();
    fs.rmSync(path.join(p.draftDir, name));

    const r = write(p, ['--draft', DRAFT]);

    assert.equal(r.status, 1, name);
    assert.ok(r.stderr.includes(`has no ${name}.`), r.stderr);
    assert.equal(fs.existsSync(p.sliceRoot), false);
  }
});

test('refuses a bad slice.json and writes nothing', () => {
  const cases = [
    ['{ nope', /slice\.json is not valid JSON/],
    ['[1]', /slice\.json must hold one JSON object/],
    [{ ...SLICE_JSON, files: [] }, /slice\.json carries a files key/],
    [{ ...SLICE_JSON, slice: '../escape' }, /must be a lowercase slug/],
    [{ ...SLICE_JSON, design: {} }, /design field, which is no longer read/],
    [{ ...SLICE_JSON, stories: [] }, /is in the scope but was not listed/],
  ];
  for (const [sliceJson, message] of cases) {
    const p = draftProject();
    fs.writeFileSync(path.join(p.draftDir, 'slice.json'), typeof sliceJson === 'string' ? sliceJson : JSON.stringify(sliceJson));

    const r = write(p, ['--draft', DRAFT]);

    assert.equal(r.status, 1, String(message));
    assert.match(r.stderr, message);
    assert.equal(fs.existsSync(p.sliceRoot), false);
  }
});

test('refuses a draft folder outside the current folder, by path or through a link, and writes nothing', () => {
  const p = draftProject();
  const outside = putDraft(path.join(tempProject().cwd, 'draft'));
  const link = path.join(p.projectDir, '.scratch', 'linked');
  fs.symlinkSync(outside, link, 'junction');

  for (const folder of [outside, link, path.join('..', path.basename(path.dirname(outside)), 'draft')]) {
    const r = write(p, ['--draft', folder]);

    assert.equal(r.status, 1, folder);
    assert.match(r.stderr, /outside the current folder|There is no draft folder/);
    assert.equal(fs.existsSync(p.sliceRoot), false);
  }
  assert.match(write(p, ['--draft', link]).stderr, /outside the current folder/);
});

test('refuses a draft folder that does not exist and a --draft with no folder', () => {
  const p = draftProject();

  const missing = write(p, ['--draft', 'nowhere']);
  const noValue = write(p, ['--draft']);

  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /There is no draft folder nowhere/);
  assert.equal(noValue.status, 2);
  assert.match(noValue.stderr, /Usage: .*--draft <folder>/);
});

test('refuses the slice name "archived" as reserved, with and without --check, and writes nothing', () => {
  const files = fixtureFiles().map((f) => (f.name === 'UC-streaks.md' ? { ...f, name: 'UC-archived.md' } : f));
  const p = draftProject({ sliceJson: { ...SLICE_JSON, slice: 'archived' }, files });

  for (const flags of [[], ['--check']]) {
    const r = write(p, ['--draft', DRAFT, ...flags]);

    assert.equal(r.status, 1);
    assert.match(r.stderr, /The slice name "archived" is reserved/);
    assert.equal(fs.existsSync(p.sliceRoot), false);
  }
});

test('refuses a slice that has a folder in both places, naming both, and writes nothing', () => {
  const p = draftProject();
  const moved = path.join(p.sliceRoot, 'archived', 'streaks');
  fs.mkdirSync(p.sliceDir, { recursive: true });
  fs.mkdirSync(moved, { recursive: true });
  fs.writeFileSync(path.join(p.sliceDir, 'tasks.md'), '# Tasks\n');
  fs.writeFileSync(path.join(moved, 'ARCHIVED.md'), '# Archived\n');

  const r = write(p, ['--draft', DRAFT]);

  assert.equal(r.status, 1);
  assert.match(r.stderr, /has a folder in both places/);
  assert.ok(r.stderr.includes(path.join('slices', 'streaks')) && r.stderr.includes(path.join('slices', 'archived', 'streaks')), r.stderr);
  assert.deepEqual([fs.readdirSync(p.sliceDir), fs.readdirSync(moved)], [['tasks.md'], ['ARCHIVED.md']]);
});

// The slice written, then left as archive and the move script leave it: a record and source.json under slices/archived/.
function archivedProject() {
  const p = draftProject();
  assert.equal(write(p, ['--draft', DRAFT]).status, 0);
  for (const name of ['UC-streaks.md', 'tasks.md']) fs.rmSync(path.join(p.sliceDir, name));
  fs.writeFileSync(path.join(p.sliceDir, 'ARCHIVED.md'), '# Archived\n');
  const archived = path.join(p.sliceRoot, 'archived', 'streaks');
  fs.mkdirSync(path.dirname(archived), { recursive: true });
  fs.renameSync(p.sliceDir, archived);
  return { ...p, archived };
}

test('moves an archived slice back to slices/ and writes it there', () => {
  const p = archivedProject();

  const r = write(p, ['--draft', DRAFT]);

  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /to sample\/slices\/streaks\/ .* The slice was moved back from slices\/archived\/streaks\//);
  assert.deepEqual(fs.readdirSync(p.sliceDir).sort(), ['ARCHIVED.md', 'UC-streaks.md', 'source.json', 'tasks.md']);
  assert.equal(fs.existsSync(p.archived), false);
});

test('moves no archived slice with --check or when the input is refused', () => {
  const p = archivedProject();
  const before = snapshot(p.archived);

  const checked = write(p, ['--draft', DRAFT, '--check']);
  fs.writeFileSync(path.join(p.draftDir, 'tasks.md'), 'no tasks\n');
  const refused = write(p, ['--draft', DRAFT]);

  assert.equal(checked.status, 0, checked.stderr);
  assert.equal(refused.status, 1);
  assert.deepEqual(snapshot(p.archived), before);
  assert.equal(fs.existsSync(p.sliceDir), false);
});
