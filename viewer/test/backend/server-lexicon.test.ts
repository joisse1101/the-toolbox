import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tempConfig } from '../helpers/temp-config.ts';

// The routes of the data folder's lexicon and suggestions files. Mock data only: the committed sample data copied to a temp folder under .scratch/.
const here = path.dirname(fileURLToPath(import.meta.url));
const scratch = path.resolve(here, '..', '..', '..', '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const root = fs.mkdtempSync(path.join(scratch, 'server-lexicon-'));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
fs.cpSync(path.join(here, '..', 'sample-data'), root, { recursive: true });
process.env.VIEWER_CONFIG = tempConfig(root);
const { server } = await import('#backend/server.ts');

const HEADERS = { 'X-Requested-With': 'the-toolbox' };
let origin: string;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.after(() => {
  server.close();
  fs.rmSync(root, { recursive: true, force: true });
});

const ROUTES = [
  { route: 'lexicon', file: 'lexicon.csv', text: 'Term,Part of,Definition,Avoid,Notes\r\nUser,,A person.,,\r\n' },
  { route: 'lexicon-suggestions', file: 'lexicon-suggestions.csv', text: 'Term,Action,New name,Add to Avoid,Reason,Status,Edit\r\nUser,delete,,,Unused,open,\r\n' },
];

for (const { route, file, text } of ROUTES) {
  test(`/api/${route}: a missing file reads as empty and reading creates nothing`, async () => {
    const res = await fetch(`${origin}/api/${route}`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { content: '' });
    assert.equal(fs.existsSync(path.join(root, file)), false);
  });

  test(`/api/${route}: PUT creates the file in the data folder and GET reads it back`, async () => {
    const saved = await fetch(`${origin}/api/${route}`, { method: 'PUT', headers: HEADERS, body: text });
    assert.equal(saved.status, 200);
    assert.equal(fs.readFileSync(path.join(root, file), 'utf8'), text);
    assert.deepEqual(await (await fetch(`${origin}/api/${route}`)).json(), { content: text });
    assert.deepEqual(fs.readdirSync(path.join(root, 'sample')), ['user-stories.csv'], 'no file lands in the backlog folder');
  });

  test(`/api/${route}: a write without the X-Requested-With header is refused and changes nothing`, async () => {
    const before = fs.readFileSync(path.join(root, file), 'utf8');
    for (const method of ['PUT', 'POST', 'DELETE']) {
      const res = await fetch(`${origin}/api/${route}`, { method, body: method === 'DELETE' ? undefined : 'x' });
      assert.equal(res.status, 403, method);
    }
    assert.equal(fs.readFileSync(path.join(root, file), 'utf8'), before);
  });

  test(`/api/${route}: a method other than GET and PUT is not allowed`, async () => {
    assert.equal((await fetch(`${origin}/api/${route}`, { method: 'DELETE', headers: HEADERS })).status, 405);
  });

  test(`/api/${route}: a file that cannot be written answers with the error mapping of the kind API (423 locked, else 500)`, async () => {
    // A folder in the place of the file stands in for a locked file: the write fails with EISDIR or EPERM.
    const blocked = path.join(root, file);
    fs.rmSync(blocked);
    fs.mkdirSync(blocked);
    try {
      const res = await fetch(`${origin}/api/${route}`, { method: 'PUT', headers: HEADERS, body: 'x' });
      assert.ok([423, 500].includes(res.status), `status ${res.status}`);
      assert.ok(typeof (await res.json()).error === 'string');
    } finally {
      fs.rmSync(blocked, { recursive: true });
    }
  });
}

test('the kinds lexicon and lexicon-suggestions of a backlog are unknown', async () => {
  for (const kind of ['lexicon', 'lexicon-suggestions']) {
    for (const url of [`/api/${kind}/files/sample`, `/api/${kind}/files`]) {
      const res = await fetch(`${origin}${url}`);
      assert.equal(res.status, 404, url);
      assert.equal((await res.json()).code, 'unknown-store', url);
    }
  }
});
