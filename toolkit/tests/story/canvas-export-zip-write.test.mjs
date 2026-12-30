// The `zip` command of canvas-export, which writes a pack into one zip that keeps its folders.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readZip } from '../../skills/jois-story-plan/canvas-export/zip.mjs';
import { folderFiles } from './helpers/canvas-export-zip.mjs';
import { HOME, workspace } from './helpers/canvas-export-pack.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'jois-story-plan', 'canvas-export.mjs');

const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

// A pack of one screen of the made-up export, and where to write its zip.
async function packed(t) {
  const space = workspace(t);
  const result = await space.run([HOME]);
  assert.deepEqual(result.errors, []);
  return { ...space, target: path.join(space.root, 'mock-pack.zip') };
}

// A folder with a record written by hand, for what `pack` itself never writes.
function handMade(t, listed, files = {}) {
  const { root } = workspace(t);
  const folder = path.join(root, 'designs');
  fs.mkdirSync(folder, { recursive: true });
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), content);
  if (listed !== null) fs.writeFileSync(path.join(folder, 'pack.json'), JSON.stringify({ screens: [], files: listed }));
  return { root, folder, target: path.join(root, 'mock-pack.zip') };
}

function contents(target) {
  const read = readZip(fs.readFileSync(target));
  assert.equal(read.ok, true, read.reason);
  assert.deepEqual(read.unsafe, []);
  return Object.fromEntries([...read.entries].map(([name, content]) => [name, content()]));
}

// The script exits 1, says why, and leaves no zip and no temporary file.
function refused({ root, folder, target }, reason) {
  const before = fs.readdirSync(root).sort();
  const result = run('zip', folder, target);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, reason);
  assert.equal(result.stdout, '');
  assert.deepEqual(fs.readdirSync(root).sort(), before);
}

test('a pack keeps its folders with "/" in every path and is read back with the same content', async (t) => {
  const { out, target } = await packed(t);
  const result = run('zip', out, target);
  assert.equal(result.status, 0, result.stderr);
  const zipped = contents(target);
  const names = Object.keys(zipped);
  assert.ok(names.includes('_runtime/support.js'), names.join(', '));
  assert.ok(names.every((name) => !name.includes('\\')));
  const onDisk = folderFiles(out);
  assert.deepEqual(names, Object.keys(onDisk).sort());
  for (const name of names) assert.ok(zipped[name].equals(onDisk[name]), name);
  assert.deepEqual(result.stdout.trimEnd().split(/\r?\n/), [`wrote ${target} with ${names.length} files`, ...names]);
});

test('a file in the folder that the record does not list is left out', async (t) => {
  const { out, target } = await packed(t);
  fs.writeFileSync(path.join(out, 'notes.md'), 'mock notes');
  const result = run('zip', out, target);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!Object.hasOwn(contents(target), 'notes.md'));
});

test('an existing zip is not overwritten, and the script says that it exists', async (t) => {
  const { root, out, target } = await packed(t);
  fs.writeFileSync(target, 'mock older zip');
  refused({ root, folder: out, target }, /mock-pack\.zip exists/);
  assert.equal(fs.readFileSync(target, 'utf8'), 'mock older zip');
});

test('--replace overwrites an existing zip, wherever it stands among the arguments', async (t) => {
  const { out, target } = await packed(t);
  for (const args of [[out, target, '--replace'], ['--replace', out, target]]) {
    fs.writeFileSync(target, 'mock older zip');
    const result = run('zip', ...args);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(Object.hasOwn(contents(target), 'pack.json'));
  }
});

test('the same pack gives the same bytes', async (t) => {
  const { root, out, target } = await packed(t);
  const second = path.join(root, 'mock-again.zip');
  assert.equal(run('zip', out, target).status, 0);
  fs.utimesSync(path.join(out, 'pack.json'), new Date(), new Date('2001-02-03T04:05:06Z'));
  assert.equal(run('zip', out, second).status, 0);
  assert.ok(fs.readFileSync(target).equals(fs.readFileSync(second)));
});

test('an entry is stored when deflate does not make it smaller, and a name outside ASCII is flagged as UTF-8', (t) => {
  const space = handMade(t, ['é.txt', 'long.txt'], { 'é.txt': 'x', 'long.txt': 'mock '.repeat(100) });
  assert.equal(run('zip', space.folder, space.target).status, 0);
  const bytes = fs.readFileSync(space.target);
  const methods = {};
  for (let at = bytes.readUInt32LE(bytes.length - 6); bytes.readUInt32LE(at) === 0x02014b50; at += 46 + bytes.readUInt16LE(at + 28)) {
    assert.equal(bytes.readUInt16LE(at + 8), 0x0800);
    methods[bytes.toString('utf8', at + 46, at + 46 + bytes.readUInt16LE(at + 28))] = bytes.readUInt16LE(at + 10);
  }
  assert.deepEqual(methods, { 'long.txt': 8, 'pack.json': 8, 'é.txt': 0 });
});

test('a folder without a record, or with one that cannot be read, is refused', (t) => {
  refused(handMade(t, null, { 'mock.txt': 'x' }), /holds no pack\.json/);
  refused(handMade(t, 'mock'), /is not a record/);
});

test('a listed file that is missing refuses the zip', (t) => {
  refused(handMade(t, ['mock-gone.txt']), /mock-gone\.txt is listed in pack\.json and is missing/);
});

test('a listed path that leaves the folder refuses the zip', (t) => {
  const space = handMade(t, ['../mock-outside.txt']);
  fs.writeFileSync(path.join(space.root, 'mock-outside.txt'), 'mock outside');
  refused(space, /not inside the folder/);
});

test('a link that leads outside the folder refuses the zip', (t) => {
  const space = handMade(t, ['linked/mock.txt']);
  const elsewhere = path.join(space.root, 'elsewhere');
  fs.mkdirSync(elsewhere);
  fs.writeFileSync(path.join(elsewhere, 'mock.txt'), 'mock outside');
  // A junction needs no rights on Windows; other systems ignore the type and make a symlink.
  fs.symlinkSync(elsewhere, path.join(space.folder, 'linked'), 'junction');
  refused(space, /leads outside the folder/);
});

test('a target that cannot be written leaves nothing behind', (t) => {
  const space = handMade(t, []);
  fs.mkdirSync(space.target);
  const before = fs.readdirSync(space.root).sort();
  const result = run('zip', space.folder, space.target, '--replace');
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /could not be written/);
  assert.deepEqual(fs.readdirSync(space.root).sort(), before);
});

test('wrong usage exits 2', () => {
  for (const args of [[], ['mock'], ['mock', 'a.zip', 'extra'], ['mock', 'a.zip', '--force'], ['mock', '--replace']]) {
    const result = run('zip', ...args);
    assert.equal(result.status, 2, args.join(' '));
    assert.match(result.stderr, /zip <pack folder> <zip file> \[--replace\]/);
  }
});

test('python opens the zip and finds the same entries', async (t) => {
  if (spawnSync('python', ['-I', '-c', 'import zipfile']).status !== 0) return t.skip('python is not at hand, so no second reader opened the zip');
  const { out, target } = await packed(t);
  assert.equal(run('zip', out, target).status, 0);
  const script = 'import json,sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({"bad": z.testzip(), "files": {n: z.read(n).hex() for n in z.namelist()}}))';
  const result = spawnSync('python', ['-I', '-c', script, target], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const { bad, files } = JSON.parse(result.stdout);
  assert.equal(bad, null);
  assert.deepEqual(files, Object.fromEntries(Object.entries(folderFiles(out)).map(([name, bytes]) => [name, bytes.toString('hex')])));
});
