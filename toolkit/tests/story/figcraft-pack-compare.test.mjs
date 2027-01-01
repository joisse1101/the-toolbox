// The comparison of each packed page with its picture. The judging is tested with made-up findings; the packing with it needs FigCraft
// and playwright-cli with its headless shell, and is skipped without them.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { findTool } from '../../skills/jois-story-plan/canvas-export/browser.mjs';
import { comparePages, differences, MOST_PIXELS } from '../../skills/jois-figcraft-convert/pack/compare-pages.mjs';
import { makePack } from '../../skills/jois-figcraft-convert/pack/make.mjs';
import { ERROR, SIGNUP, figcraft, mockDesign, temporary } from './helpers/figcraft-screens.mjs';

const layer = { text: 'Sign up', x: 10, y: 20, width: 50, height: 15, align: 'left', lines: 1 };
const shown = { text: 'Sign up', box: { x: 10, y: 20, width: 50, height: 15 }, lines: 1 };
const same = { count: MOST_PIXELS, box: { x: 0, y: 0, width: 1, height: 1 } };
const judged = (text, pixels = same) => differences({ texts: [layer] }, { texts: text ? [text] : [], pixels });

test('a page is judged by its texts and its pixels', () => {
  assert.deepEqual(judged(shown), []);
  assert.deepEqual(judged({ ...shown, text: 'SIGN  UP' }), [], 'capitals come from the style');
  assert.match(judged({ ...shown, text: 'Log in' })[0], /does not show the text "sign up"/);
  assert.match(judged({ ...shown, lines: 2 })[0], /on 2 lines on the page and on 1 in the picture/);
  assert.match(judged({ ...shown, box: { ...shown.box, x: 30 } })[0], /20 px out of place/);
  assert.match(judged(null).join('; '), /the page has 0 texts and the screen 1/);
  assert.match(judged(shown, { count: MOST_PIXELS + 1, box: { x: 1, y: 2, width: 3, height: 4 } })[0], /looks different from the picture: 61 pixels differ, between x 1 to 4 and y 2 to 6/);
});

const { cli, skip } = figcraft();
const skipped = skip || (findTool() ? false : 'playwright-cli is not installed, so no page is compared with its picture');

test('packed pages are compared with their pictures', { skip: skipped }, async (t) => {
  const root = temporary(t);
  const file = await mockDesign(cli, root);
  const out = path.join(root, 'pack');
  let expected;
  // Keeps what the pack hands to the comparison, to compare changed pages again.
  const check = async (request) => {
    expected = request.screens;
    return comparePages(request);
  };
  const result = await makePack({ file, screens: [SIGNUP, ERROR, 'mock-star'], out, check });
  if (/: not checked: /.test(result.lines.join('\n'))) return t.skip(`the browser could not be used: ${result.lines[0]}`);

  await t.test('a page that matches is complete', () => {
    assert.match(result.lines.join('\n'), new RegExp(`^${SIGNUP}: complete$`, 'm'));
    assert.match(result.lines.join('\n'), new RegExp(`^${ERROR}: complete$`, 'm'));
  });

  await t.test('a page that really differs is recorded as incomplete', () => {
    assert.equal(result.code, 3);
    assert.match(result.lines.join('\n'), /^mock-star: incomplete: the page looks different from the picture: \d+ pixels differ/m);
  });

  await t.test('a page that lost a box or moved a text is incomplete', async () => {
    const page = path.join(out, `${SIGNUP}.html`);
    const original = fs.readFileSync(page, 'utf8');
    const screens = expected.filter((screen) => screen.path === `${SIGNUP}.html`);
    const again = async (html) => {
      assert.notEqual(html, original);
      fs.writeFileSync(page, html);
      const [answer] = await comparePages({ dir: out, screens });
      return answer;
    };
    const lost = await again(original.replace('<div class="card"></div>', ''));
    assert.equal(lost.result, 'incomplete');
    assert.match(lost.problems[0], /looks different from the picture/);
    const moved = await again(original.replace('<p class="title" style="', '<p class="title" style="margin-left: 12px; '));
    assert.equal(moved.result, 'incomplete');
    assert.match(moved.problems.join('; '), /the text "create your account, alice" is 12 px out of place/);
  });
});
