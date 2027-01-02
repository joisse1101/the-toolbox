import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { checkPointerRequest, DESIGNS_KEY_ORDER, isSameFile, nextCanvas, recordedPath } from '../../shared/skill-support/design-pointer.ts';
import type { CanvasRequest } from '../../shared/skill-support/design-pointer.ts';

const LINK = 'https://claude.ai/artifact/mockslug1';
const FILE = 'designs/habits.figcraft';
const ROOT = path.resolve('mock-repos', 'mock-app');
const OUTSIDE = path.resolve('mock-designs', 'habits.figcraft');
const request = (over: Partial<CanvasRequest> = {}): CanvasRequest => ({ form: 'canvas', name: 'habits-pages', title: 'Habits', file: FILE, pages: false, ...over });

test('accepts a canvas request and defaults pages to false', () => {
  const result = checkPointerRequest({ canvas: { name: 'habits-pages', title: 'Habits', file: FILE } });
  assert.deepEqual(result, { ok: true, request: request() });
});

test('keeps designSystem only when the request gives it', () => {
  const result = checkPointerRequest({ canvas: { name: 'habits-pages', title: 'Habits', file: FILE, designSystem: false } });
  assert.deepEqual(result, { ok: true, request: request({ designSystem: false }) });
});

test('rejects a file that does not end in .figcraft, a bad canvas name and an extra field', () => {
  const result = checkPointerRequest({ canvas: { name: 'Bad Name', title: 'T', file: 'designs/habits.html', extra: 1 } });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.errors.length, 3);
  assert.match(result.errors.join('\n'), /canvas\.extra is not allowed/);
  assert.match(result.errors.join('\n'), /lowercase words joined by hyphens/);
  assert.match(result.errors.join('\n'), /ending in \.figcraft/);
});

test('refuses a claude.ai link in a canvas request and names the converter', () => {
  const result = checkPointerRequest({ canvas: { name: 'habits-pages', title: 'Habits', url: LINK } });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.errors[0], /jois-figcraft-convert/);
});

test('refuses the removed designSystem form and says the design system is a page of the file', () => {
  const result = checkPointerRequest({ designSystem: { title: 'S', url: LINK } });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.errors[0], /page `Design system` of the FigCraft file/);
});

test('accepts a scope request by default', () => {
  const result = checkPointerRequest({ scope: { type: 'feature', epic: 'E', feature: 'F' }, canvas: 'habits-pages' });
  assert.deepEqual(result, { ok: true, request: { form: 'scope', scope: { type: 'feature', epic: 'E', feature: 'F' }, canvas: 'habits-pages' } });
});

test('refuses the old { scope, url } request', () => {
  const result = checkPointerRequest({ scope: { type: 'epic', epic: 'E' }, url: LINK });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.errors[0], /no longer accepted/);
});

test('names the field at fault in a bad scope', () => {
  const result = checkPointerRequest({ scope: { type: 'story', epic: 'E', feature: 'F' }, canvas: 'habits-pages' });
  assert.equal(result.ok, false);
  if (!result.ok) assert.deepEqual(result.errors, ['scope.title must be a non-empty string']);
});

test('turning the scope form off refuses a scope request and lists only the canvas form', () => {
  const result = checkPointerRequest({ scope: { type: 'epic', epic: 'E' }, canvas: 'habits-pages' }, { allowScope: false });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.errors.length, 1);
    assert.doesNotMatch(result.errors[0], /scope/);
  }
});

test('turning the scope form off still accepts a canvas', () => {
  assert.equal(checkPointerRequest({ canvas: { name: 'a', title: 'T', file: FILE, pages: true } }, { allowScope: false }).ok, true);
});

test('the key order of designs.json is fixed', () => {
  assert.deepEqual(DESIGNS_KEY_ORDER, ['designSystem', 'canvases', 'pages', 'designs']);
});

test('a path in the project is recorded from its root with forward slashes', () => {
  assert.equal(recordedPath(path.join(ROOT, 'designs', 'habits.figcraft'), ROOT), 'designs/habits.figcraft');
  assert.equal(recordedPath(path.join('designs', 'habits.figcraft'), ROOT), 'designs/habits.figcraft');
});

test('a path outside the project is recorded as its full path', () => {
  assert.equal(recordedPath(OUTSIDE, ROOT), OUTSIDE);
  assert.equal(recordedPath('../mock-other/habits.figcraft', ROOT), path.resolve(ROOT, '..', 'mock-other', 'habits.figcraft'));
});

test('two paths are the same file when they resolve to one place', () => {
  assert.equal(isSameFile(FILE, path.join(ROOT, 'designs', 'habits.figcraft'), ROOT), true);
  assert.equal(isSameFile(FILE, OUTSIDE, ROOT), false);
  assert.equal(isSameFile(FILE, FILE.toUpperCase(), ROOT), process.platform === 'win32');
});

test('a name goes from a claude.ai link to a file', () => {
  const made = nextCanvas({ title: 'Habits', url: LINK }, request(), ROOT);
  assert.deepEqual(made, { ok: true, entry: { title: 'Habits', file: FILE }, isUnchanged: false });
});

test('a name never goes from one file to another', () => {
  const made = nextCanvas({ title: 'Habits', file: FILE }, request({ file: OUTSIDE }), ROOT);
  assert.deepEqual(made, { ok: false, heldFile: FILE });
});

test('the same file with a new title or designSystem is an update, and the same entry is unchanged', () => {
  const held = { title: 'Habits', file: FILE, designSystem: true };
  assert.deepEqual(nextCanvas(held, request(), ROOT), { ok: true, entry: held, isUnchanged: true });
  const retitled = nextCanvas(held, request({ title: 'Habits 2', designSystem: false }), ROOT);
  assert.deepEqual(retitled, { ok: true, entry: { title: 'Habits 2', file: FILE, designSystem: false }, isUnchanged: false });
});
