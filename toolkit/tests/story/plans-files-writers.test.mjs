import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// "A writer adds a file": every file name a writer uses is a row of the table, so a new file with no row fails here.
// The table is the plan skill's own synced copy (the toolkit imports nothing outside itself). Names come from the writer
// sources, and from the files sections of the skills and commands, not from a list typed here.
const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLAN = path.join(TOOLKIT, 'skills', 'jois-story-plan');
const planUrl = `file://${PLAN.split(path.sep).join('/')}`;
const { PLANS_FILES } = await import(`${planUrl}/lib/skill-support/plans-files.mjs`);
const bp = await import(`${planUrl}/lib/storage/backlog-paths.mjs`);
const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

// A name is covered when a row has it as its whole path or as its last part (`ARCHIVED.md` for `slices/<slice>/ARCHIVED.md`).
const covered = (rows, name) => rows.some((row) => row.path === name || row.path.endsWith(`/${name}`));
const missing = (rows, names) => names.filter((name) => !covered(rows, name));

// `NAME = 'value'` in a writer source.
function constant(file, name) {
  const match = new RegExp(`${name}\\s*=\\s*'([^']+)'`).exec(read(path.join(PLAN, file)));
  assert.ok(match, `${name} not found in ${file}`);
  return match[1];
}

function writerNames() {
  const names = [];
  for (const kind of bp.KINDS) names.push(bp.KIND_FILES[kind].join('/'));
  names.push(`${bp.KIND_FILES.review.join('/')}.decided`);
  names.push(constant('read-diagrams.mjs', 'SOURCE_FILE'), constant('write-diagram.mjs', 'TASKS_FILE'));
  names.push(constant('read-context-map.mjs', 'MAP_SOURCE_FILE'), constant('read-context-map.mjs', 'MAP_DOCUMENT_FILE'));
  // The specification is named `UC-${slice}.md` in the writer.
  assert.match(read(path.join(PLAN, 'write-diagram.mjs')), /`UC-\$\{slice\}\.md`/);
  names.push('UC-<slice>.md');
  return names;
}

// The file names in the bullets of the "Files this ... writes" section of each skill and command.
function sectionNames() {
  const files = [
    ...['explore', 'propose', 'review', 'plan', 'verify'].map((n) => path.join(TOOLKIT, 'skills', `jois-story-${n}`, 'SKILL.md')),
    ...['apply', 'review', 'validate', 'archive', 'triage'].map((n) => path.join(TOOLKIT, 'commands', 'jois-code', `${n}.md`)),
  ];
  const names = [];
  for (const file of files) {
    const text = read(file);
    const match = /\n## Files this (?:skill|command) writes\n([\s\S]*?)(?=\n## )/.exec(text);
    assert.ok(match, `${file} has no files section`);
    for (const bullet of match[1].split('\n').filter((line) => line.startsWith('- '))) {
      for (const [, name] of bullet.matchAll(/`([^`\s]+\.(?:md|json|csv|decided))`/g)) {
        // The table covers files under <backlog>/. The project's own wiki pages and root CLAUDE.md, which archive keeps current, are not backlog files.
        if (name.startsWith('wiki/') || name === 'CLAUDE.md') continue;
        names.push(name);
      }
    }
  }
  return names;
}

test('every file name the plan scripts and the backlog path module use is a row of the table', () => {
  const names = writerNames();
  assert.ok(names.length >= 10, `only ${names.length} names found`);
  assert.deepEqual(missing(PLANS_FILES, names), []);
});

test('every file the skills and commands say they write is a row of the table', () => {
  const names = sectionNames();
  assert.ok(names.includes('validation.partial.md') && names.includes('ARCHIVED.md') && names.includes('review.md'), names.join(', '));
  assert.deepEqual(missing(PLANS_FILES, names), []);
});

test('the check fails when a row is removed', () => {
  const names = [...writerNames(), ...sectionNames()];
  for (const row of PLANS_FILES) {
    const base = row.path.split('/').pop();
    // Rows of one file name cover each other (an open slice and an archived one), so they are removed together.
    const rest = PLANS_FILES.filter((other) => other.path.split('/').pop() !== base);
    if (names.some((name) => name === row.path || name === base)) {
      assert.ok(missing(rest, names).length > 0, `removing ${row.path} left every name covered`);
    }
  }
});

test('decisions.md is a local, removed-by-archive row written by the run command', () => {
  const row = PLANS_FILES.find((entry) => entry.path === 'slices/<slice>/decisions.md');
  assert.ok(row, 'no decisions.md row');
  assert.deepEqual(row.lifecycle, ['local', 'removed by archive']);
  assert.match(row.writer, /\/jois-code:run/);
  assert.match(row.writer, /\/jois-code:apply/);
  assert.match(row.writer, /\/jois-code:archive/);
});

test('the printed .gitignore block re-includes exactly the committed and user-decides rows, so decisions.md stays ignored', async () => {
  const { gitignoreBlock } = await import(`${planUrl}/lib/skill-support/plans-files.mjs`);
  const block = gitignoreBlock({ dataDir: path.join(TOOLKIT, '.plans'), root: TOOLKIT });
  assert.ok(block, 'no block printed');
  const reIncluded = block.split('\n').filter((line) => line.startsWith('!') && line.includes('/*/slices/') && !line.endsWith('/'));
  const expected = PLANS_FILES.filter(
    (row) => row.path.startsWith('slices/') && !row.path.endsWith('/') && (row.lifecycle.includes('committed') || row.lifecycle.includes('user decides')),
  ).map((row) => `!.plans/*/${row.path.replace(/<slice>/g, '*')}`);
  assert.deepEqual(reIncluded, expected);
  const lines = block.split('\n');
  const reInclude = lines.indexOf('!.plans/*/slices/*/designs/');
  const ignoreRaw = lines.indexOf('.plans/*/slices/*/designs/*.dc.html');
  assert.ok(reInclude >= 0, 'the designs/ folder is re-included');
  assert.ok(ignoreRaw > reInclude, 'the .dc.html ignore line follows the re-include');
  assert.ok(!block.includes('decisions.md'), 'decisions.md must not be re-included');
});
