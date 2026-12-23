import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The two scripts of jois-doc-comments, run as the skill runs them: in the reports folder, one folder per test.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKILL = path.join(ROOT, 'toolkit', 'skills', 'jois-doc-comments');
const SCRATCH = path.join(ROOT, '.scratch');
const REPORT = 'week 12.md';

const comment = (id, number, fields = {}) => ({
  id, report: REPORT, number, quote: `quote ${number}`, heading: 'Risks', before: 'b ', after: ' a', text: `comment ${number}`,
  status: 'open', revision: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', replies: [], ...fields,
});
const reply = (author, text, fields = {}) => ({ id: `r-${text}`, author, text, at: '2026-01-01T00:00:00.000Z', ...fields });

// A reports folder with the report and its comments; `comments` null leaves the comments file out.
function folder(t, comments = [comment('c1', 1)]) {
  fs.mkdirSync(SCRATCH, { recursive: true });
  const dir = fs.mkdtempSync(path.join(SCRATCH, 'doc-comments-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, REPORT), '# Week\n');
  if (comments) fs.writeFileSync(path.join(dir, '.doc-comments.json'), JSON.stringify({ version: 1, comments }));
  return dir;
}

const run = (script, cwd, args, input = '') => spawnSync(process.execPath, [path.join(SKILL, script), ...args], { cwd, input, encoding: 'utf8' });
const read = (cwd, name = 'week 12') => run('read-comments.mjs', cwd, [name]);
const write = (cwd, answers, name = 'week 12') => run('write-answers.mjs', cwd, [name], JSON.stringify(answers));
const fileText = (cwd) => fs.readFileSync(path.join(cwd, '.doc-comments.json'), 'utf8');
const stored = (cwd) => Object.fromEntries(JSON.parse(fileText(cwd)).comments.map((c) => [c.id, c]));
const answer = (id, fields = {}) => ({ id, revision: 1, reply: 'Done.', ...fields });

for (const name of ['week 12', 'week 12.md', 'week 12.MD']) {
  test(`reads the report named "${name}"`, (t) => {
    const out = read(folder(t), name);

    assert.equal(out.status, 0, out.stderr);
    const { report, comments } = JSON.parse(out.stdout);
    assert.equal(report, REPORT);
    assert.deepEqual(comments.map((c) => c.id), ['c1']);
  });
}

test('lists only the open comments of the report, with the text they are about now', (t) => {
  const changed = reply('claude', 'Reworded.', { change: { before: 'quote 2', after: 'new words' } });
  const dir = folder(t, [
    comment('c2', 2, { replies: [changed, reply('user', 'Shorter.')] }),
    comment('c1', 1),
    comment('c3', 3, { status: 'resolved' }),
    comment('c4', 4, { status: 'addressed' }),
    comment('other', 1, { report: 'notes.md' }),
  ]);

  const { comments } = JSON.parse(read(dir).stdout);

  assert.deepEqual(comments.map((c) => [c.number, c.current, c.waits]), [[1, 'quote 1', false], [2, 'new words', false]]);
  assert.deepEqual(Object.keys(comments[0]).sort(), ['after', 'before', 'current', 'heading', 'id', 'number', 'quote', 'replies', 'revision', 'text', 'waits']);
});

test('a comment whose last reply is a question of Claude waits, until the user replies', (t) => {
  const question = reply('claude', 'Which date?', { question: true });
  const dir = folder(t, [comment('c1', 1, { replies: [question] }), comment('c2', 2, { replies: [question, reply('user', '1 May')] })]);

  const { comments } = JSON.parse(read(dir).stdout);

  assert.deepEqual(comments.map((c) => c.waits), [true, false]);
});

for (const name of ['../week 12', 'sub\\week 12', '..']) {
  test(`both scripts refuse the name "${name}"`, (t) => {
    const dir = folder(t);
    const before = fileText(dir);

    for (const out of [read(dir, name), write(dir, [answer('c1')], name)]) {
      assert.equal(out.status, 1);
      assert.match(out.stderr, /cannot hold a path/);
    }
    assert.equal(fileText(dir), before);
  });
}

test('says that the report is missing', (t) => {
  const out = read(folder(t), 'month');

  assert.equal(out.status, 1);
  assert.match(out.stderr, /no report month\.md/);
});

test('says that the comments file is missing, and writes none', (t) => {
  const dir = folder(t, null);

  for (const out of [read(dir), write(dir, [answer('c1')])]) {
    assert.equal(out.status, 1);
    assert.match(out.stderr, /no comments file \.doc-comments\.json/);
  }
  assert.equal(fs.existsSync(path.join(dir, '.doc-comments.json')), false);
});

test('stops on a broken comments file and leaves it as it is', (t) => {
  const dir = folder(t);
  fs.writeFileSync(path.join(dir, '.doc-comments.json'), '{ broken');

  for (const out of [read(dir), write(dir, [answer('c1')])]) {
    assert.equal(out.status, 1);
    assert.match(out.stderr, /\.doc-comments\.json is not valid JSON/);
  }
  assert.equal(fileText(dir), '{ broken');
});

test('the wrong number of arguments is a usage error', (t) => {
  const dir = folder(t);

  for (const script of ['read-comments.mjs', 'write-answers.mjs']) {
    assert.equal(run(script, dir, []).status, 2);
    assert.equal(run(script, dir, ['week', '12']).status, 2);
  }
});

test('stores a change and a question', (t) => {
  const dir = folder(t, [comment('c1', 1), comment('c2', 2)]);

  const out = write(dir, [answer('c1', { after: 'new words' }), answer('c2', { reply: 'Which date?', question: true })]);

  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /Comment 1: addressed\./);
  assert.match(out.stdout, /Comment 2: question stored, status stays open\./);
  const { c1, c2 } = stored(dir);
  assert.equal(c1.status, 'addressed');
  assert.deepEqual(c1.replies[0].change, { before: 'quote 1', after: 'new words' });
  assert.equal(c2.status, 'open');
  assert.equal(c2.replies[0].question, true);
});

test('keeps a comment open when the user changed it since it was read', (t) => {
  const dir = folder(t, [comment('c1', 1, { revision: 2, replies: [reply('user', 'Also the date.')] })]);

  const out = write(dir, [answer('c1')]);

  assert.match(out.stdout, /Comment 1: answer stored, kept open because the user changed it\./);
  assert.equal(stored(dir).c1.status, 'open');
  assert.deepEqual(stored(dir).c1.replies.map((r) => r.author), ['user', 'claude']);
});

test('drops the answer to a deleted comment and stores the others', (t) => {
  const dir = folder(t);

  const out = write(dir, [answer('gone'), answer('c1')]);

  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /Comment id gone: dropped, it was deleted\./);
  assert.deepEqual(Object.keys(stored(dir)), ['c1']);
  assert.equal(stored(dir).c1.status, 'addressed');
});

const BAD_ANSWERS = {
  'a missing id': { revision: 1, reply: 'Done.' },
  'a missing revision': { id: 'c2', reply: 'Done.' },
  'a blank reply': answer('c2', { reply: '  ' }),
  'a question together with after': answer('c2', { question: true, after: 'x' }),
  'an unknown field': answer('c2', { aftr: 'x' }),
  'a repeated id': answer('c1'),
  'a comment of another report': answer('other'),
};

for (const [what, bad] of Object.entries(BAD_ANSWERS)) {
  test(`writes none of the answers when one has ${what}`, (t) => {
    const dir = folder(t, [comment('c1', 1), comment('c2', 2), comment('other', 1, { report: 'notes.md' })]);
    const before = fileText(dir);

    const out = write(dir, [answer('c1'), bad]);

    assert.equal(out.status, 1);
    assert.match(out.stderr, /Nothing was written/);
    assert.equal(fileText(dir), before);
  });
}

test('writes nothing for input that is not JSON', (t) => {
  const dir = folder(t);
  const before = fileText(dir);

  const out = run('write-answers.mjs', dir, ['week 12'], '[{');

  assert.equal(out.status, 1);
  assert.match(out.stderr, /not valid JSON/);
  assert.equal(fileText(dir), before);
});
