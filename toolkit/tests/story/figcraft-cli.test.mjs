// Finding figcraft-cli and reading its version, with stand-in programs in a temp folder.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findFigcraft, readVersion, TESTED_VERSION, versionWarning } from '../../skills/jois-figcraft-convert/figcraft/cli.mjs';

const NAME = process.platform === 'win32' ? 'figcraft-cli.exe' : 'figcraft-cli';

function tempFolder(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-cli-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}

function write(file, text = '') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

const standIn = (folder, printed) => write(path.join(folder, 'figcraft-cli.mjs'), `console.log(${JSON.stringify(printed)});\n`);

test('the path the user set comes before the PATH', (t) => {
  const folder = tempFolder(t);
  const set = standIn(folder, '');
  write(path.join(folder, 'bin', NAME));
  assert.equal(findFigcraft({ FIGCRAFT_CLI: set, PATH: path.join(folder, 'bin') }), set);
});

test('a set path that names no file is an error, not a reason to look elsewhere', (t) => {
  const folder = tempFolder(t);
  write(path.join(folder, 'bin', NAME));
  assert.throws(() => findFigcraft({ FIGCRAFT_CLI: path.join(folder, 'mock-none'), PATH: path.join(folder, 'bin') }), /FIGCRAFT_CLI names no file/);
});

test('a tool on the PATH comes before the usual install folder', (t) => {
  const folder = tempFolder(t);
  const onPath = write(path.join(folder, 'bin', NAME));
  write(path.join(folder, 'local', 'Programs', 'ArtCraft', 'FigCraft', 'figcraft-cli.exe'));
  assert.equal(findFigcraft({ PATH: path.join(folder, 'bin'), LOCALAPPDATA: path.join(folder, 'local') }), onPath);
});

test('the usual install folder is used when the tool is not on the PATH', { skip: process.platform !== 'win32' }, (t) => {
  const folder = tempFolder(t);
  const installed = write(path.join(folder, 'Programs', 'ArtCraft', 'FigCraft', NAME));
  assert.equal(findFigcraft({ PATH: '', LOCALAPPDATA: folder }), installed);
});

test('with no tool anywhere the error says how to install it', (t) => {
  const folder = tempFolder(t);
  assert.throws(() => findFigcraft({ PATH: folder, LOCALAPPDATA: folder }), /was not found\. Install FigCraft/);
});

test('the version is read from the tool, and the tested one gives no warning', async (t) => {
  const version = await readVersion(standIn(tempFolder(t), `figcraft-cli ${TESTED_VERSION}`));
  assert.equal(version, TESTED_VERSION);
  assert.equal(versionWarning(version), null);
});

test('another version gives a warning that names both versions', async (t) => {
  const version = await readVersion(standIn(tempFolder(t), 'figcraft-cli 9.0.0'));
  assert.equal(version, '9.0.0');
  assert.match(versionWarning(version), /9\.0\.0.*0\.21\.0/);
});

test('a program that prints no version is an error', async (t) => {
  await assert.rejects(readVersion(standIn(tempFolder(t), 'mock')), /gave no version/);
});
