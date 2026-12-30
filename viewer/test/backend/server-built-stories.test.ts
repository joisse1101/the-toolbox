import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tempConfig } from '../helpers/temp-config.ts';

// GET /api/built-stories/<backlog>. Mock data only: a temp data folder built here.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'server-built-stories-test-'));
process.env.VIEWER_CONFIG = tempConfig(root);
const { server } = await import('#backend/server.ts');

const HEADERS = { 'X-Requested-With': 'the-toolbox', 'Content-Type': 'application/json' };
let origin: string;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.after(() => server.close());

const put = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};
// Every file and folder of the data folder with each file's text, to show that a request changed nothing.
const snapshot = () => (fs.readdirSync(root, { recursive: true }) as string[]).sort()
  .map((name) => [name, fs.statSync(path.join(root, name)).isFile() ? fs.readFileSync(path.join(root, name), 'utf8') : null]);
const get = async (url: string) => {
  const res = await fetch(`${origin}${url}`);
  return { status: res.status, body: await res.json() };
};

test('backlog with no slices: an empty answer, and nothing is made', async () => {
  put('bare/user-stories.csv', 'ID\r\n');
  const before = snapshot();
  assert.deepEqual(await get('/api/built-stories/bare'), { status: 200, body: { stories: [], unreadable: [] } });
  assert.deepEqual(snapshot(), before);
});

test('the answer lists the stories of a finished slice and changes nothing', async () => {
  put('a/user-stories.csv', 'ID\r\n');
  put('a/slices/archived/streaks/ARCHIVED.md', '');
  put('a/slices/archived/streaks/source.json', JSON.stringify({ stories: [{ id: 'B1-AUTH-0001', title: 'Sign in' }] }));
  const before = snapshot();
  assert.deepEqual(await get('/api/built-stories/a'), { status: 200, body: { stories: [{ id: 'B1-AUTH-0001', title: 'Sign in' }], unreadable: [] } });
  assert.deepEqual(snapshot(), before);
});

test('unknown backlog: not found, with or without a folder of that name', async () => {
  put('notes/slices/streaks/ARCHIVED.md', '');
  for (const name of ['no-such-backlog', 'notes']) {
    assert.equal((await get(`/api/built-stories/${name}`)).status, 404, name);
  }
  assert.equal((await get('/api/built-stories')).status, 404, 'no name');
  assert.equal((await get('/api/built-stories/a/streaks')).status, 404, 'no slice can be named');
});

test('unsafe name: refused', async () => {
  for (const name of ['..%2Fsecret', 'a%2Fslices', 'a%5Cb', '..%2F..', 'logs', '%']) {
    assert.equal((await get(`/api/built-stories/${name}`)).status, 400, name);
  }
});

test('write attempt: refused, and no file changes', async () => {
  const before = snapshot();
  for (const method of ['PUT', 'POST', 'PATCH', 'DELETE']) {
    const res = await fetch(`${origin}/api/built-stories/a`, { method, headers: HEADERS, body: '{}' });
    assert.equal(res.status, 405, method);
  }
  assert.deepEqual(snapshot(), before);
});

test('slices are still no kind of the file API', async () => {
  assert.equal((await get('/api/slices/files')).status, 404);
  assert.equal((await get('/api/slices/files/a')).status, 404);
});

test('a slices folder that cannot be listed is an error of the route', async () => {
  put('odd/user-stories.csv', 'ID\r\n');
  put('odd/slices', 'not a folder');
  assert.equal((await get('/api/built-stories/odd')).status, 500);
});
