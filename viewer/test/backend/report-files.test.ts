import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestContext } from 'node:test';

import { listReports, readReport } from '#backend/storage/report-files.ts';

// Mock reports in temp folders only.
const made: string[] = [];
after(() => made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

function tmp(files: Record<string, string> = {}): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'report-files-'));
  made.push(dir);
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  return dir;
}

const namesOf = async (dir: string) => (await listReports(dir))?.map((r) => r.name);

// A file link needs a right Windows does not give every user; a test that cannot make one is skipped with that reason.
function fileLink(t: TestContext, target: string, link: string): boolean {
  try {
    fs.symlinkSync(target, link, 'file');
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EPERM') throw err;
    t.skip('this user may not create file links (EPERM)');
    return false;
  }
}

test('lists the .md files directly in the folder, in any letter case', async () => {
  const dir = tmp({ 'a.md': '', 'B.MD': '', 'notes.txt': '', 'a.md.bak': '', 'archive/old.md': '' });
  fs.mkdirSync(path.join(dir, 'folder.md'));
  assert.deepEqual(await namesOf(dir), ['a.md', 'B.MD']);
});

test('sorts by name without putting capitals first', async () => {
  const dir = tmp({ 'c.md': '', 'B.md': '', 'a.md': '' });
  assert.deepEqual(await namesOf(dir), ['a.md', 'B.md', 'c.md']);
});

test('returns an empty list when the folder holds no report', async () => {
  assert.deepEqual(await listReports(tmp({ 'notes.txt': '' })), []);
});

test('a report keeps its stamp until its content changes', async () => {
  const dir = tmp({ 'a.md': 'one' });
  const file = path.join(dir, 'a.md');
  const stampOf = async () => (await listReports(dir))?.[0]?.stamp;
  const at = new Date('2026-01-01T00:00:00Z');
  fs.utimesSync(file, at, at);
  const first = await stampOf();
  assert.equal(typeof first, 'string');
  await readReport(dir, 'a.md');
  assert.equal(await stampOf(), first);

  // Another size at the same time of change, then the same size at another time.
  fs.writeFileSync(file, 'three');
  fs.utimesSync(file, at, at);
  const longer = await stampOf();
  assert.notEqual(longer, first);
  fs.writeFileSync(file, 'eerht');
  const later = new Date('2026-01-01T00:00:01Z');
  fs.utimesSync(file, later, later);
  assert.notEqual(await stampOf(), longer);
});

test('reads a listed report by name', async () => {
  const dir = tmp({ 'week 1.md': '# Week\n' });
  assert.deepEqual(await readReport(dir, 'week 1.md'), { name: 'week 1.md', content: '# Week\n' });
});

test('lists and reads a file name that holds two dots or starts with them', async () => {
  const dir = tmp({ '..x.md': 'x', 'q3..final.md': 'q3' });
  assert.deepEqual(await namesOf(dir), ['..x.md', 'q3..final.md']);
  assert.equal((await readReport(dir, '..x.md')).content, 'x');
  assert.equal((await readReport(dir, 'q3..final.md')).content, 'q3');
});

test('refuses a name that holds a path, and the name of two dots', async () => {
  const dir = tmp({ 'reports/a.md': 'a', 'secret.md': 'secret' });
  const reports = path.join(dir, 'reports');
  for (const name of ['..\\secret.md', '../secret.md', '..\\x.md', '../x.md', 'sub/a.md', path.join(dir, 'secret.md'), '..']) {
    await assert.rejects(readReport(reports, name), { status: 400 }, name);
  }
});

test('answers not found for a name that is not in the list', async () => {
  const dir = tmp({ 'a.md': '', 'notes.txt': 'x' });
  for (const name of ['missing.md', 'notes.txt', 'A.md']) {
    await assert.rejects(readReport(dir, name), { status: 404 }, name);
  }
});

test('neither lists nor reads a file link that leads outside the folder', async (t) => {
  const outside = tmp({ 'secret.md': 'secret' });
  const dir = tmp();
  if (!fileLink(t, path.join(outside, 'secret.md'), path.join(dir, 'report.md'))) return;
  assert.deepEqual(await namesOf(dir), []);
  await assert.rejects(readReport(dir, 'report.md'), { status: 404 });
});

test('lists and reads a file link that stays inside the folder', async (t) => {
  const dir = tmp({ 'archive/old.md': 'old' });
  if (!fileLink(t, path.join(dir, 'archive', 'old.md'), path.join(dir, 'current.md'))) return;
  assert.deepEqual(await namesOf(dir), ['current.md']);
  assert.equal((await readReport(dir, 'current.md')).content, 'old');
});

test('neither lists nor reads a folder link named like a report', async () => {
  const outside = tmp({ 'secret.md': 'secret' });
  const dir = tmp();
  fs.symlinkSync(outside, path.join(dir, 'out.md'), 'junction');
  assert.deepEqual(await namesOf(dir), []);
  await assert.rejects(readReport(dir, 'out.md'), { status: 404 });
});

test('lists the reports of a folder that is linked through a link', async () => {
  const real = tmp({ 'a.md': 'a' });
  const link = path.join(tmp(), 'link');
  fs.symlinkSync(real, link, 'junction');
  assert.deepEqual(await namesOf(link), ['a.md']);
});

test('returns null for a missing folder and for a file as the folder', async () => {
  const dir = tmp({ 'a.md': '' });
  assert.equal(await listReports(path.join(dir, 'missing')), null);
  assert.equal(await listReports(path.join(dir, 'a.md')), null);
  await assert.rejects(readReport(path.join(dir, 'missing'), 'a.md'), { status: 404 });
});
