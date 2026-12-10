import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tempConfig } from '../helpers/temp-config.ts';
import { startingFiles } from '#backend/storage/starting-files.ts';
import { backlogFile } from '#shared/storage/backlog-paths.ts';

// The New button's create route. Mock data only: the committed sample data copied to a temp folder under .scratch/.
const here = path.dirname(fileURLToPath(import.meta.url));
const scratch = path.resolve(here, '..', '..', '..', '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const root = fs.mkdtempSync(path.join(scratch, 'server-create-backlog-'));
// Runs even when this file throws before the after hook is registered, so a failed import leaves no folder.
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
fs.cpSync(path.join(here, '..', 'sample-data'), root, { recursive: true });
process.env.VIEWER_CONFIG = tempConfig(root);
const { server } = await import('#backend/server.ts');

const HEADERS = { 'X-Requested-With': 'the-toolbox', 'Content-Type': 'application/json' };
let origin: string;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.after(() => {
  server.close();
  fs.rmSync(root, { recursive: true });
});

const create = (name: string) => fetch(`${origin}/api/backlog/files`, { method: 'POST', headers: HEADERS, body: JSON.stringify({ name }) });
const fileOf = (backlog: string, kind: string) => backlogFile(root, backlog, kind);
const snapshot = (dir: string) => Object.fromEntries(
  fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => { const f = path.join(e.parentPath, e.name); return [path.relative(dir, f), fs.readFileSync(f, 'utf8')]; }),
);

test('New creates the three starting files, each holding only its header row', async () => {
  const res = await create('new-backlog');
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { name: 'new-backlog' });
  const files = startingFiles();
  assert.equal(files.length, 3);
  for (const { kind, text } of files) {
    const file = fileOf('new-backlog', kind);
    assert.equal(fs.readFileSync(file, 'utf8'), text, kind);
    assert.equal(text.trim().split(/\r?\n/).length, 1, `${kind} has one row`);
  }
});

test('a second New is numbered and leaves the first unchanged', async () => {
  const before = snapshot(path.join(root, 'new-backlog'));
  const res = await create('new-backlog');
  assert.deepEqual(await res.json(), { name: 'new-backlog-2' });
  assert.deepEqual(snapshot(path.join(root, 'new-backlog')), before);
  assert.equal(Object.keys(snapshot(path.join(root, 'new-backlog-2'))).length, 4, 'the three starting files and backlog.json');
});

test('a new backlog holds the three starting files and backlog.json, and no lexicon file', async () => {
  const res = await create('only-starting');
  assert.equal(res.status, 201);
  const held = Object.keys(snapshot(path.join(root, 'only-starting'))).map((f) => f.split(path.sep).join('/')).sort();
  assert.deepEqual(held, ['backlog.json', 'user-stories.csv', 'user-stories/proposals.csv', 'user-stories/review.csv']);
});

test('the shared lexicon and suggestions files of the data folder are unchanged by New', async () => {
  const lexicon = 'Term,Part of,Definition,Avoid,Notes\r\nWidget,,A thing,,\r\n';
  const suggestions = 'Term,Action,New name,Add to Avoid,Reason,Status,Edit\r\nWidget,delete,,,Unused,open,\r\n';
  fs.writeFileSync(path.join(root, 'lexicon.csv'), lexicon);
  fs.writeFileSync(path.join(root, 'lexicon-suggestions.csv'), suggestions);
  const before = { lexicon: fs.readFileSync(path.join(root, 'lexicon.csv')), suggestions: fs.readFileSync(path.join(root, 'lexicon-suggestions.csv')) };

  assert.equal((await create('with-shared-lexicon')).status, 201);

  assert.equal(fs.readFileSync(path.join(root, 'lexicon.csv')).equals(before.lexicon), true);
  assert.equal(fs.readFileSync(path.join(root, 'lexicon-suggestions.csv')).equals(before.suggestions), true);
  assert.equal(fs.existsSync(path.join(root, 'with-shared-lexicon', 'lexicon.csv')), false, 'the new backlog gets no lexicon of its own');
});

test('nothing is taken from an existing backlog, and the existing backlog is unchanged', async () => {
  const sample = path.join(root, 'sample');
  fs.mkdirSync(path.join(sample, 'user-stories'), { recursive: true });
  fs.writeFileSync(path.join(sample, 'user-stories', 'proposals.csv'), 'ID,Title\r\nNEW-1,Proposed one\r\n');
  const before = snapshot(sample);
  assert.ok(before['user-stories.csv'].split(/\r?\n/).length > 2, 'the sample backlog has stories');

  const res = await create('fresh');
  assert.equal(res.status, 201);
  for (const { kind, text } of startingFiles()) {
    assert.equal(fs.readFileSync(fileOf('fresh', kind), 'utf8'), text, kind);
  }
  assert.deepEqual(snapshot(sample), before);
});
