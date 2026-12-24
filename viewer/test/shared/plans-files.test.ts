import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { PLANS_FILES, gitignoreBlock } from '#shared/skill-support/plans-files.ts';

// "One table lists every file under the data folder" and "A gitignore block is printed from the table".
const lifecycleOf = (rowPath: string) => PLANS_FILES.find((row) => row.path === rowPath)?.lifecycle;
const pathsWith = (lifecycle: string) => PLANS_FILES.filter((row) => row.lifecycle.join(', ') === lifecycle).map((row) => row.path);

const EXPECTED_PLANS_BLOCK = `# planner data: committed files only (printed by jois-story-plan/print-gitignore.mjs)
!.plans/
.plans/*
!.plans/lexicon.csv
!.plans/*/
.plans/*/*
!.plans/*/user-stories.csv
!.plans/*/backlog.json
!.plans/*/context-map.json
!.plans/*/context-map.md
!.plans/*/design-index.csv
!.plans/*/slices/
.plans/*/slices/*
!.plans/*/slices/*/
.plans/*/slices/*/*
!.plans/*/slices/*/ARCHIVED.md
!.plans/*/slices/*/source.json
!.plans/*/slices/*/UC-*.md
!.plans/*/slices/*/tasks.md
!.plans/*/slices/*/designs/
.plans/*/slices/*/designs/*.dc.html
!.plans/*/slices/archived/*/
.plans/*/slices/archived/*/*
!.plans/*/slices/archived/*/ARCHIVED.md
!.plans/*/slices/archived/*/source.json
`;

const root = path.resolve('some', 'project');

test('the rows hold the paths and lifecycles of the spec', () => {
  assert.deepEqual(pathsWith('committed'), [
    'user-stories.csv', '<data folder>/lexicon.csv', 'backlog.json', 'context-map.json', 'context-map.md',
    'design-index.csv',
    'slices/<slice>/ARCHIVED.md', 'slices/<slice>/source.json',
    'slices/archived/<slice>/ARCHIVED.md', 'slices/archived/<slice>/source.json',
  ]);
  assert.equal(PLANS_FILES.find((row) => row.path === 'slices/archived/<slice>/ARCHIVED.md')?.writer, '/jois-code:archive');
  assert.equal(PLANS_FILES.find((row) => row.path === 'slices/archived/<slice>/source.json')?.writer, '/jois-code:archive');
  assert.deepEqual(lifecycleOf('slices/<slice>/designs/'), ['committed', 'removed by archive']);
  assert.deepEqual(pathsWith('local'), [
    'designs.json', 'user-stories/proposals.csv', 'user-stories/review.csv', 'user-stories/review.csv.decided', '<data folder>/lexicon-suggestions.csv',
  ]);
  assert.deepEqual(pathsWith('user decides, removed by archive'), ['slices/<slice>/UC-<slice>.md', 'slices/<slice>/tasks.md']);
  assert.deepEqual(pathsWith('local, removed by archive'), [
    'slices/<slice>/review.md', 'slices/<slice>/validation.md', 'slices/<slice>/validation.partial.md',
    'slices/<slice>/decisions.md', 'slices/<slice>/review-comments.md',
  ]);
  assert.deepEqual(pathsWith('committed, removed by archive'), ['slices/<slice>/designs/']);
  assert.equal(PLANS_FILES.length, 23);
  assert.deepEqual(lifecycleOf('slices/<slice>/tasks.md'), ['user decides', 'removed by archive']);
});

test('every row names a writer and each path appears once', () => {
  for (const row of PLANS_FILES) assert.ok(row.writer.length > 0, row.path);
  assert.equal(new Set(PLANS_FILES.map((row) => row.path)).size, PLANS_FILES.length);
});

test('the block for .plans equals the block of the design', () => {
  assert.equal(gitignoreBlock({ dataDir: path.join(root, '.plans'), root }), EXPECTED_PLANS_BLOCK);
});

test('the block re-includes the shared lexicon and not its suggestions, right after the data folder contents are ignored', () => {
  const lines = (gitignoreBlock({ dataDir: path.join(root, '.plans'), root }) as string).split('\n');
  assert.equal(lines[lines.indexOf('.plans/*') + 1], '!.plans/lexicon.csv');
  assert.ok(!lines.includes('!.plans/lexicon-suggestions.csv'));
  assert.ok(!lines.some((line) => line.includes('lexicon-suggestions')));
  assert.ok(!lines.some((line) => line.includes('<data folder>')));
  assert.ok(!lines.includes('!.plans/*/lexicon.csv'));
});

test('no line ignores a folder without its /*', () => {
  const lines = (gitignoreBlock({ dataDir: path.join(root, '.plans'), root }) as string).split('\n').filter((l) => l && !l.startsWith('#'));
  // The one line that ends in a file pattern ignores the raw board copies inside the committed designs folder.
  const ignores = lines.filter((l) => !l.startsWith('!') && !l.endsWith('/designs/*.dc.html'));
  assert.ok(ignores.length > 0);
  for (const line of ignores) assert.match(line, /\/\*$/, `${line} must ignore contents (/*), not a folder`);
  // A folder that is re-included with `!x/` is ignored first through its parent's `/*`.
  for (const line of lines.filter((l) => l.startsWith('!') && l.endsWith('/'))) {
    const parent = line.slice(1).replace(/[^/]*\/$/, '');
    // `slices/archived/` is one of the folders under `slices/`, so `slices/*/*` is the line that ignores its contents.
    const ignore = `${parent.replace(/\/slices\/archived\/$/, '/slices/*/')}*`;
    assert.ok(parent === '' || lines.includes(ignore), `${line} has no ignore of its parent's contents`);
  }
});

test('a data folder elsewhere inside the project uses that path', () => {
  const block = gitignoreBlock({ dataDir: path.join(root, 'docs', 'plans'), root });
  assert.match(block!, /^!docs\/plans\/$/m);
  assert.match(block!, /^docs\/plans\/\*\/slices\/\*\/\*$/m);
  assert.doesNotMatch(block!, /\.plans/);
});

test('a data folder outside the project, or the project itself, yields no block', () => {
  assert.equal(gitignoreBlock({ dataDir: path.resolve('other', 'plans'), root }), null);
  assert.equal(gitignoreBlock({ dataDir: path.join(root, '..', 'plans'), root }), null);
  assert.equal(gitignoreBlock({ dataDir: root, root }), null);
});
