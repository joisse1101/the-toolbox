// What the browser draws in a control or by a mask of its own: a date field's text and calendar, faded disabled marks, the border of
// a field set with a hidden legend and the fade of a scrolling list. The page script's functions run on made-up elements, and the
// comparison on made-up layers. Neither a browser nor FigCraft is needed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { judge } from '../../skills/jois-figcraft-convert/convert/compare.mjs';
import { controlExpected, controlMarks, darkLook, dateShown, markDrawing } from '../../skills/jois-figcraft-convert/convert/walk-controls.mjs';
import { notchOf } from '../../skills/jois-figcraft-convert/convert/walk-details.mjs';
import { coversLater, liftedRank } from '../../skills/jois-figcraft-convert/convert/walk-page.mjs';
import { colorOf, fadeLayers, fadesOf } from '../../skills/jois-figcraft-convert/convert/walk-paint.mjs';

const look = { appearance: 'auto', colorScheme: 'normal', accentColor: 'auto', resize: 'none', color: 'rgb(0, 0, 0)', position: 'static', float: 'none', backgroundImage: 'none', backgroundColor: 'rgba(0, 0, 0, 0)', borderRightWidth: '1px', paddingRight: '10px', paddingLeft: '10px', borderLeftWidth: '1px', borderTopWidth: '1px' };
const element = (more = {}, style = {}) => ({ localName: 'input', type: 'text', value: '', matches: () => false, style: { ...look, ...style }, ...more });
Object.assign(globalThis, { getComputedStyle: (e) => e.style, darkLook, colorOf, markDrawing, dateShown });
const box = { x: 10, y: 20, w: 150, h: 32 };

test('an empty date field asks for its date in letters and a filled one shows it', () => {
  assert.match(dateShown(element({ type: 'date' })), /^(mm|dd|yyyy)\W+(mm|dd|yyyy)\W+(mm|dd|yyyy)$/);
  const shown = dateShown(element({ type: 'date', value: '2026-03-05' }));
  for (const part of ['2026', '03', '05']) assert.ok(shown.includes(part), shown);
});

test('a date field has a calendar, but not a disabled or read-only one', () => {
  assert.deepEqual(controlMarks(element({ type: 'date' }), box).map((m) => m.name), ['calendar']);
  assert.deepEqual(controlMarks(element({ type: 'date', readOnly: true }), box), []);
  assert.deepEqual(controlMarks(element({ type: 'date', matches: () => true }), box), []);
});

test('a disabled check box and radio button are faded, whatever the accent colour', () => {
  for (const type of ['checkbox', 'radio']) {
    const marks = controlMarks(element({ type, checked: true, matches: () => true }, { accentColor: 'rgb(200, 0, 0)' }), { x: 0, y: 0, w: 13, h: 13 });
    const paints = JSON.stringify(marks.map((m) => m.paint));
    assert.ok(!paints.includes('#c80000') && paints.includes(type === 'radio' ? '#7676764d' : '#c4c4c4c6'), paints);
  }
});

test('a disabled box of the light look is as light as the browser draws it, and the dark look is its own', () => {
  globalThis.matchMedia = () => ({ matches: false });
  const at = { x: 0, y: 0, w: 13, h: 13 };
  const fill = (type, more, style) => controlMarks(element({ type, ...more }, style), at)[0].paint.fill;
  for (const type of ['checkbox', 'radio']) {
    assert.equal(fill(type, { matches: () => true }, { colorScheme: 'light dark' }), '#f8f8f8ab');
    assert.equal(fill(type, { matches: () => true }, { colorScheme: 'dark' }), '#3b3b3bff');
    assert.equal(fill(type, {}), '#ffffffff');
  }
  assert.equal(fill('checkbox', { checked: true, matches: () => true }), '#c4c4c4c6');
});

const field = (legend) => ({ localName: 'fieldset', children: [legend] });
const legend = (style) => ({ localName: 'legend', style: { ...look, ...style }, getBoundingClientRect: () => ({ left: 20, right: 80, top: 0, width: 60, height: 20 }) });

test('only a legend in the flow leaves a gap in the border of its field set', () => {
  const at = { x: 10, y: 0, w: 100, h: 60 };
  assert.ok(notchOf(field(legend({})), look, at));
  assert.equal(notchOf(field(legend({ position: 'absolute' })), look, at), null);
});

const MASK = 'linear-gradient(rgba(0, 0, 0, 0) 0px, rgb(0, 0, 0) 0px, rgb(0, 0, 0) calc(100% - 40px), rgba(0, 0, 0, 0) 100%)';

test('the fade at the end of a list becomes its ground laid over it', () => {
  const bands = fadesOf(MASK, 100);
  assert.deepEqual(bands, [{ y: 60, h: 40, from: 1, to: 0 }]);
  const parent = { style: { ...look, backgroundColor: 'rgb(247, 247, 247)' } };
  const [layer] = fadeLayers({ parentElement: parent }, { x: 5, y: 10, w: 200, h: 100 }, bands);
  assert.deepEqual([layer.y, layer.h, layer.paint.gradient.stops], [70, 40, [['#f7f7f700', 0], ['#f7f7f7ff', 1]]]);
  assert.equal(fadesOf('radial-gradient(black, transparent)', 100), null);
});

const node = (control) => ({ kind: 'box', name: 'mock-field', x: 10, y: 10, w: 150, h: 32, drawn: { control } });
const layer = (id, parent, type, x, y, width, height, more) => ({ id, parent, type, width, height, transform: [1, 0, 0, 1, x, y], ...more });
const doc = (...children) => ({ drawn: true, nodes: Object.fromEntries([layer(1, null, 'frame', 0, 0, 300, 100, { children: [2] }), layer(2, 1, 'frame', 10, 10, 150, 32, { children: children.map((c) => c.id) }), ...children].map((n) => [n.id, n])) });
const reasons = (control, ...children) => judge({ records: [{ node: node(control), id: 2 }], doc: doc(...children), frameId: 1, picture: { differences: [] } }).reasons.filter((reason) => !reason.startsWith('text that'));
const control = { text: 'mm/dd/yyyy', marks: [{ what: 'calendar icon', x: 124, y: 10, w: 11, h: 12 }] };
const words = layer(3, 2, 'text', 11, 6, 80, 20, { characters: 'mm/dd/yyyy' });
const icon = layer(4, 2, 'vector', 124, 10, 11, 12, {});

test('a field that lacks its placeholder or its icon is poor', () => {
  assert.deepEqual(reasons(control, words, icon), []);
  assert.deepEqual(reasons(control, icon), ['the field box "mock-field" does not show "mm/dd/yyyy"']);
  assert.deepEqual(reasons(control, words), ['the calendar icon of box "mock-field" is missing']);
});

test('what a control must show follows from its state', () => {
  assert.deepEqual(controlExpected(element({ type: 'date' }), box).marks.map((m) => m.what), ['calendar icon']);
  assert.deepEqual(controlExpected(element({ type: 'checkbox', checked: true }), box).marks.map((m) => m.what), ['checkbox box', 'checkbox mark']);
  assert.equal(controlExpected(element({ type: 'text' }), box), null);
});

test('a panel that hangs out of its box stays over what comes after it', () => {
  const at = (y, h, rank = 0, kids = []) => ({ x: 0, y, w: 100, h, rank, kids });
  const panel = at(40, 200, 2);
  assert.equal(liftedRank(0, { x: 0, y: 0, w: 100, h: 40 }, [panel]), 2);
  assert.equal(liftedRank(0, { x: 0, y: 0, w: 100, h: 400 }, [panel]), 0);
  assert.equal(coversLater([at(0, 40, 2, [panel]), at(60, 100)]), true);
  assert.equal(coversLater([at(0, 40), at(60, 100)]), false);
});

test('controls are dark only where the browser would draw them so', () => {
  globalThis.matchMedia = () => ({ matches: false });
  assert.deepEqual(['dark', 'light dark', 'normal'].map(darkLook), [true, false, false]);
});
