import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPointerRequest, DESIGNS_KEY_ORDER } from '../../shared/skill-support/design-pointer.ts';

const LINK = 'https://claude.ai/artifact/mockslug1';

test('accepts a designSystem request', () => {
  const result = checkPointerRequest({ designSystem: { title: 'System', url: LINK } });
  assert.deepEqual(result, { ok: true, request: { form: 'designSystem', value: { title: 'System', url: LINK } } });
});

test('accepts a canvas request and defaults pages to false', () => {
  const result = checkPointerRequest({ canvas: { name: 'habits-pages', title: 'Habits', url: LINK } });
  assert.deepEqual(result, { ok: true, request: { form: 'canvas', name: 'habits-pages', title: 'Habits', url: LINK, pages: false } });
});

test('rejects a link with a fragment, a bad canvas name and an extra field', () => {
  const result = checkPointerRequest({ canvas: { name: 'Bad Name', title: 'T', url: `${LINK}#artboard-x`, extra: 1 } });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.errors.length, 3);
  assert.match(result.errors.join('\n'), /canvas\.extra is not allowed/);
  assert.match(result.errors.join('\n'), /lowercase words joined by hyphens/);
  assert.match(result.errors.join('\n'), /canvas\.url must be a claude\.ai artifact link/);
});

test('refuses a second form sent with designSystem', () => {
  const result = checkPointerRequest({ designSystem: { title: 'S', url: LINK }, canvas: 'x' });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.errors[0], /cannot be sent with "designSystem"/);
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

test('turning the scope form off refuses a scope request and lists only the two forms', () => {
  const result = checkPointerRequest({ scope: { type: 'epic', epic: 'E' }, canvas: 'habits-pages' }, { allowScope: false });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.errors.length, 1);
    assert.doesNotMatch(result.errors[0], /scope/);
  }
});

test('turning the scope form off still accepts designSystem and canvas', () => {
  assert.equal(checkPointerRequest({ designSystem: { title: 'S', url: LINK } }, { allowScope: false }).ok, true);
  assert.equal(checkPointerRequest({ canvas: { name: 'a', title: 'T', url: LINK, pages: true } }, { allowScope: false }).ok, true);
});

test('the key order of designs.json is fixed', () => {
  assert.deepEqual(DESIGNS_KEY_ORDER, ['designSystem', 'canvases', 'pages', 'designs']);
});
