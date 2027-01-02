// The staleness check of the story-to-code sample (toolkit/sample/story-to-code/). It calls no model: it runs every saved stage
// through the toolkit's own checkers, so a format change that breaks a saved stage fails here and names the stage and the file.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadBacklog } from '../../skills/jois-story-plan/lib/backlog/model.mjs';
import { parseLimits } from '../../skills/jois-story-plan/diagrams/limits.js';
import { compareSource, scopeStories } from '../../skills/jois-story-plan/diagrams/source.js';
import { checkSlice, formatProblems } from '../../skills/jois-story-plan/diagrams/checks.js';
import { checkTasks } from '../../skills/jois-story-plan/diagrams/tasks.js';
import { parseDesignIndexCsv } from '../../skills/jois-story-plan/lib/design/design-index-csv.mjs';
import { buildDesignIndex, compareIndex, checkCoverage, parseDesignsText } from '../../skills/jois-story-plan/lib/skill-support/design-index.mjs';
import { compareContextMap, composeContextMap, epicNames } from '../../skills/jois-story-plan/diagrams/context-map.js';
import { parseLexicon, lexiconProblems } from '../../skills/jois-story-plan/lib/lexicon/lexicon.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_DIR = path.resolve(HERE, '..', '..', 'sample', 'story-to-code');
const SCRIPT_DIR = path.resolve(HERE, '..', '..', 'skills', 'jois-story-plan');
const STAGES = ['proposed', 'accepted', 'designed', 'planned', 'built', 'validated', 'archived'];
const BACKLOG = 'habits';
const SLICE = 'streaks';
const limits = parseLimits(fs.readFileSync(path.join(HERE, '..', '..', 'skills', 'jois-story-plan', 'references', 'diagram-conventions.md'), 'utf8'));

const lf = (text) => text.replace(/\r\n/g, '\n');
const plans = (file) => `.plans/${BACKLOG}/${file}`;
const sliceFile = (name) => plans(`slices/${SLICE}/${name}`);
const recordFile = (name) => plans(`slices/archived/${SLICE}/${name}`);
const FIGCRAFT_FILE = 'designs/mock-app/habits-pages.figcraft';
const PACK = sliceFile('designs/habits-pages');

const BINARY = /\.(png|figcraft)$/;

// Every text file the stages up to and including `stage` write, as relative path -> text (a later stage overwrites an earlier one).
function filesAt(stage) {
  const files = new Map();
  for (const name of STAGES.slice(0, STAGES.indexOf(stage) + 1)) {
    const root = path.join(SAMPLE_DIR, 'stages', name);
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name !== 'built.patch' && !BINARY.test(entry.name)) files.set(path.relative(root, full).replace(/\\/g, '/'), lf(fs.readFileSync(full, 'utf8')));
      }
    };
    // Archive deletes the slice's working files and moves its record to slices/archived/.
    if (name === 'archived') for (const file of [...files.keys()].filter((f) => f.startsWith(sliceFile('')))) files.delete(file);
    walk(root);
  }
  return files;
}

const INITIALS = JSON.parse(filesAt('proposed').get('.plans/habits/backlog.json')).initials;
// The lexicon belongs to the data folder, not to a backlog, so it sits directly in .plans/.
const LEXICON = '.plans/lexicon.csv';

test('every stage folder holds the files the spec lists', () => {
  const expected = {
    proposed: [plans('backlog.json'), plans('user-stories/proposals.csv'), LEXICON],
    accepted: [plans('user-stories.csv')],
    designed: [plans('designs.json'), plans('design-index.csv'), FIGCRAFT_FILE],
    planned: [sliceFile(`UC-${SLICE}.md`), sliceFile('tasks.md'), sliceFile('source.json'), `${PACK}/pack.json`],
    built: [sliceFile('tasks.md'), sliceFile('review.md'), 'built.patch'],
    validated: [sliceFile('validation.md')],
    archived: [recordFile('ARCHIVED.md'), recordFile('source.json')],
  };
  for (const [stage, names] of Object.entries(expected)) {
    for (const name of names) assert.ok(fs.existsSync(path.join(SAMPLE_DIR, 'stages', stage, name)), `stage ${stage}: ${name} is missing`);
  }
  const archivedWiki = path.join(SAMPLE_DIR, 'stages', 'archived', 'wiki');
  assert.ok(fs.readdirSync(archivedWiki).length > 0, 'stage archived: no wiki pages');
});

test('the proposals and the accepted backlog load with their initials', () => {
  const proposals = loadBacklog(filesAt('proposed').get(plans('user-stories/proposals.csv')), { placeholderIds: true, initials: INITIALS });
  assert.ok(proposals.stories.length > 0, 'stage proposed: no proposed story');
  const backlog = loadBacklog(filesAt('accepted').get(plans('user-stories.csv')), { initials: INITIALS });
  assert.equal(backlog.stories.length, proposals.stories.length, 'stage accepted: every proposal moved into the backlog');
  for (const story of backlog.stories) assert.match(story.code, new RegExp(`^${INITIALS}-[A-Z0-9]+-\\d{4}$`), `stage accepted: the ID of "${story.title}"`);
});

for (const stage of ['planned', 'built', 'validated']) {
  test(`stage ${stage}: the slice passes the checkers and its stories are in the backlog`, () => {
    const files = filesAt(stage);
    const backlogText = files.get(plans('user-stories.csv'));
    const backlog = loadBacklog(backlogText, { initials: INITIALS }).stories;
    const document = files.get(sliceFile(`UC-${SLICE}.md`));
    const source = JSON.parse(files.get(sliceFile('source.json')));

    // The recorded slice was planned with the code base read (the writer's --repo), so its repo-level rules apply.
    const checked = checkSlice({ slice: SLICE, files: { [`UC-${SLICE}.md`]: document }, stories: scopeStories(backlog, source.scope), limits, repo: {} });
    assert.deepEqual(formatProblems(checked.problems), [], `stage ${stage}: UC-${SLICE}.md`);

    const tasks = checkTasks({ tasksText: files.get(sliceFile('tasks.md')), document, slice: SLICE });
    assert.deepEqual(tasks.map((p) => p.message), [], `stage ${stage}: tasks.md`);

    const compared = compareSource(source, backlog);
    assert.deepEqual(compared.stories.map((s) => [s.title, s.status]), source.stories.map((s) => [s.title, 'ok']), `stage ${stage}: source.json hashes match the backlog`);
    assert.equal(compared.stale, false, `stage ${stage}: source.json is up to date`);
  });
}

test('stage planned: the context map covers the backlog Epics and its text is the generated one', () => {
  const files = filesAt('planned');
  const map = JSON.parse(files.get(plans('context-map.json')));
  const epics = epicNames(loadBacklog(files.get(plans('user-stories.csv')), { initials: INITIALS }).stories);
  assert.deepEqual(compareContextMap(map, epics), { missing: [], unknown: [] }, 'stage planned: context-map.json');
  assert.equal(files.get(plans('context-map.md')), composeContextMap(map), 'stage planned: context-map.md');
});

test('stage built: tasks.md is ticked, and stage archived marks the slice', () => {
  assert.doesNotMatch(filesAt('built').get(sliceFile('tasks.md')), /- \[ \]/, 'stage built: tasks.md has an unticked task');
  const archived = filesAt('archived');
  assert.match(archived.get(recordFile('ARCHIVED.md')), /streaks/, 'stage archived: ARCHIVED.md names the slice');
  const backlog = loadBacklog(archived.get(plans('user-stories.csv')), { initials: INITIALS }).stories;
  assert.equal(compareSource(JSON.parse(archived.get(recordFile('source.json'))), backlog).stale, false, 'stage archived: source.json is up to date');
});

test('the designed stage names a FigCraft file it holds, and the planned stage holds a complete pack of every screen in the index', () => {
  const stageFile = (stage, file) => path.join(SAMPLE_DIR, 'stages', stage, file);
  const designs = JSON.parse(filesAt('designed').get(plans('designs.json')));
  assert.equal(designs.canvases[designs.pages].file, FIGCRAFT_FILE, 'stage designed: designs.json names the saved file');
  // A .figcraft file is a zip archive, so a file that git converted to other line endings no longer starts and reads like one.
  assert.equal(fs.readFileSync(stageFile('designed', FIGCRAFT_FILE)).subarray(0, 4).toString('latin1'), 'PK\u0003\u0004', 'stage designed: the FigCraft file is intact');

  const pack = JSON.parse(filesAt('planned').get(`${PACK}/pack.json`));
  const index = lf(fs.readFileSync(stageFile('designed', plans('design-index.csv')), 'utf8'));
  const screens = [...new Set(index.match(/streaks-list-[a-z-]+/g))].sort();
  assert.deepEqual(pack.screens.map((s) => [s.screen, s.result]), screens.map((s) => [s, 'complete']), 'stage planned: pack.json');
  for (const screen of screens) for (const ext of ['png', 'html', 'json']) assert.ok(pack.files.includes(`${screen}.${ext}`), `stage planned: ${screen}.${ext} is not in pack.json`);
  for (const file of pack.files) assert.ok(fs.existsSync(stageFile('planned', `${PACK}/${file}`)), `stage planned: ${file} is missing`);
  for (const screen of screens) {
    assert.equal(fs.readFileSync(stageFile('planned', `${PACK}/${screen}.png`)).subarray(0, 8).toString('latin1'), '\u0089PNG\r\n\u001a\n', `stage planned: ${screen}.png is intact`);
  }
});

test('no stage holds a claude.ai link or a machine path', () => {
  const isPrivate = /claude\.ai|[A-Za-z]:[\\/]+Users[\\/]|\/(Users|home)\//;
  for (const stage of STAGES) for (const [file, text] of filesAt(stage)) assert.doesNotMatch(text, isPrivate, `stage ${stage}: ${file}`);
  assert.doesNotMatch(fs.readFileSync(path.join(SAMPLE_DIR, 'stages', 'built', 'built.patch'), 'utf8'), isPrivate, 'stage built: built.patch');
});

// A temp folder under the repo's .scratch/ (git ignores it), as the rule for the files tests create asks; the system temp folder otherwise.
function scratchDir() {
  let dir = HERE;
  while (!fs.existsSync(path.join(dir, '.git')) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  const base = fs.existsSync(path.join(dir, '.git')) ? path.join(dir, '.scratch') : path.join(path.resolve(dir), '.scratch');
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, 'sample-stages-'));
}

test('stage built: built.patch applies to the baseline app with git am', () => {
  const dir = scratchDir();
  try {
    for (const name of ['app', 'wiki', 'CLAUDE.md']) {
      fs.cpSync(path.join(SAMPLE_DIR, name), path.join(dir, name), { recursive: true, filter: (src) => !/node_modules|[\\/]dist([\\/]|$)/.test(src) });
    }
    // A checkout with core.autocrlf may hold CRLF, and the patch is LF, so read the copy as LF like the pinned sample does.
    const toLf = (target) => {
      for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
        const full = path.join(target, entry.name);
        if (entry.isDirectory()) toLf(full);
        else fs.writeFileSync(full, lf(fs.readFileSync(full, 'utf8')));
      }
    };
    toLf(dir);
    const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    for (const args of [['init', '-q', '-b', 'sample'], ['config', 'user.name', 'Test'], ['config', 'user.email', 'test@example.invalid'], ['config', 'core.autocrlf', 'false'], ['add', '-A'], ['commit', '-q', '-m', 'baseline']]) {
      const r = git(...args);
      assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    }
    const am = git('am', '--quiet', path.join(SAMPLE_DIR, 'stages', 'built', 'built.patch'));
    assert.equal(am.status, 0, `stage built: built.patch does not apply to the baseline app: ${am.stderr}`);
    assert.ok(fs.existsSync(path.join(dir, 'app', 'src', 'streak.ts')), 'stage built: the patch adds app/src/streak.ts');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// The first of these commands that starts, or null. The build script is PowerShell, so a machine without it cannot run the next test.
function firstRunnable(commands, args) {
  return commands.find((command) => spawnSync(command, args, { encoding: 'utf8' }).status === 0) ?? null;
}

const POWERSHELL = firstRunnable(['pwsh', 'powershell'], ['-NoProfile', '-Command', 'exit 0']);

test('a mock repo built at validated passes the docs check and records the commit it is at', { skip: POWERSHELL ? false : 'neither pwsh nor powershell is installed, and build-mock-repo.ps1 needs one' }, () => {
  const dir = scratchDir();
  try {
    const script = path.join(SAMPLE_DIR, 'build-mock-repo.ps1');
    const build = spawnSync(POWERSHELL, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Stage', 'validated', '-Reset', '-NoInstall', '-Path', dir], { encoding: 'utf8' });
    assert.equal(build.status, 0, `build-mock-repo.ps1 -Stage validated failed: ${build.stderr}`);

    const python = firstRunnable(['python', 'python3'], ['--version']);
    assert.ok(python, 'python is needed to run scripts/check_docs.py');
    const docs = spawnSync(python, [path.join('scripts', 'check_docs.py')], { cwd: dir, encoding: 'utf8' });
    assert.equal(docs.status, 0, `the docs check fails in the built mock repo: ${docs.stdout}${docs.stderr}`);

    const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).stdout.trim();
    assert.match(head, /^[0-9a-f]{40}$/, 'git rev-parse HEAD in the built mock repo');
    const recorded = (file, label) => {
      const text = lf(fs.readFileSync(path.join(dir, sliceFile(file)), 'utf8'));
      return text.match(new RegExp(`^${label}: ([0-9a-f]{40})$`, 'm'))?.[1];
    };
    assert.equal(recorded('review.md', 'Reviewed commit'), head, 'review.md: Reviewed commit is not HEAD');
    assert.equal(recorded('validation.md', 'Tested commit'), head, 'validation.md: Tested commit is not HEAD');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a mock repo built at archived holds only the record of the slice and passes the docs check', { skip: POWERSHELL ? false : 'neither pwsh nor powershell is installed, and build-mock-repo.ps1 needs one' }, () => {
  const dir = scratchDir();
  try {
    const script = path.join(SAMPLE_DIR, 'build-mock-repo.ps1');
    const build = spawnSync(POWERSHELL, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Stage', 'archived', '-Reset', '-NoInstall', '-Path', dir], { encoding: 'utf8' });
    assert.equal(build.status, 0, `build-mock-repo.ps1 -Stage archived failed: ${build.stderr}`);
    assert.deepEqual(fs.readdirSync(path.join(dir, plans('slices'))), ['archived'], 'the working files of the slice are gone');
    assert.deepEqual(fs.readdirSync(path.join(dir, recordFile(''))).sort(), ['ARCHIVED.md', 'source.json']);
    const docs = spawnSync(firstRunnable(['python', 'python3'], ['--version']), [path.join('scripts', 'check_docs.py')], { cwd: dir, encoding: 'utf8' });
    assert.equal(docs.status, 0, `the docs check fails in the built mock repo: ${docs.stdout}${docs.stderr}`);
    const saved = fs.readFileSync(path.join(SAMPLE_DIR, 'stages', 'designed', FIGCRAFT_FILE));
    assert.ok(saved.equals(fs.readFileSync(path.join(dir, FIGCRAFT_FILE))), 'the FigCraft file reaches the mock repo unchanged');
    assert.equal(spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' }).stdout, '', 'the working tree is clean');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the designed stage holds an index that matches the accepted backlog and has an artboard for every criterion', () => {
  const files = filesAt('designed');
  const stories = loadBacklog(files.get(plans('user-stories.csv')), { initials: INITIALS }).stories;
  const index = buildDesignIndex(parseDesignIndexCsv(files.get(plans('design-index.csv'))));
  const stale = compareIndex(index, stories, parseDesignsText(files.get(plans('designs.json'))));
  assert.equal(stale.stale, false, 'stage designed: the index is stale against the backlog');
  const coverage = checkCoverage(index);
  assert.deepEqual([coverage.noArtboard.length, coverage.noErrorArtboard.length], [0, 0], 'stage designed: a criterion has no artboard');
});

test('the proposed stage holds a lexicon that passes the lexicon rules', () => {
  const lexicon = parseLexicon(filesAt('proposed').get(LEXICON));
  assert.deepEqual(lexiconProblems(lexicon), [], 'stage proposed: .plans/lexicon.csv');
  assert.deepEqual(lexicon.terms.map((t) => t.name), ['Habit', 'Streak', 'Best streak', 'Focus session'], 'stage proposed: the terms of lexicon.csv');
});

test('read-slice-terms.mjs on the planned stage reports Habit, Streak and Best streak and not Focus session', () => {
  const dir = scratchDir();
  try {
    for (const [file, text] of filesAt('planned')) {
      const target = path.join(dir, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
    }
    const run = spawnSync(process.execPath, [path.join(SCRIPT_DIR, 'read-slice-terms.mjs'), BACKLOG, '--slice', SLICE], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 0, `read-slice-terms.mjs failed: ${run.stderr}`);
    const terms = [...run.stdout.matchAll(/^term: (.*)$/gm)].map((m) => m[1]);
    assert.deepEqual(terms, ['Habit', 'Streak', 'Best streak'], 'stage planned: the terms the streaks slice uses');
    assert.doesNotMatch(run.stdout, /^term: Focus session$/m, 'stage planned: Focus session is not used by the streaks slice');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
