// What a use of a component looks like, and whether an instance of a main component would show it: the key that groups uses into
// variants, and the check of where an instance's layers would lie. Nothing here runs FigCraft.

import crypto from 'node:crypto';

const TOLERANCE = 2;
const round = Math.round;
const hash = (text) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);

// A main component is a box; a use that is a drawing or a text gets one of its own size around it.
export const rootOf = (node) => (node.kind === 'box' ? node : { kind: 'box', name: node.name, x: node.x, y: node.y, w: node.w, h: node.h, paint: null, kids: [{ ...node, use: undefined, mount: undefined }] });

function paintKey({ paint, bind = {} }) {
  if (!paint) return null;
  const border = paint.border && [paint.border.widths, bind.stroke ?? bind.sides ?? paint.border.colors, paint.border.styles, paint.border.collapsed, paint.border.notch];
  return [
    bind.fill ?? paint.fill, border, paint.outline && [paint.outline.width, bind.outline ?? paint.outline.color, paint.outline.style, paint.outline.offset], paint.radius?.map(round),
    bind.effect ?? paint.shadows, paint.gradient?.stops, paint.image?.data && hash(paint.image.data),
  ];
}

function drawingKey({ markup, drawingColors = {}, bind = {} }) {
  let text = markup;
  for (const hex of Object.keys(bind.drawing ?? {})) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    text = text.replaceAll(`rgb(${r}, ${g}, ${b})`, drawingColors[hex]);
  }
  return hash(text);
}

// Moves a tree so that what was at x, y is at 0, 0. A main component has its own places, wherever its tree was read.
export function move(node, x, y) {
  node.x -= x;
  node.y -= y;
  if (node.kind === 'text') {
    node.limit -= x;
    for (const line of node.lines) line.x -= x;
  }
  for (const kid of node.kids ?? []) move(kid, x, y);
}

// A use inside a component that the component itself holds as plain layers, because its instance would have missed the bar there, is
// plain in every instance of that component: `main` is the tree of the component, `node` that of the use.
export function follow(main, node) {
  (main.kids ?? []).forEach((mine, i) => {
    const there = node.kids[i];
    if (there.use && !mine.use) {
      there.use = undefined;
      there.mount.reason = 'the component holds it as plain layers';
    }
    if (!there.use) follow(mine, there);
  });
}

// The look of a tree, without its texts and places. A use inside it counts only as its component, whose variant an instance can set.
export function lookKey(node) {
  if (node.kind === 'text') {
    const { family, size, weight, italic, decoration, lineHeight, letterSpacing, color } = node.style;
    return ['t', family, size, weight, italic, decoration, round(lineHeight), letterSpacing, node.bind?.fill ?? color, node.bind?.textStyle ?? null, node.align];
  }
  if (node.kind === 'svg') return ['s', round(node.w), round(node.h), drawingKey(node)];
  if (node.kind === 'image') return ['i', round(node.w), round(node.h), hash(node.data), node.fit, node.radius];
  return ['b', paintKey(node), node.opacity ?? 1, node.flow?.dir ?? null, node.pad?.map(round) ?? null, Boolean(node.clip),
    node.kids.map((kid) => [Boolean(kid.absolute), kid.use ? ['m', kid.use.component, round(kid.w), round(kid.h)] : lookKey(kid)])];
}

export const keyOf = (node) => JSON.stringify(lookKey(node));

// -> the texts and the uses of an instance of this tree, each in their order: what differs between uses of one variant.
export function slotsOf(node, found = { texts: [], uses: [] }) {
  for (const kid of node.kids ?? []) {
    if (kid.use) found.uses.push(kid);
    else if (kid.kind === 'text') found.texts.push(kid);
    else slotsOf(kid, found);
  }
  return found;
}

export const textOf = (node) => node.lines.map((line) => line.text).join('\n');

const hasText = (node) => node.kind === 'text' || Boolean(node.use) || (node.kids ?? []).some(hasText);
const off = (a, b) => Math.abs(a - b) > TOLERANCE;

// Whether an instance of the main tree `main`, resized to the use's size, would put the layers where the use `node` shows them. With
// `anyText`, what only a text decides is not looked at, which tells whether it is the text alone that is in the way.
export function fits(main, node, anyText = false) {
  if (main.kind !== 'box') return true;
  return main.kids.every((mine, i) => {
    const there = node.kids[i];
    const textual = hasText(mine);
    // In an automatic layout the places follow the sizes.
    if (!main.laid && !(anyText && mine.kind === 'text') && (off(mine.x - main.x, there.x - node.x) || off(mine.y - main.y, there.y - node.y))) return false;
    if (mine.kind === 'text') return true;
    if (!(textual && (anyText || mine.hugW)) && off(mine.w, there.w)) return false;
    if (!(textual && (anyText || mine.hugH)) && off(mine.h, there.h)) return false;
    return Boolean(mine.use) || fits(mine, there, anyText);
  });
}
