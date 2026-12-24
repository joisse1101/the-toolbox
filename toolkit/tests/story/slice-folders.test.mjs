import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sampleTree, slicesPath } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { ARCHIVED_DIR, listSlices, moveSlice, slicePath } from '../../skills/jois-story-plan/slice-folders.mjs';
import { formatDiagrams, readDiagrams } from '../../skills/jois-story-plan/read-diagrams.mjs';
import { readSliceTerms } from '../../skills/jois-story-plan/read-slice-terms.mjs';
import { removeWorkingFiles, restoreWorkingFiles } from '../../skills/jois-story-plan/remove-working-files.mjs';

// "A slice is found in both places" and "Two copies of a slice are never chosen between": slices/<slice>/ and
// slices/archived/<slice>/.
const root = () => path.join(tempProject().cwd, 'slices');
const put = (slicesRoot, ...folder) => fs.mkdirSync(path.join(slicesRoot, ...folder), { recursive: true });

test('lookup: the open folder, the archived one, and the open path for a new slice', () => {
  const slices = root();
  put(slices, 'mock-open');
  put(slices, ARCHIVED_DIR, 'mock-moved');

  assert.deepEqual(slicePath(slices, 'mock-open'), { dir: path.join(slices, 'mock-open') });
  assert.deepEqual(slicePath(slices, 'mock-moved'), { dir: path.join(slices, 'archived', 'mock-moved') });
  assert.deepEqual(slicePath(slices, 'mock-new'), { dir: path.join(slices, 'mock-new') });
});

// A file in a slice folder, the folder made with it.
function putFile(slicesRoot, file, ...folder) {
  put(slicesRoot, ...folder);
  fs.writeFileSync(path.join(slicesRoot, ...folder, file), 'mock\n');
}

test('lookup: two copies are an error that names both paths', () => {
  const slices = root();
  putFile(slices, 'tasks.md', 'mock-twice');
  putFile(slices, 'ARCHIVED.md', ARCHIVED_DIR, 'mock-twice');

  const found = slicePath(slices, 'mock-twice');

  assert.equal(found.dir, undefined);
  assert.ok(found.error.includes(path.join(slices, 'mock-twice')), found.error);
  assert.ok(found.error.includes(path.join(slices, 'archived', 'mock-twice')), found.error);
});

test('lookup: a folder without source.json, tasks.md or ARCHIVED.md is a leftover, not a copy', () => {
  const slices = root();
  putFile(slices, 'decisions.md', 'mock-moved');
  putFile(slices, 'ARCHIVED.md', ARCHIVED_DIR, 'mock-moved');
  putFile(slices, 'source.json', 'mock-reopened');
  putFile(slices, 'notes.md', ARCHIVED_DIR, 'mock-reopened');
  put(slices, 'mock-bare');
  put(slices, ARCHIVED_DIR, 'mock-bare');

  assert.deepEqual(slicePath(slices, 'mock-moved'), { dir: path.join(slices, 'archived', 'mock-moved') });
  assert.deepEqual(slicePath(slices, 'mock-reopened'), { dir: path.join(slices, 'mock-reopened') });
  assert.deepEqual(slicePath(slices, 'mock-bare'), { dir: path.join(slices, 'mock-bare') });
});

test('lookup: a name that is no slug gives null, and "archived" is reserved', () => {
  const slices = root();

  assert.equal(slicePath(slices, '../escape'), null);
  assert.equal(slicePath(slices, undefined), null);
  assert.match(slicePath(slices, 'archived').error, /is reserved/);
});

test('list: both places, each name once, and never "archived"', () => {
  const slices = root();
  put(slices, 'mock-open');
  put(slices, 'mock-twice');
  put(slices, ARCHIVED_DIR, 'mock-twice');
  put(slices, ARCHIVED_DIR, 'mock-moved');

  assert.deepEqual(listSlices(slices), ['mock-moved', 'mock-open', 'mock-twice']);
  assert.deepEqual(listSlices(path.join(slices, 'none')), []);
});

// The sample backlog with its slice `streaks` in both places.
function twoCopies() {
  const dataDir = sampleTree({ withSlice: true, into: tempProject().dataDir });
  const open = path.join(slicesPath(dataDir, 'sample'), 'streaks');
  const archived = path.join(slicesPath(dataDir, 'sample'), 'archived', 'streaks');
  fs.cpSync(open, archived, { recursive: true });
  fs.writeFileSync(path.join(archived, 'ARCHIVED.md'), '# Archived\n');
  return { dataDir, open, archived };
}

test('scripts: a moved slice is listed once and read by name', () => {
  const { dataDir, open } = twoCopies();
  fs.rmSync(open, { recursive: true });

  assert.deepEqual(readDiagrams({ dataDir, name: 'sample' }).slices.map((s) => s.slice), ['streaks']);
  const one = readDiagrams({ dataDir, name: 'sample', slice: 'streaks' });
  assert.equal(one.ok, true, one.errors?.join('\n'));
  assert.ok('UC-streaks.md' in one.slices[0].files);
});

test('scripts: a slice with two copies is one error line in the list', () => {
  const { dataDir, open, archived } = twoCopies();

  const text = formatDiagrams(readDiagrams({ dataDir, name: 'sample' }));

  assert.match(text, /1 slice ===\nstreaks: The slice "streaks" has a folder in both places/);
  assert.ok(text.includes(open) && text.includes(archived), text);
});

test('scripts: a call on a slice with two copies names both paths and changes nothing', () => {
  const { dataDir, open, archived } = twoCopies();
  const names = () => [open, archived].map((dir) => fs.readdirSync(dir).sort());
  const before = names();
  const input = { dataDir, name: 'sample', slice: 'streaks' };

  for (const result of [readDiagrams(input), readSliceTerms(input), removeWorkingFiles(input), restoreWorkingFiles(input)]) {
    assert.equal(result.ok, false);
    assert.ok(result.errors[0].includes(open) && result.errors[0].includes(archived), result.errors[0]);
  }
  assert.deepEqual(names(), before);
});

// The move: one rename, and the relative links of ARCHIVED.md written again from the new folder.
const record = (slicesRoot, ...folder) => fs.readFileSync(path.join(slicesRoot, ...folder, 'ARCHIVED.md'), 'utf8');

function withRecord(text) {
  const slices = root();
  put(slices, 'mock-moved');
  fs.writeFileSync(path.join(slices, 'mock-moved', 'ARCHIVED.md'), text);
  return slices;
}

// The text of ARCHIVED.md after a move to the archived folder.
function movedText(text) {
  const slices = withRecord(text);
  const move = moveSlice(slices, 'mock-moved', 'archived');
  assert.equal(move.ok, true, move.errors?.join('\n'));
  assert.equal(fs.existsSync(move.from), false);
  return record(slices, ARCHIVED_DIR, 'mock-moved');
}

test('move: a link to a wiki page keeps its anchor or query, in each kind of link', () => {
  const text = [
    '[limits](../../wiki/Streaks.md#known-limits) and ![map](<../../wiki/a map.png> "Map")',
    '[query](../../wiki/Streaks.md?plain=1) [neighbour](../mock-other/ARCHIVED.md) [done](../archived/mock-done/ARCHIVED.md)',
    '[ref]: ../../wiki/Home.md "Home"',
    '',
  ].join('\n');

  assert.equal(movedText(text), [
    '[limits](../../../wiki/Streaks.md#known-limits) and ![map](<../../../wiki/a map.png> "Map")',
    '[query](../../../wiki/Streaks.md?plain=1) [neighbour](../../mock-other/ARCHIVED.md) [done](../mock-done/ARCHIVED.md)',
    '[ref]: ../../../wiki/Home.md "Home"',
    '',
  ].join('\n'));
});

test('move: URLs, anchors, files of the slice and links in code keep their bytes', () => {
  const text = [
    '[web](https://example.com/a/../b) [mail](mailto:alice@example.com) [here](#top) [abs](/wiki/Home.md)',
    '[own](notes.md) [dot](./source.json#x) [^1]: ../footnote',
    'Inline `[a](../../wiki/A.md)` and ``[b](../../wiki/`B`.md)``, over `two',
    'lines ](../../wiki/C.md)`.',
    '```md',
    '[c](../../wiki/C.md)',
    '```',
    '~~~',
    '[d]: ../../wiki/D.md',
    '~~~',
    '',
  ].join('\n');

  assert.equal(movedText(text), text);
});

test('move: a link after code, and one whose text is code, are rewritten', () => {
  const text = '`code` [`slicePath`](../../wiki/A.md) and a lone ` [e](../../wiki/E.md)\n';

  assert.equal(movedText(text), '`code` [`slicePath`](../../../wiki/A.md) and a lone ` [e](../../../wiki/E.md)\n');
});

test('move: CRLF line endings stay CRLF', () => {
  const text = '# Archived\r\n\r\n```\r\n[a](../../x.md)\r\n```\r\n[b](../../wiki/B.md)\r\n';

  assert.equal(movedText(text), '# Archived\r\n\r\n```\r\n[a](../../x.md)\r\n```\r\n[b](../../../wiki/B.md)\r\n');
});

test('move: there, back and there again gives the same bytes', () => {
  const text = '[a](../../wiki/A.md#x) [b](../mock-other/ARCHIVED.md) [c](../archived/mock-done/ARCHIVED.md)\r\n';
  const slices = withRecord(text);
  const go = (place) => assert.equal(moveSlice(slices, 'mock-moved', place).ok, true);

  go('archived');
  const first = record(slices, ARCHIVED_DIR, 'mock-moved');
  go('open');
  assert.equal(record(slices, 'mock-moved'), text);
  go('archived');

  assert.equal(record(slices, ARCHIVED_DIR, 'mock-moved'), first);
});

test('move: the folder is renamed back when the links cannot be written', () => {
  const text = '[a](../../wiki/A.md)\n';
  const slices = withRecord(text);

  const move = moveSlice(slices, 'mock-moved', 'archived', { write: () => 'Could not write mock-moved/ARCHIVED.md: mock failure' });

  assert.equal(move.ok, false);
  assert.match(move.errors[0], /mock failure The slice was moved back to /);
  assert.equal(record(slices, 'mock-moved'), text);
  assert.equal(fs.existsSync(path.join(slices, ARCHIVED_DIR, 'mock-moved')), false);
});

test('move: an empty target folder is replaced, and one with a file stops the move, in both directions', () => {
  for (const [place, from, to] of [['archived', ['mock-moved'], [ARCHIVED_DIR, 'mock-moved']], ['open', [ARCHIVED_DIR, 'mock-moved'], ['mock-moved']]]) {
    const slices = root();
    putFile(slices, 'ARCHIVED.md', ...from);
    put(slices, ...to, 'designs');

    fs.writeFileSync(path.join(slices, ...to, 'designs', 'mock.html'), 'local\n');
    const blocked = moveSlice(slices, 'mock-moved', place);
    assert.equal(blocked.ok, false);
    assert.match(blocked.errors[0], /already holds designs\/mock\.html; nothing is merged or written over/);
    assert.deepEqual(fs.readdirSync(path.join(slices, ...from)), ['ARCHIVED.md']);
    assert.equal(fs.readFileSync(path.join(slices, ...to, 'designs', 'mock.html'), 'utf8'), 'local\n');

    fs.rmSync(path.join(slices, ...to, 'designs', 'mock.html'));
    const move = moveSlice(slices, 'mock-moved', place);
    assert.equal(move.ok, true, move.errors?.join('\n'));
    assert.deepEqual(fs.readdirSync(path.join(slices, ...to)), ['ARCHIVED.md']);
  }
});
