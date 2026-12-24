import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { tempConfig } from '../helpers/temp-config.ts';
import type { DocsReply } from '#shared/types.ts';

// Mock data only: temp folders of made-up reports and a temp config, never the real one.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'server-docs-test-'));
const dataDir = path.join(tmp, 'data');
const reports = path.join(tmp, 'reports');
for (const dir of [dataDir, reports, path.join(reports, 'archive')]) fs.mkdirSync(dir);
fs.writeFileSync(path.join(reports, 'week.md'), '# Week\n');
fs.writeFileSync(path.join(reports, 'B.MD'), 'b');
fs.writeFileSync(path.join(reports, 'notes.txt'), 'notes');
fs.writeFileSync(path.join(reports, 'archive', 'old.md'), 'old');
fs.writeFileSync(path.join(tmp, 'secret.md'), 'secret');
const configFile = tempConfig(dataDir);
process.env.VIEWER_CONFIG = configFile;
const { server } = await import('#backend/server.ts');

const HEADER = { 'X-Requested-With': 'the-toolbox' };
const UNOPENABLE = 'This folder cannot be opened. Check that the path exists and that you can read it.';
let origin: string;
let port: number;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  ({ port } = server.address() as AddressInfo);
  origin = `http://127.0.0.1:${port}`;
});
test.after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(path.dirname(configFile), { recursive: true, force: true });
});

const docs = async () => (await fetch(`${origin}/api/docs`)).json();
const link = (dir: unknown, headers: Record<string, string> = HEADER) => fetch(`${origin}/api/docs/folder`, { method: 'PUT', headers, body: JSON.stringify({ dir }) });
const report = (name: string) => fetch(`${origin}/api/docs/reports/${encodeURIComponent(name)}`);
const config = () => fs.readFileSync(configFile, 'utf8');
// Every entry under the reports folder with a file's content, to show that no call changed it.
const snapshot = () => fs.readdirSync(reports, { recursive: true, encoding: 'utf8' }).sort().map((entry) => {
  const full = path.join(reports, entry);
  return [entry, fs.statSync(full).isFile() ? fs.readFileSync(full, 'utf8') : null];
});

test('unlinked: no folder and no reports, and a report is not found', async () => {
  assert.deepEqual(await docs(), { folder: null, status: 'unlinked', reports: [] });
  assert.equal((await report('week.md')).status, 404);
});

test('linking a folder saves it and lists its reports, leaving the data folder and the folder files alone', async () => {
  const before = snapshot();
  const res = await link(reports);
  assert.equal(res.status, 200);
  const linked = await res.json() as DocsReply;
  assert.ok(linked.reports.every((r) => /^\d+-\d+$/.test(r.stamp)), JSON.stringify(linked.reports));
  const expected = { folder: fs.realpathSync.native(reports), status: 'ok', reports: [{ name: 'B.MD' }, { name: 'week.md' }] };
  assert.deepEqual({ ...linked, reports: linked.reports.map(({ name }) => ({ name })) }, expected);
  assert.deepEqual(await docs(), linked);
  assert.match(config(), /^docsFolder: /m);
  assert.equal((await (await fetch(`${origin}/api/project`)).json()).dataDir, dataDir);

  const read = await report('week.md');
  assert.equal(read.status, 200);
  assert.deepEqual(await read.json(), { name: 'week.md', content: '# Week\n' });
  assert.deepEqual(snapshot(), before);
});

test('a refused folder gives the reason and keeps the earlier link', async () => {
  const before = config();
  const files = snapshot();
  const cases: [unknown, string][] = [
    [path.join(tmp, 'missing'), UNOPENABLE],
    [path.join(tmp, 'secret.md'), 'That path is a file, not a folder.'],
    [path.parse(tmp).root, 'A drive root cannot be the reports folder.'],
    ['reports', 'The folder must be an absolute path.'],
    [undefined, 'The folder must not be empty.'],
    [os.homedir(), 'The home folder itself cannot be the reports folder; pick a folder inside it.'],
    [import.meta.dirname, 'A folder inside the repository cannot be the reports folder.'],
  ];
  for (const [dir, reason] of cases) {
    const res = await link(dir);
    assert.equal(res.status, 400, reason);
    assert.deepEqual(await res.json(), { error: reason, code: 'refused' });
  }
  assert.equal(config(), before);
  assert.equal((await docs()).status, 'ok');
  assert.deepEqual(snapshot(), files);
});

test('a link request without the header answers 403 and saves nothing', async () => {
  const before = config();
  assert.equal((await link(tmp, {})).status, 403);
  assert.equal(config(), before);
});

test('a report name with a path is refused, and one that is not listed is not found, without content', async () => {
  const before = snapshot();
  for (const [name, status] of [['..\\secret.md', 400], ['../secret.md', 400], ['archive/old.md', 400], ['notes.txt', 404], ['gone.md', 404]] as [string, number][]) {
    const res = await report(name);
    assert.equal(res.status, status, name);
    assert.equal((await res.json()).content, undefined, name);
  }
  assert.deepEqual(snapshot(), before);
});

test('a report name that cannot be decoded is refused', async () => {
  assert.equal((await fetch(`${origin}/api/docs/reports/%E0%A4%A.md`)).status, 400);
});

test('other methods answer 405 and other paths 404', async () => {
  for (const [method, url] of [['POST', '/api/docs'], ['GET', '/api/docs/folder'], ['PUT', '/api/docs/reports/week.md'], ['DELETE', '/api/docs/reports/week.md']]) {
    assert.equal((await fetch(`${origin}${url}`, { method, headers: HEADER })).status, 405, `${method} ${url}`);
  }
  for (const url of ['/api/docs/other', '/api/docs/reports', '/api/docs/folder/x', '/api/docs/reports/week.md/x']) {
    assert.equal((await fetch(`${origin}${url}`)).status, 404, url);
  }
});

test('a request for another host is refused', async () => {
  const status = await new Promise((resolve, reject) => {
    http.get({ port, host: '127.0.0.1', path: '/api/docs', headers: { Host: 'example.com' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
  assert.equal(status, 403);
});

test('a linked folder that goes away is reported as unreadable with its path, and another can be linked', async () => {
  const gone = path.join(tmp, 'gone');
  fs.mkdirSync(gone);
  assert.equal((await link(gone)).status, 200);
  const folder = fs.realpathSync.native(gone);
  fs.rmdirSync(gone);
  assert.deepEqual(await docs(), { folder, status: 'unreadable', reports: [] });
  assert.equal((await report('week.md')).status, 404);
  assert.equal((await link(reports)).status, 200);
  assert.equal((await docs()).status, 'ok');
});
