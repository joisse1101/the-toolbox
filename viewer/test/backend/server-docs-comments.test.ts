import type { AddressInfo } from 'node:net';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tempConfig } from '../helpers/temp-config.ts';
import type { CommentsReply } from '#shared/types.ts';

// Mock data only: temp folders of made-up reports, temp git repositories and a temp config, never the real one. The system
// temp folder is used because git ignores the project's scratch folder.
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'server-docs-comments-test-')));
const dataDir = path.join(tmp, 'data');
fs.mkdirSync(dataDir);
// Git reads no config of the user or the machine, and looks for no repository above the temp folder.
const gitConfig = path.join(tmp, 'gitconfig');
fs.writeFileSync(gitConfig, '');
process.env.GIT_CONFIG_GLOBAL = gitConfig;
process.env.GIT_CONFIG_NOSYSTEM = '1';
process.env.GIT_CEILING_DIRECTORIES = tmp;
const configFile = tempConfig(dataDir);
process.env.VIEWER_CONFIG = configFile;
const { server, setFolderOpener } = await import('#backend/server.ts');

const opened: string[] = [];
setFolderOpener((folder) => { opened.push(folder); });

const HEADER = { 'X-Requested-With': 'the-toolbox' };
const FILE = '.doc-comments.json';
const IGNORE_LINE = `/${FILE}`;
const REPORTS: Record<string, string> = { 'week.md': '# Week\n\nThe task is Completed.\n', 'month.md': '# Month\n' };
const NEW_COMMENT = { report: 'week.md', quote: 'Completed', heading: 'Week', before: 'The task is ', after: '.', text: 'Which task?' };

let origin: string;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(path.dirname(configFile), { recursive: true, force: true });
});

// Sends a request with the header; a string body goes as it is.
async function call(method: string, url: string, body?: unknown, headers: Record<string, string> = HEADER) {
  const text = typeof body === 'string' || body === undefined ? body : JSON.stringify(body);
  const res = await fetch(`${origin}/api/docs${url}`, { method, headers, body: text });
  return { status: res.status, body: await res.json() };
}

// A successful write or read of the comments.
async function ok(method: string, url: string, body?: unknown): Promise<CommentsReply> {
  const res = await call(method, url, body);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body;
}

function makeFolder(name: string): string {
  const folder = path.join(tmp, name);
  fs.mkdirSync(folder, { recursive: true });
  for (const [report, content] of Object.entries(REPORTS)) fs.writeFileSync(path.join(folder, report), content);
  return folder;
}

async function link(folder: string): Promise<void> {
  assert.equal((await call('PUT', '/folder', { dir: folder })).status, 200);
}

async function linkNew(name: string): Promise<string> {
  const folder = makeFolder(name);
  await link(folder);
  return folder;
}

const read = (folder: string, name: string) => fs.readFileSync(path.join(folder, name), 'utf8');
const has = (folder: string, name: string) => fs.existsSync(path.join(folder, name));
const assertReportsUnchanged = (folder: string) => {
  for (const [report, content] of Object.entries(REPORTS)) assert.equal(read(folder, report), content, report);
};

// Writes the comments file as the doc comments skill would, to reach states that no route of the server leads to.
function writeFileAsClaude(folder: string, change: (comment: CommentsReply['comments'][number]) => void): void {
  const file = JSON.parse(read(folder, FILE));
  change(file.comments[0]);
  fs.writeFileSync(path.join(folder, FILE), JSON.stringify(file));
}

const claudeReply = { id: 'r-claude', author: 'claude' as const, text: 'Done.', at: '2026-01-01T00:00:00.000Z' };

test('unlinked: every comment route and the open route are not found', async () => {
  const requests: [string, string, unknown?][] = [
    ['GET', '/comments'], ['POST', '/comments', NEW_COMMENT], ['PATCH', '/comments/a', { text: 'x' }], ['DELETE', '/comments/a'],
    ['POST', '/comments/a/replies', { text: 'x' }], ['PATCH', '/comments/a/replies/b', { text: 'x' }], ['DELETE', '/comments/a/replies/b'],
    ['POST', '/comments/resolve-addressed', { report: 'week.md' }], ['POST', '/open'],
  ];
  for (const [method, url, body] of requests) {
    assert.equal((await call(method, url, body)).status, 404, `${method} ${url}`);
  }
  assert.deepEqual(opened, []);
});

test('a folder with no comments file reads as no comments and stays as it was', async () => {
  const folder = await linkNew('none');

  assert.deepEqual(await ok('GET', '/comments'), { status: 'ok', comments: [] });

  assert.deepEqual(fs.readdirSync(folder).sort(), ['month.md', 'week.md']);
});

test('adding a comment stores it with an id, a number and a time, and caps the context at 40 characters', async () => {
  const folder = await linkNew('add');
  const long = { ...NEW_COMMENT, before: `x${'b'.repeat(40)}`, after: `${'a'.repeat(40)}x` };

  const first = await ok('POST', '/comments', long);
  const second = await ok('POST', '/comments', NEW_COMMENT);

  const [comment] = first.comments;
  assert.match(comment.id, /^[0-9a-f-]{36}$/);
  assert.equal(comment.createdAt, new Date(comment.createdAt).toISOString());
  assert.equal(comment.before, 'b'.repeat(40));
  assert.equal(comment.after, 'a'.repeat(40));
  assert.deepEqual([comment.number, comment.status, comment.revision, comment.text], [1, 'open', 1, 'Which task?']);
  assert.equal(second.comments[1].number, 2);
  assert.deepEqual(await ok('GET', '/comments'), second);
  assert.equal('gitTracked' in second, false);
  assert.deepEqual(JSON.parse(read(folder, FILE)).comments, second.comments);
  assertReportsUnchanged(folder);
});

test('a comment on a report that the list does not hold is not found', async () => {
  const folder = await linkNew('unlisted');
  fs.writeFileSync(path.join(folder, 'notes.txt'), 'notes');

  for (const report of ['gone.md', 'notes.txt', '../add/week.md', '']) {
    const res = await call('POST', '/comments', { ...NEW_COMMENT, report });
    assert.equal(res.status, 404, report);
    assert.equal(res.body.code, 'not-found', report);
  }
  assert.equal(has(folder, FILE), false);
});

test('editing, resolving, reopening and deleting a comment change only that comment', async () => {
  const folder = await linkNew('change');
  await ok('POST', '/comments', NEW_COMMENT);
  const { comments: [first, second] } = await ok('POST', '/comments', { ...NEW_COMMENT, report: 'month.md' });

  const edited = await ok('PATCH', `/comments/${first.id}`, { text: 'Which one?' });
  const resolved = await ok('PATCH', `/comments/${first.id}`, { status: 'resolved' });
  const reopened = await ok('PATCH', `/comments/${first.id}`, { status: 'open' });
  const deleted = await ok('DELETE', `/comments/${first.id}`);

  assert.equal(edited.comments[0].text, 'Which one?');
  assert.equal(resolved.comments[0].status, 'resolved');
  assert.equal(reopened.comments[0].status, 'open');
  assert.deepEqual(deleted.comments, [second]);
  assertReportsUnchanged(folder);
});

test('a reply opens a resolved comment again, and an own reply can be edited and deleted', async () => {
  const folder = await linkNew('replies');
  const { comments: [{ id }] } = await ok('POST', '/comments', NEW_COMMENT);
  await ok('PATCH', `/comments/${id}`, { status: 'resolved' });

  const replied = await ok('POST', `/comments/${id}/replies`, { text: 'Not yet.' });
  const [reply] = replied.comments[0].replies;
  const edited = await ok('PATCH', `/comments/${id}/replies/${reply.id}`, { text: 'Still not.' });
  const deleted = await ok('DELETE', `/comments/${id}/replies/${reply.id}`);

  assert.deepEqual([replied.comments[0].status, reply.author, reply.text], ['open', 'user', 'Not yet.']);
  assert.equal(edited.comments[0].replies[0].text, 'Still not.');
  assert.deepEqual(deleted.comments[0].replies, []);
  assertReportsUnchanged(folder);
});

test('resolve all addressed resolves the addressed comments of that report only', async () => {
  const folder = await linkNew('resolve');
  await ok('POST', '/comments', NEW_COMMENT);
  await ok('POST', '/comments', NEW_COMMENT);
  writeFileAsClaude(folder, (comment) => { comment.status = 'addressed'; });

  const other = await ok('POST', '/comments/resolve-addressed', { report: 'month.md' });
  const done = await ok('POST', '/comments/resolve-addressed', { report: 'week.md' });

  assert.deepEqual(other.comments.map((c) => c.status), ['addressed', 'open']);
  assert.deepEqual(done.comments.map((c) => c.status), ['resolved', 'open']);
  assertReportsUnchanged(folder);
});

test('a write keeps what another program wrote since the last read', async () => {
  const folder = await linkNew('between');
  await ok('POST', '/comments', NEW_COMMENT);
  writeFileAsClaude(folder, (comment) => { comment.replies.push(claudeReply); });

  const reply = await ok('POST', '/comments', NEW_COMMENT);

  assert.deepEqual(reply.comments[0].replies, [claudeReply]);
  assert.equal(reply.comments.length, 2);
});

test('a comment or a reply that is gone answers 404 and leaves the file', async () => {
  const folder = await linkNew('gone-comment');
  const { comments: [{ id }] } = await ok('POST', '/comments', NEW_COMMENT);
  const before = read(folder, FILE);

  const requests: [string, string, unknown?][] = [
    ['PATCH', '/comments/nope', { text: 'x' }], ['PATCH', '/comments/nope', { status: 'resolved' }], ['DELETE', '/comments/nope'],
    ['POST', '/comments/nope/replies', { text: 'x' }], ['PATCH', `/comments/${id}/replies/nope`, { text: 'x' }],
    ['DELETE', `/comments/${id}/replies/nope`],
  ];
  for (const [method, url, body] of requests) {
    const res = await call(method, url, body);
    assert.equal(res.status, 404, `${method} ${url}`);
    assert.equal(res.body.code, 'not-found', `${method} ${url}`);
  }
  assert.equal(read(folder, FILE), before);
});

test('a comment that is not open and a reply of Claude are refused with 409', async () => {
  const folder = await linkNew('refusals');
  const { comments: [{ id }] } = await ok('POST', '/comments', NEW_COMMENT);
  writeFileAsClaude(folder, (comment) => {
    comment.status = 'addressed';
    comment.replies.push(claudeReply);
  });
  const before = read(folder, FILE);

  const cases: [string, string, unknown, string][] = [
    ['PATCH', `/comments/${id}`, { text: 'x' }, 'not-open'],
    ['DELETE', `/comments/${id}`, undefined, 'not-open'],
    ['PATCH', `/comments/${id}/replies/r-claude`, { text: 'x' }, 'not-yours'],
    ['DELETE', `/comments/${id}/replies/r-claude`, undefined, 'not-yours'],
  ];
  for (const [method, url, body, code] of cases) {
    const res = await call(method, url, body);
    assert.equal(res.status, 409, `${method} ${url}`);
    assert.equal(res.body.code, code, `${method} ${url}`);
    assert.equal(typeof res.body.error, 'string');
  }
  assert.equal(read(folder, FILE), before);
});

test('a bad body answers 400 with a code and writes nothing', async () => {
  const folder = await linkNew('bad-body');
  const { comments: [{ id }] } = await ok('POST', '/comments', NEW_COMMENT);
  const before = read(folder, FILE);

  const requests: [string, string, unknown?][] = [
    ['POST', '/comments', 'not json'], ['POST', '/comments', 'null'], ['POST', '/comments', []], ['POST', '/comments'],
    ['POST', '/comments', { ...NEW_COMMENT, text: '  ' }], ['POST', '/comments', { ...NEW_COMMENT, quote: '\n' }],
    ['POST', '/comments', { ...NEW_COMMENT, heading: 1 }], ['POST', '/comments', { ...NEW_COMMENT, before: undefined }],
    ['POST', '/comments', { ...NEW_COMMENT, report: 7 }],
    ['PATCH', `/comments/${id}`, {}], ['PATCH', `/comments/${id}`, { text: 'x', status: 'resolved' }],
    ['PATCH', `/comments/${id}`, { status: 'addressed' }], ['PATCH', `/comments/${id}`, { text: ' ' }],
    ['POST', `/comments/${id}/replies`, { text: '' }], ['PATCH', `/comments/${id}/replies/r`, {}],
    ['POST', '/comments/resolve-addressed', {}], ['POST', '/comments/resolve-addressed', { report: ' ' }],
  ];
  for (const [method, url, body] of requests) {
    const res = await call(method, url, body);
    const sent = `${method} ${url} ${JSON.stringify(body)}`;
    assert.equal(res.status, 400, sent);
    assert.equal(res.body.code, 'invalid-body', sent);
  }
  assert.equal(read(folder, FILE), before);
});

test('a change without the header answers 403 and changes nothing', async () => {
  const folder = await linkNew('no-header');
  const requests: [string, string, unknown?][] = [
    ['POST', '/comments', NEW_COMMENT], ['PATCH', '/comments/a', { text: 'x' }], ['DELETE', '/comments/a'],
    ['POST', '/comments/a/replies', { text: 'x' }], ['PATCH', '/comments/a/replies/b', { text: 'x' }], ['DELETE', '/comments/a/replies/b'],
    ['POST', '/comments/resolve-addressed', { report: 'week.md' }], ['POST', '/open'],
  ];

  for (const [method, url, body] of requests) {
    assert.equal((await call(method, url, body, {})).status, 403, `${method} ${url}`);
  }

  assert.equal(has(folder, FILE), false);
  assert.deepEqual(opened, []);
});

test('other methods answer 405 and other paths 404', async () => {
  for (const [method, url] of [['PUT', '/comments'], ['POST', '/comments/a'], ['DELETE', '/comments/a/replies'], ['POST', '/comments/a/replies/b'], ['GET', '/open']]) {
    assert.equal((await call(method, url)).status, 405, `${method} ${url}`);
  }
  for (const url of ['/comments/a/other', '/comments/a/replies/b/c', '/open/x']) {
    assert.equal((await call('POST', url)).status, 404, url);
  }
});

test('a broken comments file is reported, refuses every write and is left as it was', async () => {
  const folder = await linkNew('broken');
  execFileSync('git', ['init', '-q'], { cwd: folder });
  fs.writeFileSync(path.join(folder, FILE), '{ broken');

  const got = await ok('GET', '/comments');
  assert.equal(got.status, 'unreadable');
  assert.deepEqual(got.comments, []);
  assert.match(got.message ?? '', /\.doc-comments\.json is not valid JSON/);
  const requests: [string, string, unknown?][] = [
    ['POST', '/comments', NEW_COMMENT], ['PATCH', '/comments/a', { text: 'x' }], ['DELETE', '/comments/a'],
    ['POST', '/comments/a/replies', { text: 'x' }], ['PATCH', '/comments/a/replies/b', { text: 'x' }], ['DELETE', '/comments/a/replies/b'],
    ['POST', '/comments/resolve-addressed', { report: 'week.md' }],
  ];
  for (const [method, url, body] of requests) {
    const res = await call(method, url, body);
    assert.equal(res.status, 409, `${method} ${url}`);
    assert.equal(res.body.code, 'comments-unreadable', `${method} ${url}`);
  }

  assert.equal(read(folder, FILE), '{ broken');
  assert.equal(has(folder, '.gitignore'), false);
  assertReportsUnchanged(folder);
});

test('open hands the linked folder to the file explorer, whatever the request names', async () => {
  const folder = await linkNew('open');
  opened.length = 0;

  const res = await call('POST', '/open', { dir: tmp });

  assert.deepEqual(res, { status: 200, body: { ok: true } });
  assert.deepEqual(opened, [folder]);
});

test('open of a linked folder that is gone is not found', async () => {
  const folder = path.join(tmp, 'vanishing');
  fs.mkdirSync(folder);
  await link(folder);
  fs.rmdirSync(folder);
  opened.length = 0;

  assert.equal((await call('POST', '/open')).status, 404);
  assert.deepEqual(opened, []);
});

// ---------- git ----------

const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' });

function initRepo(folder: string): void {
  git(folder, 'init', '-q');
  git(folder, 'config', 'user.name', 'testuser');
  git(folder, 'config', 'user.email', 'testuser@example.com');
}

test('no repository: a comment is saved and no .gitignore is created', async () => {
  const folder = await linkNew('git-none');

  const reply = await ok('POST', '/comments', NEW_COMMENT);

  assert.equal('gitTracked' in reply, false);
  assert.equal(has(folder, '.gitignore'), false);
});

test('not ignored: the first write adds the line to the folder .gitignore and keeps the earlier lines', async () => {
  const folder = await linkNew('git-not-ignored');
  initRepo(folder);
  fs.writeFileSync(path.join(folder, '.gitignore'), '*.log');

  await ok('POST', '/comments', NEW_COMMENT);
  await ok('POST', '/comments', NEW_COMMENT);

  assert.equal(read(folder, '.gitignore'), `*.log\n${IGNORE_LINE}\n`);
  assert.equal(git(folder, 'check-ignore', FILE).trim(), FILE);
  assertReportsUnchanged(folder);
});

test('a refused request and one that changes nothing leave .gitignore alone', async () => {
  const folder = await linkNew('git-refused');
  initRepo(folder);

  assert.equal((await call('DELETE', '/comments/nope')).status, 404);
  await ok('POST', '/comments/resolve-addressed', { report: 'week.md' });

  assert.equal(has(folder, '.gitignore'), false);
  assert.equal(has(folder, FILE), false);
});

test('already ignored: no .gitignore is changed', async () => {
  const folder = await linkNew('git-ignored');
  initRepo(folder);
  fs.writeFileSync(path.join(folder, '.gitignore'), '*.json\n');

  const reply = await ok('POST', '/comments', NEW_COMMENT);

  assert.equal('gitTracked' in reply, false);
  assert.equal(read(folder, '.gitignore'), '*.json\n');
});

test('tracked: the comment is saved, the reply says git tracks the file and no .gitignore is created', async () => {
  const folder = await linkNew('git-tracked');
  initRepo(folder);
  fs.writeFileSync(path.join(folder, FILE), '{ "version": 1, "comments": [] }\n');
  git(folder, 'add', FILE);

  const reply = await ok('POST', '/comments', NEW_COMMENT);
  const unchanged = await ok('POST', '/comments/resolve-addressed', { report: 'week.md' });

  assert.equal(reply.gitTracked, true);
  assert.equal(reply.comments.length, 1);
  assert.equal(unchanged.gitTracked, true);
  assert.equal('gitTracked' in await ok('GET', '/comments'), false);
  assert.equal(has(folder, '.gitignore'), false);
});

test('a folder below the repository root gets its own .gitignore, and the root one stays unchanged', async () => {
  const root = path.join(tmp, 'git-root');
  const folder = makeFolder(path.join('git-root', 'docs', 'reports'));
  initRepo(root);
  fs.writeFileSync(path.join(root, '.gitignore'), '*.log\n');
  await link(folder);

  await ok('POST', '/comments', NEW_COMMENT);

  assert.equal(read(root, '.gitignore'), '*.log\n');
  assert.equal(read(folder, '.gitignore'), `${IGNORE_LINE}\n`);
});

test('a .gitignore that cannot be changed stops the save with a readable message', async () => {
  const folder = await linkNew('git-blocked');
  initRepo(folder);
  fs.mkdirSync(path.join(folder, '.gitignore'));

  const res = await call('POST', '/comments', NEW_COMMENT);

  assert.equal(res.status, 500);
  assert.equal(res.body.code, 'ignore-failed');
  assert.match(res.body.error, /^The comment was not saved, because git could not be told to ignore \.doc-comments\.json: /);
  assert.equal(has(folder, FILE), false);
});
