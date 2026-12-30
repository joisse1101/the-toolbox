import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readBuiltStories } from '#backend/storage/built-stories.ts';

// Mock data only: each test builds its own temp data folder with one backlog.
const STORY = { id: 'B1-AUTH-0001', title: 'Sign in' };
const OTHER = { id: 'B1-AUTH-0002', title: 'Sign out' };
const NOTHING = { stories: [], unreadable: [] };

const tempData = () => fs.mkdtempSync(path.join(os.tmpdir(), 'built-stories-test-'));
const source = (...stories: unknown[]) => JSON.stringify({ stories });

// Writes `files` (name -> text) into slices/<slice>/ of the backlog `a`.
function slice(dataDir: string, folder: string, files: Record<string, string>): void {
  const dir = path.join(dataDir, 'a', 'slices', folder);
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
}
const finished = (...stories: unknown[]) => ({ 'ARCHIVED.md': '', 'source.json': source(...stories) });
const planned = (...stories: unknown[]) => ({ 'tasks.md': '', 'source.json': source(...stories) });

test('slice archived: its stories are built', async () => {
  const data = tempData();
  slice(data, 'archived/streaks', finished({ ...STORY, hash: 'x', epic: 'Auth', feature: 'Login' }));
  assert.deepEqual(await readBuiltStories(data, 'a'), { stories: [STORY], unreadable: [] }, 'only the ID and the title are answered');
});

test('slice archived but not moved: its stories are built', async () => {
  const data = tempData();
  slice(data, 'streaks', finished(STORY));
  assert.deepEqual(await readBuiltStories(data, 'a'), { stories: [STORY], unreadable: [] });
});

test('slice not archived: its stories are not built', async () => {
  const data = tempData();
  slice(data, 'streaks', planned(STORY));
  assert.deepEqual(await readBuiltStories(data, 'a'), NOTHING);
});

test('archived slice opened again: ARCHIVED.md beside tasks.md is not finished', async () => {
  const data = tempData();
  slice(data, 'streaks', { ...finished(STORY), 'tasks.md': '' });
  slice(data, 'archived/badges', { ...finished(OTHER), 'tasks.md': '' });
  assert.deepEqual(await readBuiltStories(data, 'a'), NOTHING);
});

test('built story planned in another slice: it is not built, matched by ID and title', async () => {
  const data = tempData();
  slice(data, 'archived/streaks', finished(STORY, OTHER));
  slice(data, 'badges', planned({ id: STORY.id, title: ' SIGN IN ' }, { id: OTHER.id, title: 'Another story' }));
  assert.deepEqual(await readBuiltStories(data, 'a'), { stories: [OTHER], unreadable: [] });
});

test('a story of two finished slices is answered once', async () => {
  const data = tempData();
  slice(data, 'archived/streaks', finished(STORY));
  slice(data, 'archived/badges', finished({ id: STORY.id, title: 'sign in' }));
  assert.equal((await readBuiltStories(data, 'a')).stories.length, 1);
});

test('a leftover folder with no slice file is ignored', async () => {
  const data = tempData();
  slice(data, 'leftover', { 'notes.txt': 'x' });
  slice(data, 'archived/empty', {});
  assert.deepEqual(await readBuiltStories(data, 'a'), NOTHING);
});

test('a slice in both places: an unfinished one keeps its stories out, whichever folder holds it', async () => {
  const data = tempData();
  slice(data, 'streaks', planned(STORY));
  slice(data, 'archived/streaks', finished(STORY));
  assert.deepEqual(await readBuiltStories(data, 'a'), NOTHING);

  const reversed = tempData();
  slice(reversed, 'streaks', finished(STORY));
  slice(reversed, 'archived/streaks', planned(STORY));
  assert.deepEqual(await readBuiltStories(reversed, 'a'), NOTHING);
});

test('a missing slices folder is an empty answer', async () => {
  const data = tempData();
  fs.mkdirSync(path.join(data, 'a'));
  assert.deepEqual(await readBuiltStories(data, 'a'), NOTHING);
});

test('a slices folder that cannot be listed is an error', async () => {
  const data = tempData();
  fs.mkdirSync(path.join(data, 'a'));
  fs.writeFileSync(path.join(data, 'a', 'slices'), 'not a folder');
  await assert.rejects(readBuiltStories(data, 'a'), { code: 'ENOTDIR' });
});

test('a damaged source.json of a finished slice is named; the other slices are still read', async () => {
  const data = tempData();
  slice(data, 'archived/streaks', finished(STORY));
  slice(data, 'archived/badges', { 'ARCHIVED.md': '', 'source.json': '{ not json' });
  slice(data, 'archived/levels', { 'ARCHIVED.md': '', 'source.json': '{}' });
  slice(data, 'archived/points', finished({ id: OTHER.id }));
  slice(data, 'ranks', { 'ARCHIVED.md': '' });
  assert.deepEqual(await readBuiltStories(data, 'a'), { stories: [STORY], unreadable: ['badges', 'levels', 'points', 'ranks'] });
});

test('a damaged source.json of an unfinished slice is ignored', async () => {
  const data = tempData();
  slice(data, 'archived/streaks', finished(STORY));
  slice(data, 'badges', { 'tasks.md': '', 'source.json': '{ not json' });
  assert.deepEqual(await readBuiltStories(data, 'a'), { stories: [STORY], unreadable: [] });
});
