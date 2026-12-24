import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { findProgram } from '#backend/storage/programs.ts';
import type { ConfiguredPrograms, ProgramName, SearchOptions } from '#backend/storage/programs.ts';

// Made-up programs in temp folders: nothing is run, and nothing of this computer is searched.
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'programs-test-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const EXE = process.platform === 'win32' ? '.exe' : '';
const NONE: ConfiguredPrograms = { pandocPath: null, libreOfficePath: null, docsFolder: null };
const NO_FOLDERS: Record<ProgramName, string[]> = { pandoc: [], libreOffice: [] };

function folder(name: string): string {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// A file that stands for a program, in the folder `name`.
function program(name: string, file = `pandoc${EXE}`): string {
  const full = path.join(folder(name), file);
  fs.writeFileSync(full, '');
  return full;
}

function search(pathEntries: string[], installFolders = NO_FOLDERS): SearchOptions {
  return { env: { PATH: pathEntries.join(path.delimiter) }, installFolders };
}

test('the config path wins over PATH, and PATH wins over the install folders', () => {
  const configured = program('order/config');
  const first = program('order/first');
  const second = program('order/second');
  const installed = program('order/installed');
  const options = search([path.dirname(first), path.dirname(second)], { pandoc: [path.dirname(installed)], libreOffice: [] });

  assert.deepEqual(findProgram('pandoc', { ...NONE, pandocPath: configured }, options), { path: configured, key: null });
  assert.deepEqual(findProgram('pandoc', NONE, options), { path: first, key: null });
  fs.rmSync(first);
  assert.deepEqual(findProgram('pandoc', NONE, options), { path: second, key: null });
  fs.rmSync(second);
  assert.deepEqual(findProgram('pandoc', NONE, options), { path: installed, key: null });
});

test('LibreOffice is soffice and is found in an install folder that is not on PATH', () => {
  const office = program('office', `soffice${EXE}`);

  const found = findProgram('libreOffice', NONE, search([], { pandoc: [], libreOffice: [path.dirname(office)] }));

  assert.deepEqual(found, { path: office, key: null });
});

test('a relative PATH entry is left out, and quotes around an entry are removed', () => {
  const near = program('relative');
  const quoted = program('quoted');
  const before = process.cwd();
  process.chdir(path.dirname(near));
  try {
    assert.equal(findProgram('pandoc', NONE, search(['.', '', `..${path.sep}relative`])).path, null);
  } finally {
    process.chdir(before);
  }
  assert.equal(findProgram('pandoc', NONE, search([`"${path.dirname(quoted)}"`])).path, quoted);
});

test('nothing is taken from the linked folder, by PATH or by the config', () => {
  const inside = program('linked/tools');
  const docsFolder = path.join(tmp, 'linked');
  const outside = program('outside');
  const options = search([path.dirname(inside), path.dirname(outside)]);

  assert.equal(findProgram('pandoc', { ...NONE, docsFolder }, options).path, outside);
  assert.deepEqual(findProgram('pandoc', { ...NONE, docsFolder, pandocPath: inside }, options), { path: null, key: 'pandocPath' });
});

test('a config path that names no file or a folder is missing with its key, and nothing is searched instead', () => {
  const found = program('wrong/path');
  const options = search([path.dirname(found)]);
  for (const wrong of [path.join(tmp, 'wrong', `gone${EXE}`), folder(`wrong/folder${EXE}`)]) {
    assert.deepEqual(findProgram('pandoc', { ...NONE, pandocPath: wrong }, options), { path: null, key: 'pandocPath' }, wrong);
  }
  const office = findProgram('libreOffice', { ...NONE, libreOfficePath: path.join(tmp, `gone${EXE}`) }, options);
  assert.deepEqual(office, { path: null, key: 'libreOfficePath' });
});

test('on Windows only an .exe counts', () => {
  const plain = program('windows', 'pandoc');
  const script = program('windows', 'pandoc.cmd');
  const options: SearchOptions = { env: { Path: path.dirname(plain) }, platform: 'win32', installFolders: NO_FOLDERS };

  assert.equal(findProgram('pandoc', NONE, options).path, null);
  assert.deepEqual(findProgram('pandoc', { ...NONE, pandocPath: script }, options), { path: null, key: 'pandocPath' });
  const exe = program('windows', 'pandoc.exe');
  assert.equal(findProgram('pandoc', NONE, options).path, exe);
});

test('the usual install folders of Windows and macOS', () => {
  const seen: string[] = [];
  const exists = (file: string) => { seen.push(file); return false; };
  const root = path.join(tmp, 'roots');
  const env = { LocalAppData: path.join(root, 'local'), ProgramFiles: path.join(root, 'files'), 'ProgramFiles(x86)': path.join(root, 'x86') };

  findProgram('pandoc', NONE, { env, platform: 'win32', exists });
  findProgram('libreOffice', NONE, { env, platform: 'win32', exists });
  findProgram('libreOffice', NONE, { env: {}, platform: 'darwin', exists });

  assert.deepEqual(seen, [
    path.join(root, 'local', 'Pandoc', 'pandoc.exe'),
    path.join(root, 'files', 'Pandoc', 'pandoc.exe'),
    path.join(root, 'files', 'LibreOffice', 'program', 'soffice.exe'),
    path.join(root, 'x86', 'LibreOffice', 'program', 'soffice.exe'),
    path.join('/Applications/LibreOffice.app/Contents/MacOS', 'soffice'),
  ]);
});

test('nothing found', () => {
  assert.deepEqual(findProgram('pandoc', NONE, search([folder('empty')])), { path: null, key: null });
  assert.deepEqual(findProgram('libreOffice', NONE, { env: {}, installFolders: NO_FOLDERS }), { path: null, key: null });
});
