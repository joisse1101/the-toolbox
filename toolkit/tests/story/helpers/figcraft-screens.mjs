// A made-up FigCraft file for the pack tests, and the tools those tests need.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { findFigcraft } from '../../../skills/jois-figcraft-convert/figcraft/cli.mjs';
import { runScript } from '../../../skills/jois-figcraft-convert/convert/figcraft-run.mjs';

export function figcraft() {
  try {
    return { cli: findFigcraft(), skip: false };
  } catch {
    return { skip: 'FigCraft is not installed, so packing from a FigCraft file is not tested' };
  }
}

export const SIGNUP = 'signup-form-default-desktop';
export const ERROR = 'signup-form-error-desktop';
export const HIDDEN_WORDS = ['mock-hidden-note', 'mock-nested-note', 'mock-hidden-value', 'mock-comment-words', 'mock-component-words', 'mock-hidden-layer'];

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(body));
  return Buffer.concat([length, body, crc]);
};

// A picture of one colour that carries a note, which a pack has to drop.
export function picture([red, green, blue]) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(4, 0);
  head.writeUInt32BE(4, 4);
  head.set([8, 2], 8);
  const line = Buffer.from([0, ...[0, 1, 2, 3].flatMap(() => [red, green, blue])]);
  const pixels = Buffer.concat([line, line, line, line]);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('tEXt', Buffer.from('Author\0mock-picture-note', 'latin1')),
    chunk('IDAT', zlib.deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const command = (name, params) => ({ command: name, params });
const node = (parent, params) => command('node.create', { parent, ...params });
const text = (parent, name, x, y, content, props = {}) => node(parent, { type: 'text', name, x, y, text: content, props });
const frame = (name, extra = {}) => command('node.create', { type: 'frame', name, width: 600, height: 400, props: { fill: '#FFFFFF' }, ...extra });

// A temp folder that is removed after the test.
export function temporary(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-screens-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
  return root;
}

// -> the path of a new mock.figcraft in `root`, with the frames
//   SIGNUP: texts, a component instance, a bound variable, two images, a shadow, a hidden text, a hidden group and a comment,
//   ERROR: a text,
//   mock-private-link / -text / -target: a claude.ai address in a link, a text or a prototype target,
//   mock-star, whose star FigCraft's page code draws as a square,
//   mock-variants: an instance of a variant of the set Chip and a drawing,
//   mock-variants: an instance of a variant of the set Chip and a drawing,
//   mock-missing-font, mock-doubled (twice), and `fillers` more empty frames.
export async function mockDesign(cli, root, { fillers = 0 } = {}) {
  const file = path.join(root, 'mock.figcraft');
  const red = path.join(root, 'red.png');
  const green = path.join(root, 'green.png');
  fs.writeFileSync(red, picture([200, 40, 40]));
  fs.writeFileSync(green, picture([40, 140, 60]));
  const run = (commands, input = file) => runScript({ cli, work: root, commands, input: input ?? undefined, output: file });

  const [page] = await run([command('page.add', { name: 'signup' })], null);
  const [signup, error, button, tokens, linked, written, targeted, odd, starred] = await run([
    frame(SIGNUP, { parent: page.id }),
    frame(ERROR, { parent: page.id, x: 700 }),
    node(page.id, {
      type: 'component', name: 'Button', x: 1400, width: 160, height: 40, props: { fill: '#2255CC', description: 'mock-component-words' },
      children: [{ type: 'text', name: 'Label', x: 16, y: 12, text: 'Label', props: { fill: '#FFFFFF' } }, { type: 'text', name: 'Hint', x: 90, y: 12, text: 'Hint', props: { fill: '#FFFFFF' } }],
    }),
    command('variable.createCollection', { name: 'mock-tokens' }),
    frame('mock-private-link', { parent: page.id, y: 500 }),
    frame('mock-private-text', { parent: page.id, x: 700, y: 500 }),
    frame('mock-private-target', { parent: page.id, x: 1400, y: 500 }),
    frame('mock-missing-font', { parent: page.id, y: 1000 }),
    frame('mock-star', { parent: page.id, x: 2100 }),
    frame('mock-doubled', { parent: page.id, x: 700, y: 1000 }),
    frame('mock-doubled', { parent: page.id, x: 1400, y: 1000 }),
    ...Array.from({ length: fillers }, (_, i) => frame(`mock-filler-${i}`, { parent: page.id, x: i * 700, y: 2000 })),
  ]);
  const [label, hint] = button.children;
  const [, , colour] = await run([
    command('component.addProperty', { id: button.id, name: 'Label', type: 'text', layer: label.id }),
    command('component.addProperty', { id: button.id, name: 'Hint', type: 'text', layer: hint.id }),
    command('variable.create', { collection: tokens.id, name: 'colour/brand', type: 'color', value: '#CC2200' }),
    command('component.addProperty', { id: button.id, name: 'ShowHint', type: 'boolean', layer: hint.id, default: true }),
  ]);
  const [instance, , , , , swatch, , , link, , target] = await run([
    command('instance.create', { component: button.id, parent: signup.id, x: 40, y: 200 }),
    text(signup.id, 'title', 40, 40, 'Create your account, alice', { fontSize: 32, fill: '#111111' }),
    node(signup.id, { type: 'text', name: 'note', x: 40, y: 100, width: 400, height: 40, text: 'We send one e-mail to alice@example.com to check that the address is yours, and nothing else.', props: { fontSize: 14, fill: '#444444' } }),
    text(signup.id, 'secret', 40, 260, 'mock-hidden-note', { visible: false }),
    node(signup.id, { type: 'frame', name: 'mock-hidden-layer', x: 40, y: 300, width: 200, height: 60, props: { visible: false }, children: [{ type: 'text', text: 'mock-nested-note' }] }),
    node(signup.id, { type: 'rectangle', name: 'swatch', x: 300, y: 200, width: 40, height: 40 }),
    command('image.place', { parent: signup.id, path: red, x: 380, y: 200, width: 80, height: 80 }),
    command('image.place', { parent: signup.id, path: green, x: 480, y: 200, width: 80, height: 80 }),
    text(linked.id, 'link', 40, 40, 'Read more'),
    node(signup.id, { type: 'rectangle', name: 'card', x: 300, y: 300, width: 200, height: 60, props: { fills: [{ type: 'linearGradient', stops: ['#EEEEEE', '#8899AA'] }], cornerRadius: 12, effects: [{ type: 'dropShadow', color: '#00000040', offset: [0, 4], radius: 10 }] } }),
    node(targeted.id, { type: 'rectangle', name: 'target', x: 40, y: 40, width: 40, height: 40 }),
    text(written.id, 'address', 40, 40, 'Open https://claude.ai/mock-page today'),
    text(error.id, 'message', 40, 40, 'That address is taken', { fontSize: 20, fill: '#AA0000' }),
    text(odd.id, 'odd', 40, 40, 'Odd letters', { fontFamily: 'Mock Missing Sans' }),
    node(starred.id, { type: 'star', name: 'star', x: 100, y: 100, width: 16, height: 16, props: { fill: '#0088FF' } }),
  ]);
  await run([
    command('instance.setProperties', { ids: [instance.id], properties: { Label: 'Sign up', Hint: 'mock-hidden-value', ShowHint: false } }),
    command('variable.bind', { ids: [swatch.id], field: 'fill', variable: colour.id }),
    command('text.link', { ids: [link.id], url: 'https://claude.ai/mock-link' }),
    command('proto.interaction.add', { id: target.id, trigger: { type: 'onClick' }, action: { type: 'openUrl', url: 'https://claude.ai/mock-target' } }),
    command('comment.add', { page: page.id, x: 20, y: 20, anchor: signup.id, text: 'mock-comment-words', author: 'alice' }),
  ]);

  // Variants are combined in a run of their own, and so is the name of their set.
  const [drawn, plain, hover] = await run([
    frame('mock-variants', { parent: page.id, x: 2800 }),
    ...['State=Default', 'State=Hover'].map((name, i) => node(page.id, { type: 'component', name, x: 1700, y: i * 100, width: 100, height: 30, children: [{ type: 'text', name: 'l', x: 4, y: 4, text: 'Go' }] })),
  ]);
  const [set] = await run([command('component.combineVariants', { ids: [plain.id, hover.id] })]);
  await run([
    command('node.set', { ids: [set.id], name: 'Chip' }),
    command('instance.create', { component: hover.id, parent: drawn.id, x: 10, y: 10 }),
    node(drawn.id, { type: 'vector', name: 'icon', x: 10, y: 120, path: 'M0 12 L12 0 L24 12 L24 24 L0 24 Z', props: { fill: '#112233' } }),
  ]);
  return file;
}
