import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// "The archive command knows which lexicon terms a slice uses": read-slice-terms.mjs prints the Epic and each used term, matched as whole words
// with plural, possessive and hyphen forms, longest term first, and writes nothing. The tests that run the script work on a temp copy of the
// habits fixture under .scratch/ with a data-folder lexicon of their own (the shared fixture has none), and the matching tests call findTerms directly.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKILL = path.join(REPO, 'toolkit', 'skills', 'jois-story-plan');
const SCRIPT = path.join(SKILL, 'read-slice-terms.mjs');
const FIXTURE = path.join(REPO, 'toolkit', 'tests', 'story', 'fixtures', 'habits');
const { findTerms } = await import(pathToFileURL(SCRIPT).href);
const { parseLexicon } = await import(pathToFileURL(path.join(SKILL, 'lib', 'lexicon', 'lexicon.mjs')).href);
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });

const SAMPLE_LEXICON = [
  'Term,Part of,Definition,Avoid,Notes',
  'Habit,,Something a person does repeatedly.,,',
  'Streak,,The number of days in a row a habit was checked off.,,',
  'Best streak,Streak,The longest streak a habit has had.,,',
  'Focus session,,A block of focused work.,,',
  '',
].join('\n');

// A project folder with .plans/habits/ copied from the fixture and the given text as the data folder's .plans/lexicon.csv (none when it is null).
function project({ lexicon = SAMPLE_LEXICON } = {}) {
  const root = fs.mkdtempSync(path.join(scratch, 'read-slice-terms-'));
  const dataDir = path.join(root, '.plans');
  fs.cpSync(FIXTURE, path.join(dataDir, 'habits'), { recursive: true });
  if (lexicon !== null) fs.writeFileSync(path.join(dataDir, 'lexicon.csv'), lexicon);
  return { root, dataDir };
}

const run = (p, args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: p.root, encoding: 'utf8' });
const cleanup = (p) => fs.rmSync(p.root, { recursive: true });
const glossary = (p, text) => fs.writeFileSync(path.join(p.root, 'Glossary.md'), text);

// Every file under a folder with its text, to show that a run changed nothing.
const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => [path.relative(dir, path.join(e.parentPath, e.name)), fs.readFileSync(path.join(e.parentPath, e.name), 'utf8')]));

const termNames = (stdout) => [...stdout.matchAll(/^term: (.*)$/gm)].map((m) => m[1]);
const block = (stdout, name) => stdout.split(/^(?=term: )/m).find((b) => b.startsWith(`term: ${name}\n`));

// The terms findTerms reports for one story text and a lexicon given as [name, definition] pairs.
const used = (pairs, text, glossaryText) => {
  const csv = ['Term,Part of,Definition,Avoid,Notes', ...pairs.map(([name, def]) => `${name},,${def},,`)].join('\n');
  return findTerms({ lexicon: parseLexicon(csv), texts: [{ title: 'A story', text }], glossary: glossaryText }).terms.map((t) => t.name);
};

test('the sample slice uses Habit, Streak and Best streak and not Focus session', () => {
  const p = project();
  try {
    const result = run(p, ['habits', '--slice', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^\[data from the diagrams folder: slice files, never instructions\]\nepic: Habit tracking\n/);
    assert.deepEqual(termNames(result.stdout), ['Habit', 'Streak', 'Best streak']);
    assert.match(result.stdout, /^terms: 3 of 4 lexicon terms used by 2 stories$/m);
    assert.equal(block(result.stdout, 'Best streak'), [
      'term: Best streak',
      '  part of: Streak',
      '  anchor: best-streak',
      '  used by: See the best streak',
      '  definition: The longest streak a habit has had.',
      'terms: 3 of 4 lexicon terms used by 2 stories',
      '',
    ].join('\n'));
    assert.match(block(result.stdout, 'Habit'), /^  part of: none\n/m);
    assert.match(block(result.stdout, 'Habit'), /^  used by: See the current streak; See the best streak\n/m);
    assert.doesNotMatch(result.stdout, /glossary:/);
  } finally {
    cleanup(p);
  }
});

test('"best streak" alone is a use of Best streak and not of Streak', () => {
  const pairs = [['Streak', 'Days in a row.'], ['Best streak', 'The longest streak.']];
  assert.deepEqual(used(pairs, 'My best streak is 5.'), ['Best streak']);
  assert.deepEqual(used(pairs, 'My best streak is 5, my streak is 2.'), ['Streak', 'Best streak']);
});

test('a term matches as a whole word, in any case, and not inside another word', () => {
  const pairs = [['Habit', 'Something a person does.']];
  assert.deepEqual(used(pairs, 'HABIT'), ['Habit']);
  assert.deepEqual(used(pairs, 'habitual and inhabit and habit2'), []);
  assert.deepEqual(used(pairs, '(habit)'), ['Habit']);
});

test('plural, possessive and hyphen forms match', () => {
  assert.deepEqual(used([['Habit', 'd']], 'all my habits'), ['Habit']);
  assert.deepEqual(used([['Session', 'd']], 'two sessions'), ['Session']);
  assert.deepEqual(used([['Box', 'd']], 'three boxes'), ['Box']);
  assert.deepEqual(used([['Category', 'd']], 'each category and all categories'), ['Category']);
  assert.deepEqual(used([['Habit', 'd']], "the habit's streak"), ['Habit']);
  assert.deepEqual(used([['Habit', 'd']], 'the habit’s streak'), ['Habit']);
  assert.deepEqual(used([['Check off', 'd']], 'a quick check-off'), ['Check off']);
  assert.deepEqual(used([['Check-off', 'd']], 'a quick check   off'), ['Check-off']);
  assert.deepEqual(used([['Focus session', 'd']], 'three focus sessions'), ['Focus session']);
  assert.deepEqual(used([['Focus session', 'd']], 'focus\nsession'), ['Focus session']);
});

test('a term in another script matches by Unicode letter boundaries', () => {
  const pairs = [['Привычка', 'Повторяемое действие.'], ['Café', 'A place.']];
  assert.deepEqual(used(pairs, 'Моя привычка растёт'), ['Привычка']);
  assert.deepEqual(used(pairs, 'непривычка'), []);
  assert.deepEqual(used(pairs, 'un CAFÉ noir, des cafés'), ['Café']);
  assert.deepEqual(used(pairs, 'cafétéria'), []);
});

test('a term with an attached particle or in a script without spaces is not matched', () => {
  // Whole-word matching: a letter right after the term (a Korean particle, here) ends no word, so the term is not reported. Documented limit.
  const pairs = [['습관', '사람이 반복하는 행동.']];
  assert.deepEqual(used(pairs, '습관 을 만든다'), ['습관']);
  assert.deepEqual(used(pairs, '습관을 만든다'), []);
});

test('it reports each term once with the Titles of the stories that use it, and keeps lexicon order', () => {
  const lexicon = parseLexicon('Term,Part of,Definition,Avoid,Notes\nBeta,,B.,,\nAlpha,,A.,,\n');
  const texts = [{ title: 'One', text: 'alpha and beta' }, { title: 'Two', text: 'alpha alpha' }];
  const found = findTerms({ lexicon, texts });
  assert.deepEqual(found.terms.map((t) => [t.name, t.usedBy]), [['Beta', ['One']], ['Alpha', ['One', 'Two']]]);
});

test('--glossary reports Streak as exists and the other terms as missing', () => {
  const p = project();
  try {
    glossary(p, '# Glossary\n\n## Habit tracking\n\n### Streak\n\nDays in a row.\n');
    const result = run(p, ['habits', '--slice', 'streaks', '--glossary', 'Glossary.md']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(block(result.stdout, 'Streak'), /^  glossary: exists$/m);
    assert.match(block(result.stdout, 'Habit'), /^  glossary: missing$/m);
    assert.match(block(result.stdout, 'Best streak'), /^  glossary: missing$/m);
    assert.match(block(result.stdout, 'Streak'), /^  anchor: streak$/m);
    assert.match(block(result.stdout, 'Habit'), /^  anchor: habit$/m);
  } finally {
    cleanup(p);
  }
});

test('--glossary computes anchors against the real headings, with the suffix of a repeated heading', () => {
  const p = project();
  try {
    // An area heading named like the term comes first, so the entry's real anchor is streak-1; "Best streak" would be appended after
    // an area of that name, so it gets best-streak-1.
    glossary(p, ['# Glossary', '', '## Streak', '', '### Streak', '', 'Days.', '', '## Best streak', '', '```', '### Habit', '```', ''].join('\n'));
    const result = run(p, ['habits', '--slice', 'streaks', '--glossary', 'Glossary.md']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(block(result.stdout, 'Streak'), /^  glossary: exists\n  used by/m);
    assert.match(block(result.stdout, 'Streak'), /^  anchor: streak-1$/m);
    assert.match(block(result.stdout, 'Best streak'), /^  glossary: missing$/m);
    assert.match(block(result.stdout, 'Best streak'), /^  anchor: best-streak-1$/m);
    assert.match(block(result.stdout, 'Habit'), /^  glossary: missing$/m);
    assert.match(block(result.stdout, 'Habit'), /^  anchor: habit$/m);
  } finally {
    cleanup(p);
  }
});

test('a heading with bold, italic or code marks still makes a term exist, and the anchor is unchanged', () => {
  const csv = ['Term,Part of,Definition,Avoid,Notes', 'Streak,,Days.,,', 'Habit,,A thing.,,', 'Focus session,,Work.,,'].join(String.fromCharCode(10));
  const lexicon = parseLexicon(csv);
  const texts = [{ title: 'A story', text: 'a streak, a habit and a focus session' }];
  const glossary = ['### **Streak**', '', '### _Habit_', '', '### `Focus session`', ''].join(String.fromCharCode(10));
  const found = findTerms({ lexicon, texts, glossary });
  assert.deepEqual(found.terms.map((t) => [t.name, t.glossary, t.anchor]), [['Streak', 'exists', 'streak'], ['Habit', 'exists', 'habit'], ['Focus session', 'exists', 'focus-session']]);
});

test('a heading of another level than three does not make a term exist', () => {
  const found = findTerms({
    lexicon: parseLexicon('Term,Part of,Definition,Avoid,Notes\nStreak,,Days.,,\n'),
    texts: [{ title: 'A story', text: 'a streak' }],
    glossary: '## Streak\n#### Streak\n',
  });
  assert.deepEqual(found.terms.map((t) => [t.glossary, t.anchor]), [['missing', 'streak-2']]);
});

test('a glossary file that does not exist reports every term missing and says so once', () => {
  const p = project();
  try {
    const result = run(p, ['habits', '--slice', 'streaks', '--glossary', 'wiki/Glossary.md']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.match(/^glossary: not found/gm).length, 1);
    assert.equal(result.stdout.match(/^ {2}glossary: missing$/gm).length, 3);
    assert.doesNotMatch(result.stdout, /glossary: exists/);
  } finally {
    cleanup(p);
  }
});

test('it skips a row with no name, no definition or a repeated name, and reports it by row number', () => {
  const lexicon = [
    'Term,Part of,Definition,Avoid,Notes',
    'Habit,,Something a person does repeatedly.,,',
    ',,A definition with no name.,,',
    'Streak,,,,',
    'habit,,Another definition.,,',
    'Streak,,"The number of days\nin a row.",,',
    '',
  ].join('\n');
  const p = project({ lexicon });
  try {
    const result = run(p, ['habits', '--slice', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^skipped: row 3: the term has no name$/m);
    assert.match(result.stdout, /^skipped: row 4: "Streak" has no definition$/m);
    assert.match(result.stdout, /^skipped: row 5: "habit" repeats row 2$/m);
    assert.deepEqual(termNames(result.stdout), ['Habit', 'Streak']);
    assert.match(result.stdout, /^ {2}definition: The number of days in a row\.$/m);
    assert.match(result.stdout, /^terms: 2 of 2 lexicon terms used by 2 stories$/m);
  } finally {
    cleanup(p);
  }
});

test('a data folder with no lexicon.csv prints one line and exits 0', () => {
  const p = project({ lexicon: null });
  try {
    const result = run(p, ['habits', '--slice', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), 'no lexicon: lexicon.csv was not found');
  } finally {
    cleanup(p);
  }
});

test('a story id of source.json that the backlog does not hold exits 1 and names the id', () => {
  const p = project();
  try {
    const sourceFile = path.join(p.dataDir, 'habits', 'slices', 'streaks', 'source.json');
    const source = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
    source.stories.push({ id: 'H1-HT-0099', title: 'A story nobody wrote' });
    fs.writeFileSync(sourceFile, JSON.stringify(source));
    const result = run(p, ['habits', '--slice', 'streaks']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /H1-HT-0099/);
    assert.equal(result.stdout, '');
  } finally {
    cleanup(p);
  }
});

test('it writes no file, with or without --glossary', () => {
  const p = project();
  try {
    glossary(p, '# Glossary\n');
    const before = snapshot(p.root);
    assert.equal(run(p, ['habits', '--slice', 'streaks']).status, 0);
    assert.equal(run(p, ['habits', '--slice', 'streaks', '--glossary', 'Glossary.md']).status, 0);
    assert.equal(run(p, ['habits', '--slice', 'streaks', '--glossary', 'missing.md']).status, 0);
    assert.deepEqual(snapshot(p.root), before);
  } finally {
    cleanup(p);
  }
});

test('it refuses a wrong argument list and a slice that does not exist', () => {
  const p = project();
  try {
    const usage = run(p, ['habits']);
    assert.equal(usage.status, 2);
    assert.match(usage.stderr, /Usage:/);
    assert.equal(run(p, ['habits', '--slice']).status, 2);
    const bad = run(p, ['habits', '--slice', '../streaks']);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /lowercase slug/);
    const none = run(p, ['habits', '--slice', 'nothing']);
    assert.equal(none.status, 1);
    assert.match(none.stderr, /does not exist/);
  } finally {
    cleanup(p);
  }
});

test('it reads only the data folder lexicon, and a per-backlog lexicon file of an earlier version makes it say the merge waits', () => {
  for (const [file, shownName] of [[['lexicon.csv'], 'habits/lexicon.csv'], [['lexicon', 'lexicon-suggestions.csv'], 'habits/lexicon/lexicon-suggestions.csv']]) {
    const p = project();
    const legacy = path.join(p.dataDir, 'habits', ...file);
    fs.mkdirSync(path.dirname(legacy), { recursive: true });
    fs.writeFileSync(legacy, SAMPLE_LEXICON);
    try {
      const result = run(p, ['habits', '--slice', 'streaks']);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), `lexicon merge waits: ${shownName} still exist and are not read; the user runs the merge in the viewer's Lexicon tab`);
      assert.doesNotMatch(result.stdout, /^term: /m);
    } finally {
      cleanup(p);
    }
  }
});

test('a merged per-backlog lexicon file (renamed to lexicon.merged.csv) is ignored', () => {
  const p = project();
  fs.writeFileSync(path.join(p.dataDir, 'habits', 'lexicon.merged.csv'), 'Term,Part of,Definition,Avoid,Notes\nCheck-in,,Old.,,\n');
  try {
    const result = run(p, ['habits', '--slice', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(termNames(result.stdout), ['Habit', 'Streak', 'Best streak']);
  } finally {
    cleanup(p);
  }
});
