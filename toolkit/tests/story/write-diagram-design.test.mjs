import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sampleTree, slicesPath, backlogPath, SAMPLE_SLICE } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { planSkillCopy } from './helpers/plan-skill.mjs';
import { loadBacklog, serializeBacklog } from '../../skills/jois-story-plan/lib/backlog/model.mjs';

// write-diagram.mjs reads design-index.csv and designs.json itself: a designed scope needs rows for every story, the Design lines are
// built from the rows' Canvas and stems, and the old `design` input field is refused. The mock design files are the fixtures' (a made-up canvas).
const plan = planSkillCopy();
const { checkDiagram, writeDiagram } = await plan.load('write-diagram.mjs');

const URL = 'https://claude.ai/artifact/mockhabits0001';
const CURRENT = 'T-streaks-current-count';
const SCOPE = { type: 'feature', epic: 'Habit tracking', feature: 'Streaks' };
const PAIRS = [{ id: 'H1-HT-0001', title: 'See the current streak' }, { id: 'H1-HT-0002', title: 'See the best streak' }];
const fixtureFiles = () => fs.readdirSync(SAMPLE_SLICE).filter((f) => f !== 'source.json').map((name) => ({ name, content: fs.readFileSync(path.join(SAMPLE_SLICE, name), 'utf8') }));
const LINK = `${URL}#artboard-streaks-list-default-desktop`;
const BEST_LINK = `${URL}#artboard-streaks-best-error-desktop`;
// The fixture gives both criteria artboards, so each screen task needs its line: `links` for the current task, the error board for the best one.
const withDesignLine = (links, best = BEST_LINK) => fixtureFiles().map((f) => (f.name === 'tasks.md'
  ? { ...f, content: f.content.replace(/\r\n/g, '\n').replace(/(Satisfies: AC-streaks-current .*\n)/, `$1  Design: ${links}\n`).replace(/(Satisfies: AC-streaks-best .*\n)/, `$1  Design: ${best}\n`) }
  : f));
const INDEX = (root) => path.join(backlogPath(root, 'sample'), 'design-index.csv');
const DESIGNS = (root) => path.join(backlogPath(root, 'sample'), 'designs.json');

// The sample backlog with the fixture's design files; `keep` lists which of the two stay.
function setup({ keep = ['design-index.csv', 'designs.json'], withDesign = 'old' } = {}) {
  const root = sampleTree({ into: tempProject().dataDir, withDesign });
  for (const f of ['design-index.csv', 'designs.json']) if (!keep.includes(f)) fs.rmSync(path.join(backlogPath(root, 'sample'), f));
  return root;
}
const input = (root, over = {}) => ({ dataDir: root, name: 'sample', slice: 'streaks', scope: SCOPE, stories: PAIRS, files: fixtureFiles(), ...over });
const sliceDir = (root) => path.join(slicesPath(root, 'sample'), 'streaks');
const listing = (dir) => Object.fromEntries(fs.readdirSync(dir).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
const editIndex = (root, edit) => fs.writeFileSync(INDEX(root), edit(fs.readFileSync(INDEX(root), 'utf8')));
const messageOf = (r) => r.text ?? r.errors.join('\n');

test('a screen task without a Design line is refused and an existing slice folder is left unchanged', async () => {
  const root = setup();
  fs.cpSync(SAMPLE_SLICE, sliceDir(root), { recursive: true });
  const before = listing(sliceDir(root));
  const written = await writeDiagram(input(root));
  assert.equal(written.ok, false);
  assert.match(written.text, new RegExp(`the task ${CURRENT} .*has no "Design:" line`));
  assert.deepEqual(listing(sliceDir(root)), before);
});

test('a designed scope with a valid Design line is written and checked, with no design field sent', async () => {
  const root = setup();
  const first = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(first.ok, true, first.text);
  assert.match(fs.readFileSync(path.join(sliceDir(root), 'tasks.md'), 'utf8'), /Design: https:\/\/claude\.ai\/artifact\/mockhabits0001#artboard-streaks-list-default-desktop/);
  const again = await checkDiagram(input(root, { files: withDesignLine(`${LINK}, ${URL}#artboard-streaks-list-default-mobile`) }));
  assert.equal(again.ok, true, again.errors?.join('\n'));
});

test('a Design link to another canvas is refused and nothing is written', async () => {
  const root = setup();
  const link = 'https://claude.ai/artifact/mockother1#artboard-streaks-list-default-desktop';
  const written = await writeDiagram(input(root, { files: withDesignLine(link) }));
  assert.equal(written.ok, false);
  assert.match(written.text, new RegExp(`the task ${CURRENT} .*Design link ${link.replace(/[.#]/g, '\\$&')}`));
  assert.equal(fs.existsSync(slicesPath(root, 'sample')), false);
});

test('a Design link to an artboard of another criterion is refused naming the task and the link', async () => {
  const root = setup();
  const link = `${URL}#artboard-streaks-best-error-desktop`;
  const checked = await checkDiagram(input(root, { files: withDesignLine(link) }));
  assert.equal(checked.ok, false);
  assert.match(checked.errors.join('\n'), new RegExp(`the task ${CURRENT} .*Design link ${link}, which is not an artboard of a criterion the task satisfies`));
});

test('a story of a designed scope that has no rows is refused naming the story, and nothing is written', async () => {
  const root = setup();
  editIndex(root, (text) => text.split(/\r?\n/).filter((line) => !line.startsWith('H1-HT-0002')).join('\r\n'));
  for (const run of [writeDiagram, checkDiagram]) {
    const r = await run(input(root, { files: withDesignLine(LINK) }));
    assert.equal(r.ok, false);
    assert.match(messageOf(r), /The story "See the best streak" \(H1-HT-0002\) is in a scope that designs\.json links to a canvas, and design-index\.csv has no row for it/);
  }
  assert.equal(fs.existsSync(slicesPath(root, 'sample')), false);
});

test('a designs.json with no design-index.csv refuses every story of the scope', async () => {
  const root = setup({ keep: ['designs.json'] });
  const r = await checkDiagram(input(root));
  assert.equal(r.ok, false);
  assert.match(r.errors.join('\n'), /"See the current streak" \(H1-HT-0001\).*has no row for it/);
});

test('the old design field is refused with a message that names design-index.csv, and nothing is written', async () => {
  const root = setup();
  for (const run of [writeDiagram, checkDiagram]) {
    const r = await run(input(root, { files: withDesignLine(LINK), design: { url: URL, index: '{}' } }));
    assert.equal(r.ok, false);
    assert.match(messageOf(r), /design field, which is no longer read: the writer reads design-index\.csv and designs\.json/);
  }
  assert.equal(fs.existsSync(slicesPath(root, 'sample')), false);
});

test("a row whose canvas designs.json does not list passes, and its Design line is built from the row's own Canvas", async () => {
  const root = setup({ keep: ['design-index.csv'] });
  const r = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(r.ok, true, r.text);
  assert.match(fs.readFileSync(path.join(sliceDir(root), 'tasks.md'), 'utf8'), /Design: https:\/\/claude\.ai\/artifact\/mockhabits0001#artboard-streaks-list-default-desktop/);
});

test('a designs.json entry for another scope leaves the slice written as before when no row names its stories', async () => {
  const root = setup({ keep: ['designs.json'] });
  fs.writeFileSync(DESIGNS(root), JSON.stringify({ designs: [{ scope: { type: 'epic', epic: 'Other' }, url: URL }] }));
  const r = await writeDiagram(input(root));
  assert.equal(r.ok, true, messageOf(r));
});

test('without design-index.csv and designs.json the slice is written as before', async () => {
  const root = setup({ keep: [] });
  const r = await writeDiagram(input(root));
  assert.equal(r.ok, true, messageOf(r));
});

test('rows that no longer match the backlog are refused and point to the update-index mode', async () => {
  const root = setup();
  editIndex(root, (text) => text.replace('then it shows a streak of 3.', 'then it shows a streak of 4.'));
  const r = await checkDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(r.ok, false);
  assert.match(r.errors.join('\n'), /design-index\.csv is out of date for "See the current streak" \(H1-HT-0001\).*update-index mode of jois-story-design/);
});

test('an unreadable design-index.csv or designs.json is refused naming the file, and nothing is written', async () => {
  const root = setup();
  editIndex(root, (text) => text.replace(',main,', ',primary,'));
  const csv = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(csv.ok, false);
  assert.match(csv.text, /design-index\.csv cannot be read: row 2: column "Kind"/);
  fs.writeFileSync(DESIGNS(root), '{ nope');
  editIndex(root, (text) => text.replace(',primary,', ',main,'));
  const json = await writeDiagram(input(root));
  assert.equal(json.ok, false);
  assert.match(json.text, /designs\.json cannot be read: it is not valid JSON/);
  assert.equal(fs.existsSync(slicesPath(root, 'sample')), false);
});

test('a Design line that starts with the canvas name is written as it is, and an old link keeps passing on old rows', async () => {
  const root = setup({ withDesign: true });
  const named = 'habits-pages#artboard-streaks-list-default-desktop';
  const r = await writeDiagram(input(root, { files: withDesignLine(named, 'habits-pages#artboard-streaks-best-error-desktop') }));
  assert.equal(r.ok, true, r.text);
  const tasks = fs.readFileSync(path.join(sliceDir(root), 'tasks.md'), 'utf8');
  assert.match(tasks, /Design: habits-pages#artboard-streaks-list-default-desktop/);
  assert.doesNotMatch(tasks, /claude\.ai/);
  const link = await checkDiagram(input(setup({ withDesign: true }), { files: withDesignLine(LINK) }));
  assert.equal(link.ok, false, 'a full link is not the name the rows hold');
  const old = await checkDiagram(input(setup(), { files: withDesignLine(LINK) }));
  assert.equal(old.ok, true, old.errors?.join(' '));
});

test('an interaction stem in a row can be cited by a Design line', async () => {
  const root = setup({ withDesign: true });
  editIndex(root, (t) => t.replace('streaks-list-default-desktop;streaks-list-default-mobile', 'streaks-list-default-desktop;streaks-list-default-mobile;streaks-list-interaction'));
  const link = 'habits-pages#artboard-streaks-list-interaction';
  const r = await checkDiagram(input(root, { files: withDesignLine(`habits-pages#artboard-streaks-list-default-desktop, ${link}`, 'habits-pages#artboard-streaks-best-error-desktop') }));
  assert.equal(r.ok, true, r.errors?.join(' '));
});

// ---- the writer prunes design copies no Design line names ----

const DESIGNS_DIR = (root) => path.join(sliceDir(root), 'designs');
function withCopies(root) {
  fs.mkdirSync(DESIGNS_DIR(root), { recursive: true });
  fs.writeFileSync(path.join(DESIGNS_DIR(root), 'streaks-list-default-desktop.dc.html'), '<html>named</html>');
  fs.writeFileSync(path.join(DESIGNS_DIR(root), 'streaks-best-error-desktop.html'), '<html>named by hand-renamed copy</html>');
  fs.writeFileSync(path.join(DESIGNS_DIR(root), 'removed-screen.dc.html'), '<html>stale</html>');
  fs.writeFileSync(path.join(sliceDir(root), 'notes.txt'), 'not a design file');
}

test('a write deletes only the design copy no Design line names, and leaves the named copies and the other slice files', async () => {
  const root = setup();
  withCopies(root);
  const written = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(written.ok, true, written.text);
  assert.deepEqual(written.pruned, ['removed-screen.dc.html']);
  assert.deepEqual(fs.readdirSync(DESIGNS_DIR(root)).sort(), ['streaks-best-error-desktop.html', 'streaks-list-default-desktop.dc.html']);
  assert.equal(fs.readFileSync(path.join(sliceDir(root), 'notes.txt'), 'utf8'), 'not a design file');
  assert.match(written.text, /removed-screen\.dc\.html/);
});

test('a file in designs/ that is no screen copy is the user\'s own and survives a write', async () => {
  const root = setup();
  withCopies(root);
  fs.writeFileSync(path.join(DESIGNS_DIR(root), 'notes.md'), 'mock notes');
  const written = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(written.ok, true, written.text);
  assert.deepEqual(written.pruned, ['removed-screen.dc.html']);
  assert.equal(fs.readFileSync(path.join(DESIGNS_DIR(root), 'notes.md'), 'utf8'), 'mock notes');
});

test('a repeated write that changes no file still deletes a stale design copy', async () => {
  const root = setup();
  const first = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(first.ok, true, first.text);
  withCopies(root);
  const again = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(again.ok, true, again.text);
  assert.equal(again.changed, false);
  assert.equal(fs.existsSync(path.join(DESIGNS_DIR(root), 'removed-screen.dc.html')), false);
  assert.equal(fs.existsSync(path.join(DESIGNS_DIR(root), 'streaks-list-default-desktop.dc.html')), true);
});

test('design-system.css survives a write, and a stale copy beside it is still deleted', async () => {
  const root = setup();
  withCopies(root);
  fs.writeFileSync(path.join(DESIGNS_DIR(root), 'design-system.css'), 'body{margin:0}');
  const written = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(written.ok, true, written.text);
  assert.deepEqual(written.pruned, ['removed-screen.dc.html']);
  assert.equal(fs.readFileSync(path.join(DESIGNS_DIR(root), 'design-system.css'), 'utf8'), 'body{margin:0}');
});

test('the canvas files copied as design-system.* survive a write, and a name that only starts alike is deleted', async () => {
  const root = setup();
  withCopies(root);
  const kept = ['design-system.app-tokens.css', 'design-system.img-mock-logo.png'];
  for (const name of [...kept, 'design-system-old.html']) fs.writeFileSync(path.join(DESIGNS_DIR(root), name), 'mock');
  const written = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(written.ok, true, written.text);
  assert.deepEqual([...written.pruned].sort(), ['design-system-old.html', 'removed-screen.dc.html']);
  for (const name of kept) assert.equal(fs.existsSync(path.join(DESIGNS_DIR(root), name)), true, name);
});

test('a write with no designs folder does nothing about it, and --check deletes nothing', async () => {
  const root = setup();
  const first = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(first.ok, true, first.text);
  assert.equal(fs.existsSync(DESIGNS_DIR(root)), false);
  withCopies(root);
  const checked = await checkDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(checked.ok, true, checked.errors?.join('\n'));
  assert.equal(fs.existsSync(path.join(DESIGNS_DIR(root), 'removed-screen.dc.html')), true);
});

// Marks the story as needing no design in the sample backlog, through the model that reads and writes the `No design` column.
const markNoDesign = (root, id) => {
  const file = path.join(backlogPath(root, 'sample'), 'user-stories.csv');
  const backlog = loadBacklog(fs.readFileSync(file, 'utf8'), { initials: 'H1' });
  backlog.stories.find((story) => story.code === id).noDesign = true;
  fs.writeFileSync(file, serializeBacklog(backlog));
};
// The files of a slice whose best-streak task carries no Design line: only the current-streak task has one.
const currentOnly = () => fixtureFiles().map((f) => (f.name === 'tasks.md'
  ? { ...f, content: f.content.replace(/\r\n/g, '\n').replace(/(Satisfies: AC-streaks-current .*\n)/, `$1  Design: ${LINK}\n`) }
  : f));

test('a marked story of a designed scope needs no rows and no Design line', async () => {
  const root = setup();
  markNoDesign(root, 'H1-HT-0002');
  editIndex(root, (text) => text.split(/\r?\n/).filter((line) => !line.startsWith('H1-HT-0002')).join('\r\n'));
  for (const run of [writeDiagram, checkDiagram]) {
    const r = await run(input(root, { files: currentOnly() }));
    assert.equal(r.ok, true, messageOf(r));
  }
});

test('a marked story whose rows no longer match is not refused as stale, and its rows are ignored', async () => {
  const root = setup();
  markNoDesign(root, 'H1-HT-0002');
  editIndex(root, (text) => text.replace('then it shows a best streak of 5.', 'then it shows a best streak of 6.'));
  const r = await checkDiagram(input(root, { files: currentOnly() }));
  assert.equal(r.ok, true, messageOf(r));
});

test('a Design line on the task of a marked story is refused when the scope has a design', async () => {
  const root = setup();
  markNoDesign(root, 'H1-HT-0002');
  const r = await checkDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(r.ok, false);
  assert.match(r.errors.join('\n'), /Design link .*streaks-best-error-desktop.*not an artboard/);
});

test('a scope whose stories are all marked has no design: it is written with no Design line and no rows, and a stray Design line is not checked', async () => {
  const root = setup();
  markNoDesign(root, 'H1-HT-0001');
  markNoDesign(root, 'H1-HT-0002');
  editIndex(root, () => '');
  for (const run of [writeDiagram, checkDiagram]) {
    const r = await run(input(root));
    assert.equal(r.ok, true, messageOf(r));
  }
  const stray = await checkDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(stray.ok, true, messageOf(stray));
});

test('an unmarked story of the same scope with no rows is still refused when another story is marked', async () => {
  const root = setup();
  markNoDesign(root, 'H1-HT-0002');
  editIndex(root, (text) => text.split(/\r?\n/).filter((line) => !line.startsWith('H1-HT-0001')).join('\r\n'));
  const r = await checkDiagram(input(root, { files: currentOnly() }));
  assert.equal(r.ok, false);
  assert.match(r.errors.join('\n'), /"See the current streak" \(H1-HT-0001\).*has no row for it/);
});

// ---- the writer removes the pack of a canvas no Design line names ----

// A pack as canvas-export.mjs writes it: the screens, the runtime and the record that lists them.
function packIn(root, folder, record) {
  const dir = path.join(DESIGNS_DIR(root), folder);
  const files = ['mock-screen.dc.html', '_runtime/support.js'];
  for (const name of files) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), 'mock');
  }
  fs.writeFileSync(path.join(dir, 'pack.json'), record ?? JSON.stringify({ screens: [], files }));
  return dir;
}
const NAMED = 'habits-pages#artboard-streaks-list-default-desktop';
const namedFiles = () => withDesignLine(NAMED, 'habits-pages#artboard-streaks-best-error-desktop');

test('a write removes the pack of a dropped canvas through its record and keeps the pack of a named one', async () => {
  const root = setup({ withDesign: true });
  const kept = packIn(root, 'habits-pages');
  const dropped = packIn(root, 'mock-old');
  const written = await writeDiagram(input(root, { files: namedFiles() }));
  assert.equal(written.ok, true, written.text);
  assert.equal(fs.existsSync(dropped), false);
  assert.ok(fs.existsSync(path.join(kept, '_runtime', 'support.js')));
  assert.deepEqual(written.removedPacks, ['mock-old']);
  assert.match(written.text, /Removed the packed screens of a canvas no Design line names: designs\/mock-old\//);
});

test("a file no record lists stays in a dropped canvas's folder, and a path that leaves the folder is not removed", async () => {
  const root = setup({ withDesign: true });
  const dir = packIn(root, 'mock-old', JSON.stringify({ screens: [], files: ['mock-screen.dc.html', '_runtime/support.js', '../mine.md'] }));
  fs.writeFileSync(path.join(dir, 'notes.md'), 'mine');
  fs.writeFileSync(path.join(DESIGNS_DIR(root), 'mine.md'), 'mine');
  fs.mkdirSync(path.join(DESIGNS_DIR(root), 'mock-mine'));
  fs.writeFileSync(path.join(DESIGNS_DIR(root), 'mock-mine', 'notes.md'), 'a folder with no record');
  const written = await writeDiagram(input(root, { files: namedFiles() }));
  assert.equal(written.ok, true, written.text);
  assert.deepEqual(fs.readdirSync(dir), ['notes.md']);
  assert.ok(fs.existsSync(path.join(DESIGNS_DIR(root), 'mock-mine', 'notes.md')));
});

test('a pack whose record cannot be read is left as it is and named, also by a write that changes nothing', async () => {
  const root = setup({ withDesign: true });
  assert.equal((await writeDiagram(input(root, { files: namedFiles() }))).ok, true);
  const dir = packIn(root, 'mock-old', '<<<<<<< mock');
  const again = await writeDiagram(input(root, { files: namedFiles() }));
  assert.equal(again.ok, true, again.text);
  assert.equal(again.changed, false);
  assert.ok(fs.existsSync(path.join(dir, 'mock-screen.dc.html')));
  assert.match(again.text, /Left as it is, because its pack\.json cannot be read: designs\/mock-old\//);
});

test('a slice with older copies keeps the named ones beside the pack rule', async () => {
  const root = setup({ withDesign: true });
  withCopies(root);
  const written = await writeDiagram(input(root, { files: namedFiles() }));
  assert.equal(written.ok, true, written.text);
  assert.deepEqual(written.pruned, ['removed-screen.dc.html']);
  assert.deepEqual(written.removedPacks, []);
  assert.deepEqual(fs.readdirSync(DESIGNS_DIR(root)).sort(), ['streaks-best-error-desktop.html', 'streaks-list-default-desktop.dc.html']);
});

test('the folder canvas-<n> of an old link is kept, and another numbered folder is removed', async () => {
  const root = setup();
  const kept = packIn(root, 'canvas-1');
  const dropped = packIn(root, 'canvas-2');
  const written = await writeDiagram(input(root, { files: withDesignLine(LINK) }));
  assert.equal(written.ok, true, written.text);
  assert.ok(fs.existsSync(kept));
  assert.equal(fs.existsSync(dropped), false);
  assert.doesNotMatch(written.text, /claude\.ai/);
});

test('--check removes no pack', async () => {
  const root = setup({ withDesign: true });
  assert.equal((await writeDiagram(input(root, { files: namedFiles() }))).ok, true);
  const dir = packIn(root, 'mock-old');
  assert.equal((await checkDiagram(input(root, { files: namedFiles() }))).ok, true);
  assert.ok(fs.existsSync(path.join(dir, 'pack.json')));
});
