// The zip reader of canvas-export, and the helper that zips the made-up export under fixtures/canvas-export/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafePath, readZip } from '../../skills/jois-story-plan/canvas-export/zip.mjs';
import { folderFiles, zipBytes } from './helpers/canvas-export-zip.mjs';

for (const method of ['stored', 'deflate']) {
  test(`the made-up export zipped ${method} is read back byte for byte`, () => {
    const files = folderFiles();
    assert.ok(files['_runtime/support.js'] && files['ds/mock/components/index.d.ts']);
    const read = readZip(zipBytes(files, { method }));
    assert.equal(read.ok, true, read.reason);
    assert.deepEqual([...read.entries.keys()].sort(), Object.keys(files).sort());
    for (const [name, content] of Object.entries(files)) assert.ok(read.entries.get(name)().equals(content), name);
    assert.deepEqual(read.unsafe, []);
  });
}

test('a file that is not a zip is refused', () => {
  for (const bytes of [Buffer.from('mock text, long enough to hold an end record'), Buffer.alloc(0)]) {
    assert.deepEqual(readZip(bytes), { ok: false, reason: 'the file is not a zip' });
  }
});

test('an encrypted entry refuses the zip', () => {
  const read = readZip(zipBytes({ 'mock.txt': 'x' }, { flags: 1 }));
  assert.equal(read.ok, false);
  assert.match(read.reason, /encrypted/);
});

test('a compression method other than stored and deflate refuses the zip', () => {
  const read = readZip(zipBytes({ 'mock.txt': 'x' }, { method: 'stored', methodCode: 12 }));
  assert.equal(read.ok, false);
  assert.match(read.reason, /compression method 12/);
});

test('a ZIP64 end record refuses the zip', () => {
  const bytes = zipBytes({ 'mock.txt': 'x' });
  bytes.writeUInt32LE(0xffffffff, bytes.length - 6);
  assert.match(readZip(bytes).reason, /ZIP64/);
});

test('an entry named ../outside.css is listed as unsafe and cannot be read', () => {
  const read = readZip(zipBytes({ '../outside.css': 'x', 'mock/': '', 'ok.css': 'y' }));
  assert.equal(read.ok, true, read.reason);
  assert.deepEqual([...read.entries.keys()], ['ok.css']);
  assert.deepEqual(read.unsafe, ['../outside.css']);
});

test('only a path that stays in its folder is safe', () => {
  for (const bad of ['', '/a', 'a//b', './a', 'a/../b', 'C:/a', 'a\\b', 'a\u0000']) assert.equal(isSafePath(bad), false, JSON.stringify(bad));
  assert.equal(isSafePath('ds/mock/components/bundle.js'), true);
});
