import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Static serving and the page-address fallback. Mock data only: a temp dist folder built here under .scratch/,
// reached through VIEWER_DIST_DIR (read when the server loads, so it is set before the require).
const scratch = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dist = fs.mkdtempSync(path.join(scratch, 'server-static-test-'));
// Runs even when this file throws before the after hook is registered, so a failed import leaves no folder.
process.on('exit', () => fs.rmSync(dist, { recursive: true, force: true }));
const INDEX = '<!doctype html><title>temp app</title>';
fs.mkdirSync(path.join(dist, 'assets'));
fs.writeFileSync(path.join(dist, 'index.html'), INDEX);
fs.writeFileSync(path.join(dist, 'assets', 'app.js'), 'console.log(1);');
process.env.VIEWER_DIST_DIR = dist;
const { server, staticTarget } = await import('#backend/server.ts');

let origin: string;
let port: number;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  ({ port } = server.address() as AddressInfo);
  origin = `http://127.0.0.1:${port}`;
});
test.after(() => {
  server.close();
  fs.rmSync(dist, { recursive: true });
});

// fetch cannot set the Host header, so a request that names its host is made with http. A redirect is not followed.
type Reply = { status: number; headers: http.IncomingHttpHeaders; body: string };
function ask(url: string, host = `localhost:${port}`, method = 'GET'): Promise<Reply> {
  return new Promise((resolve, reject) => {
    http.request({ port, host: '127.0.0.1', path: url, method, headers: { Host: host } }, (res) => {
      let body = '';
      res.setEncoding('utf8').on('data', (chunk: string) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body }));
    }).on('error', reject).end();
  });
}

test('staticTarget: api under /api/, file with an extension in the last segment, app otherwise', () => {
  assert.equal(staticTarget('/api/nothing'), 'api');
  assert.equal(staticTarget('/api'), 'api', 'the bare API root is not a page address');
  assert.equal(staticTarget('/assets/app.js'), 'file');
  assert.equal(staticTarget('/index.html'), 'file');
  assert.equal(staticTarget('/'), 'app');
  assert.equal(staticTarget('/backlog/graph'), 'app');
  assert.equal(staticTarget('/backlog-portal/'), 'app');
  assert.equal(staticTarget('/v1.2/graph'), 'app', 'a dot in an earlier segment is not an extension');
});

test('reload on a tab address: 200 with index.html (GET and HEAD)', async () => {
  const res = await ask('/backlog/graph');
  assert.equal(res.status, 200);
  assert.equal(res.body, INDEX);
  const head = await ask('/backlog/graph', `localhost:${port}`, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal((await ask('/')).status, 200);
});

test('a page on 127.0.0.1 is sent to localhost with the same port, path and query (GET and HEAD)', async () => {
  for (const method of ['GET', 'HEAD']) {
    for (const url of ['/', '/docs-editor?report=week%201.md&x=a%2Fb', '/backlog/graph', '//example.com', '//example.com/x?y=1']) {
      const res = await ask(url, `127.0.0.1:${port}`, method);
      assert.equal(res.status, 302, `${method} ${url}`);
      assert.equal(res.headers.location, `http://localhost:${port}${url}`);
      assert.equal(new URL(res.headers.location!).host, `localhost:${port}`, 'the redirect never leaves localhost');
      assert.equal(res.headers['cache-control'], 'no-store');
      assert.equal(res.body, '');
    }
  }
  assert.equal((await ask('/docs-editor', '127.0.0.1:4321')).headers.location, 'http://localhost:4321/docs-editor', 'the port of the Host header');
  assert.equal((await ask('/docs-editor', '127.0.0.1')).headers.location, 'http://localhost/docs-editor');
});

test('the API and a built file are answered on 127.0.0.1 and on localhost without a redirect', async () => {
  for (const host of [`127.0.0.1:${port}`, `localhost:${port}`]) {
    for (const [url, status] of [['/assets/app.js', 200], ['/index.html', 200], ['/assets/missing.js', 404], ['/api/docs', 200], ['/api/nothing', 404], ['/api', 404]] as [string, number][]) {
      const res = await ask(url, host);
      assert.equal(res.status, status, `${host} ${url}`);
      assert.equal(res.headers.location, undefined);
    }
  }
});

test('another host is refused and not redirected', async () => {
  const res = await ask('/docs-editor', 'example.com');
  assert.equal(res.status, 403);
  assert.equal(res.headers.location, undefined);
});

test('a page request with another method is not redirected', async () => {
  assert.equal((await ask('/docs-editor', `127.0.0.1:${port}`, 'POST')).status, 405);
});

test('missing asset: 404', async () => {
  assert.equal((await fetch(`${origin}/assets/missing.js`)).status, 404);
  assert.equal((await fetch(`${origin}/assets/missing.js`, { method: 'HEAD' })).status, 404);
});

test('unknown API route: 404 and not index.html', async () => {
  const res = await fetch(`${origin}/api/nothing`);
  assert.equal(res.status, 404);
  assert.notEqual(await res.text(), INDEX);
});

test('an existing built file is served with its type', async () => {
  const res = await fetch(`${origin}/assets/app.js`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'console.log(1);');
  assert.match(res.headers.get('content-type')!, /javascript/);
});

test('a path that climbs out of dist is not served', async () => {
  const res = await fetch(`${origin}/..%2F..%2Fpackage.json`);
  assert.equal(res.status, 404);
});
