// The browser check of canvas-export with the browser call replaced: the server it starts, its policy, the results it hands on and what
// it says when the check did not run.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { checkScreens } from '../../skills/jois-story-plan/canvas-export/check.mjs';
import { findTool, playwrightBrowser } from '../../skills/jois-story-plan/canvas-export/browser.mjs';
import { EXPORT_FIXTURE } from './helpers/canvas-export-zip.mjs';
import { HOME, LIVE } from './helpers/canvas-export-pack.mjs';

const screens = [HOME, LIVE].map((screen) => ({ screen, path: `${screen}.dc.html` }));

// The status, headers and text of one request. The path is sent as written, so that ".." reaches the server.
const get = (url, rawPath) =>
  new Promise((resolve, reject) => {
    const { hostname, port, pathname, search } = new URL(url);
    http
      .get({ hostname, port, path: rawPath ?? pathname + search }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      })
      .on('error', reject);
  });

const closed = (url) => assert.rejects(get(url), /ECONNREFUSED|ECONNRESET/);

const clean = async () => screens.map(({ path: screenPath }) => ({ path: screenPath, problems: [] }));

test('the server is on this computer only, serves the pack with a policy that blocks other addresses, and is closed', async () => {
  let url;
  const browser = async (address) => {
    url = address;
    assert.equal(new URL(url).hostname, '127.0.0.1');
    const page = await get(url);
    assert.equal(page.status, 200);
    assert.equal(page.headers['content-security-policy'], "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; form-action 'self'");
    assert.match(page.body, /canvasCheckDone/);
    assert.match(page.body, /"width":1440/);
    assert.match(page.body, /"components":\["Mock\.Button"\]/);

    const css = await get(url, '/app/tokens.css');
    assert.equal(css.headers['content-type'], 'text/css; charset=utf-8');
    assert.equal(css.headers['content-security-policy'], page.headers['content-security-policy']);

    // The collector is added for the check page only; a fetched import is the file as it is.
    const onDisk = fs.readFileSync(path.join(EXPORT_FIXTURE, 'MockCard.dc.html'), 'utf8');
    assert.equal((await get(url, '/MockCard.dc.html')).body, onDisk);
    const checked = (await get(url, '/MockCard.dc.html?canvas-check')).body;
    assert.match(checked, /<head><script>[^\n]*canvasCheckErrors[^\n]*<\/script>/);
    assert.equal(checked.split('\n').length, onDisk.split('\n').length);

    for (const outside of ['/../canvas-export-zip.test.mjs', '/%2e%2e/%2e%2e/canvas-export-zip.test.mjs', '/..%2f..%2fcanvas-export-zip.test.mjs', '/..%5c..%5ccanvas-export-zip.test.mjs', '/app', '/%']) {
      assert.equal((await get(url, outside)).status, 404, outside);
    }
    assert.equal((await get(url, '/favicon.ico')).status, 204);
    return clean();
  };
  const found = await checkScreens({ dir: EXPORT_FIXTURE, screens, browser });
  assert.deepEqual(found, screens.map(({ path: screenPath }) => ({ path: screenPath, result: 'complete' })));
  await closed(url);
});

test('each kind of problem makes a screen incomplete, in words without the address of the server', async () => {
  let url;
  const browser = async (address) => {
    url = address;
    const { origin } = new URL(url);
    return [
      {
        path: screens[0].path,
        problems: [
          'shows the unfilled value {{ i.label }}',
          'the component Mock.Button is not defined',
          `script error: Uncaught Error: mock at ${origin}/app/mock.js (app/mock.js line 2)`,
          `the file ${origin}/img/mock-none.png is missing`,
          'the screen shows nothing',
          'the screen shows nothing',
        ],
      },
      { path: screens[1].path, reason: `the screen could not be read: ${origin}/x` },
    ];
  };
  const [first, second] = await checkScreens({ dir: EXPORT_FIXTURE, screens, browser });
  assert.deepEqual(first, {
    path: screens[0].path,
    result: 'incomplete',
    problems: [
      'shows the unfilled value {{ i.label }}',
      'the component Mock.Button is not defined',
      'script error: Uncaught Error: mock at app/mock.js (app/mock.js line 2)',
      'the file img/mock-none.png is missing',
      'the screen shows nothing',
    ],
  });
  assert.deepEqual(second, { path: screens[1].path, result: 'not checked', reason: 'the screen could not be read: x' });
  await closed(url);
});

test('a screen the browser says nothing about, or an answer that is no list, is not checked', async () => {
  for (const answer of [[], [{ path: screens[0].path }], 'mock']) {
    let url;
    const found = await checkScreens({ dir: EXPORT_FIXTURE, screens, browser: async (address) => ((url = address), answer) });
    assert.deepEqual(found.map((f) => f.result), ['not checked', 'not checked']);
    await closed(url);
  }
});

test('a missing tool is named, no screen is complete and the server is closed', async (t) => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'canvas-check-test-'));
  const saved = process.env.PATH;
  t.after(() => {
    process.env.PATH = saved;
    fs.rmSync(empty, { recursive: true, force: true });
  });
  process.env.PATH = empty;
  assert.equal(findTool(), null);
  let url;
  const found = await checkScreens({ dir: EXPORT_FIXTURE, screens, browser: (address, options) => playwrightBrowser((url = address), options) });
  for (const entry of found) {
    assert.equal(entry.result, 'not checked');
    assert.match(entry.reason, /playwright-cli was not found/);
  }
  await closed(url);
});

test('a result that never comes stops at the overall limit, whether or not the browser call stops', async () => {
  const limits = { baseMs: 100, perScreenMs: 50, graceMs: 100 };
  const stops = (url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('mock stopped'))));
  const hangs = () => new Promise(() => {});
  for (const call of [stops, hangs]) {
    let url;
    const found = await checkScreens({ dir: EXPORT_FIXTURE, screens, limits, browser: (address, options) => call((url = address), options) });
    for (const entry of found) {
      assert.equal(entry.result, 'not checked');
      assert.match(entry.reason, /no result within/);
    }
    await closed(url);
  }
});

test('the width of a frame comes from the preview of the screen, and the components of an imported screen count', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canvas-check-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'mock-a.dc.html'), `<x-dc><dc-import name="MockB"></dc-import></x-dc><script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'></script>`);
  fs.writeFileSync(path.join(dir, 'MockB.dc.html'), '<x-dc><!-- <x-import component-from-global-scope="Mock.Old"></x-import> --><x-import component-from-global-scope="Mock.Card"></x-import><x-import component-from-global-scope="{{ kind }}"></x-import></x-dc>');
  let page;
  await checkScreens({ dir, screens: [{ screen: 'mock-a', path: 'mock-a.dc.html' }], browser: async (url) => ((page = (await get(url)).body), []) });
  assert.match(page, /"width":390,"height":844,"components":\["Mock\.Card"\]/);
});

