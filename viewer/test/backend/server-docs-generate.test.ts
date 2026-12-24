import type { AddressInfo } from 'node:net';
import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tempConfig } from '../helpers/temp-config.ts';
import { allEnded, fakeProgram, until } from '../helpers/fake-program.ts';
import { setProgramStarter, setRunLimit } from '#backend/storage/generate-report.ts';

// Mock data only: a temp folder of made-up reports and a temp config. A small Node script stands for Pandoc and
// LibreOffice, and the config names two empty files as the programs, so nothing of this computer is searched or run.
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'server-docs-generate-test-')));
const dataDir = path.join(tmp, 'data');
const folder = path.join(tmp, 'reports');
const tools = path.join(tmp, 'tools');
const runs = path.join(tmp, 'runs');
for (const dir of [dataDir, folder, tools, runs]) fs.mkdirSync(dir);
const PANDOC = path.join(tools, 'pandoc.exe');
const OFFICE = path.join(tools, 'soffice.exe');
for (const file of [PANDOC, OFFICE]) fs.writeFileSync(file, '', { mode: 0o755 });
const REPORTS: Record<string, string> = { 'week.md': '# Week\n\nOwner: <DEV1> é\n', 'month.md': '# Month\n' };
for (const [name, content] of Object.entries(REPORTS)) fs.writeFileSync(path.join(folder, name), content);
fs.writeFileSync(path.join(tmp, 'secret.md'), 'secret');

const configFile = tempConfig(dataDir);
const baseConfig = fs.readFileSync(configFile, 'utf8');
function configure(keys: Record<string, string>): void {
  const lines = Object.entries(keys).map(([key, value]) => `${key}: ${JSON.stringify(value)}\n`);
  fs.writeFileSync(configFile, baseConfig + lines.join(''));
}
const LINKED = { docsFolder: folder, pandocPath: PANDOC, libreOfficePath: OFFICE };
process.env.VIEWER_CONFIG = configFile;
const { server } = await import('#backend/server.ts');

const fake = fakeProgram(tools);
setProgramStarter(fake.start);
Object.assign(process.env, { TMPDIR: runs, TEMP: runs, TMP: runs });

const HEADER = { 'X-Requested-With': 'the-toolbox' };
const listing = () => fs.readdirSync(folder).sort().map((name) => [name, fs.readFileSync(path.join(folder, name), 'utf8'), fs.statSync(path.join(folder, name)).mtimeMs]);
const before = listing();

let port: number;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});
test.beforeEach(() => {
  configure(LINKED);
  fake.reset();
  setRunLimit(30000);
});
test.afterEach(() => {
  assert.deepEqual(listing(), before, 'the linked folder is unchanged');
  assert.deepEqual(fs.readdirSync(runs), [], 'no run folder is left');
});
test.after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(path.dirname(configFile), { recursive: true, force: true });
});

async function call(method: string, url: string, body?: unknown, headers: Record<string, string> = HEADER) {
  const text = typeof body === 'string' || body === undefined ? body : JSON.stringify(body);
  const res = await fetch(`http://127.0.0.1:${port}/api/docs${url}`, { method, headers, body: text });
  return { status: res.status, body: await res.json() };
}

const generate = (body: unknown, headers?: Record<string, string>) => call('POST', '/generate', body, headers);
const WORD = { report: 'week.md', format: 'docx' };

test('programs: both found, searched again on each request, and a wrong path names its key', async () => {
  assert.deepEqual(await call('GET', '/programs', undefined, {}), {
    status: 200, body: { pandoc: { found: true, key: null }, libreOffice: { found: true, key: null } },
  });

  configure({ ...LINKED, pandocPath: path.join(tools, 'gone.exe'), libreOfficePath: tools });

  assert.deepEqual((await call('GET', '/programs')).body, {
    pandoc: { found: false, key: 'pandocPath' }, libreOffice: { found: false, key: 'libreOfficePath' },
  });
});

test('a Word file comes back with the text that was used', async () => {
  const res = await generate(WORD);

  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(Object.keys(res.body).sort(), ['content', 'file']);
  assert.equal(res.body.content, REPORTS['week.md']);
  assert.equal(Buffer.from(res.body.file, 'base64').toString('utf8'), `DOCX of ${REPORTS['week.md']}`);
  assert.deepEqual(fake.starts.map((s) => s.program), [PANDOC]);
  assert.ok(!fake.starts[0]!.args.some((arg) => arg.includes('week')), 'the name is not an argument');
});

test('a PDF is made by both programs', async () => {
  const res = await generate({ report: 'week.md', format: 'pdf' });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.content, REPORTS['week.md']);
  assert.match(Buffer.from(res.body.file, 'base64').toString('utf8'), /^PDF of /);
  assert.deepEqual(fake.starts.map((s) => s.program), [PANDOC, OFFICE]);
});

test('without the header nothing is run', async () => {
  const res = await generate(WORD, {});

  assert.deepEqual([res.status, res.body.code], [403, 'forbidden']);
  assert.equal(fake.starts.length, 0);
});

test('a report that the list does not hold, a path as the name, another format and a bad body run nothing', async () => {
  const cases: [unknown, number, string][] = [
    [{ report: 'gone.md', format: 'docx' }, 404, 'not-found'],
    [{ report: '..\\secret.md', format: 'docx' }, 400, 'invalid-name'],
    [{ report: '../secret.md', format: 'docx' }, 400, 'invalid-name'],
    [{ report: path.join(tmp, 'secret.md'), format: 'docx' }, 400, 'invalid-name'],
    [{ report: '..', format: 'docx' }, 400, 'invalid-name'],
    [{ report: 'week.md', format: 'html' }, 400, 'invalid-body'],
    [{ report: 'week.md' }, 400, 'invalid-body'],
    [{ format: 'docx' }, 400, 'invalid-body'],
    ['null', 400, 'invalid-body'],
    ['not json', 400, 'invalid-body'],
  ];
  for (const [body, status, code] of cases) {
    const res = await generate(body);
    assert.deepEqual([res.status, res.body.code], [status, code], JSON.stringify(body));
  }
  assert.equal(fake.starts.length, 0);
});

test('no linked folder is not found', async () => {
  configure({ pandocPath: PANDOC });

  assert.equal((await generate(WORD)).status, 404);
  assert.equal(fake.starts.length, 0);
});

test('other methods answer 405', async () => {
  assert.equal((await call('GET', '/generate')).status, 405);
  assert.equal((await call('POST', '/programs')).status, 405);
});

test('no-pandoc and no-libreoffice run nothing, and Word needs no LibreOffice', async () => {
  configure({ ...LINKED, pandocPath: path.join(tools, 'gone.exe') });
  for (const format of ['docx', 'pdf']) {
    const res = await generate({ report: 'week.md', format });
    assert.deepEqual([res.status, res.body.code], [409, 'no-pandoc'], format);
    assert.match(res.body.error, /pandocPath/);
  }
  configure({ ...LINKED, libreOfficePath: path.join(tools, 'gone.exe') });
  const pdf = await generate({ report: 'week.md', format: 'pdf' });
  assert.deepEqual([pdf.status, pdf.body.code], [409, 'no-libreoffice']);
  assert.match(pdf.body.error, /libreOfficePath/);
  assert.equal(fake.starts.length, 0);

  assert.equal((await generate(WORD)).status, 200);
});

test('failed holds the program, the exit code and the messages', async () => {
  fake.reset('fail');

  const res = await generate(WORD);

  assert.equal(res.status, 500);
  assert.deepEqual([res.body.code, res.body.program, res.body.exitCode], ['failed', 'Pandoc', 7]);
  assert.ok(res.body.messages.endsWith('last line'));
  assert.ok(res.body.messages.length <= 4000 && !res.body.messages.includes('viewer-docs-'));
  assert.equal(typeof res.body.error, 'string');
});

test('timeout stops the program', async () => {
  fake.reset('hang');
  setRunLimit(1500);

  const res = await generate(WORD);

  assert.deepEqual([res.status, res.body.code], [504, 'timeout']);
  await allEnded(fake.pids());
});

test('busy while a run is going, and a closed request stops the program', async () => {
  fake.reset('hang');
  const req = http.request({ port, host: '127.0.0.1', method: 'POST', path: '/api/docs/generate', headers: HEADER });
  req.on('error', () => {});
  req.end(JSON.stringify(WORD));
  await until(() => fake.lines().length === 2);

  const busy = await generate(WORD);
  assert.deepEqual([busy.status, busy.body.code], [409, 'busy']);
  assert.equal(fake.starts.length, 1);
  req.destroy();

  await allEnded(fake.pids());
  await until(() => fs.readdirSync(runs).length === 0);
  fake.reset();
  assert.equal((await generate(WORD)).status, 200);
});
