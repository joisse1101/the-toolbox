// Compares a frame with its original (design D5). The texts are compared as lists of words and each layer's place with the place of
// what it was made from; FigCraft's own comparison with the picture adds what looks moved. A screen is poor when a text is missing or
// changed or wraps into another number of lines, when something is more than 2 px out of place, or when a small drawn detail (see
// check-details.mjs) is missing. Nothing else makes it poor. A layer measured here is not judged by FigCraft's picture comparison: on
// real screens it reported moves of up to 16 px for layers that stood within 2 px, because it matches repeated text and empty boxes to
// other places of the picture.

import { detailProblems } from './check-details.mjs';

export const LIMIT_PX = 2;

const wordsOf = (text) => text.split(/\s+/).filter(Boolean);

// The box of a layer in the pixels of its frame.
export function boxIn(doc, id, frameId) {
  const layer = doc.nodes[id];
  const box = { x: 0, y: 0, w: layer.width, h: layer.height };
  for (let at = layer; at && at.id !== frameId; at = doc.nodes[at.parent]) {
    box.x += at.transform?.[4] ?? 0;
    box.y += at.transform?.[5] ?? 0;
  }
  return box;
}

// -> how far, in pixels, a layer's box is from the node of the drawn tree it was made from.
export function offBy(node, box) {
  const sides = [box.x - node.x, box.y - node.y, box.x + box.w - node.x - node.w, box.y + box.h - node.y - node.h];
  if (node.kind !== 'text' || node.lines.length === 1) return Math.max(...sides.map(Math.abs));
  // A text of several lines has a box with room to wrap in, so only the edge or middle it is aligned to counts, and its top.
  const anchor = node.align === 'left' ? sides[0] : node.align === 'right' ? sides[2] : (sides[0] + sides[2]) / 2;
  return Math.max(Math.abs(anchor), Math.abs(sides[1]));
}

const textLayers = (doc, id) => {
  const layer = doc.nodes[id];
  return [...(layer.type === 'text' ? [layer] : []), ...(layer.children ?? []).flatMap((child) => textLayers(doc, child))];
};

// The words of the one list that the other lacks, counted.
function lacking(wanted, there) {
  const left = new Map();
  for (const word of there) left.set(word, (left.get(word) ?? 0) + 1);
  return wanted.filter((word) => {
    const count = left.get(word) ?? 0;
    left.set(word, count - 1);
    return count < 1;
  });
}

function textProblems(records, doc, frameId) {
  const expected = records.flatMap(({ node }) => (node.kind === 'text' ? node.lines.flatMap((l) => wordsOf(l.text)) : node.kind === 'svg' ? node.texts.flatMap(wordsOf) : []));
  const actual = textLayers(doc, frameId).flatMap((layer) => wordsOf(layer.characters));
  const reasons = [];
  const missing = lacking(expected, actual);
  const added = lacking(actual, expected);
  if (missing.length) reasons.push(`missing text: ${[...new Set(missing)].join(', ')}`);
  if (added.length) reasons.push(`text that the original does not show: ${[...new Set(added)].join(', ')}`);
  return reasons;
}

const named = (node) => (node.kind === 'text' ? `"${node.lines[0].text.slice(0, 40)}"` : `${node.kind} "${node.name}"`);

function placeProblems(records, doc, frameId) {
  return records.flatMap(({ node, id }) => {
    if (!doc.nodes[id]) return node.kind === 'text' ? [`missing text: ${node.lines[0].text}`] : [`missing ${named(node)}`];
    const reasons = [];
    const box = boxIn(doc, id, frameId);
    if (node.kind === 'text') {
      const lines = Math.round(box.h / node.style.lineHeight);
      if (lines !== node.lines.length) reasons.push(`${named(node)} has ${lines} lines and the original ${node.lines.length}`);
    }
    const off = offBy(node, box);
    if (off > LIMIT_PX) reasons.push(`${named(node)} is ${Math.round(off * 10) / 10} px out of place`);
    return reasons;
  });
}

// Whether content found at the layer's place plus the offset would still be in the picture, which is as large as the frame. Outside it
// nothing was found, which FigCraft's comparison reports as a move, mostly on frames as low as a component's.
function inPicture(doc, id, frameId, offset) {
  if (!doc.nodes[id]) return true;
  const box = boxIn(doc, id, frameId);
  const { width, height } = doc.nodes[frameId];
  const [x, y] = [box.x + (offset?.x ?? 0), box.y + (offset?.y ?? 0)];
  return x >= -LIMIT_PX && y >= -LIMIT_PX && x + box.w <= width + LIMIT_PX && y + box.h <= height + LIMIT_PX;
}

// `picture` is { differences } from inspect.compare, or { reason } when there was no comparison with a picture.
// `records` are those of the layers of the frame. -> { result: 'good' | 'poor' | 'not checked', reasons, notes }
export function judge({ records, doc, frameId, picture }) {
  const reasons = [...textProblems(records, doc, frameId), ...placeProblems(records, doc, frameId), ...(doc.drawn ? detailProblems(records, doc, frameId) : [])];
  // A layer whose place was measured here and is right stays where it is, whatever FigCraft finds in the picture.
  const measured = new Set(records.flatMap((record) => [record.id, ...(record.sideIds ?? [])]));
  const notes = [];
  for (const { kind, offset, name, id } of picture.differences ?? []) {
    const moved = kind === 'position' && !measured.has(id) && Math.max(Math.abs(offset?.x ?? 0), Math.abs(offset?.y ?? 0)) > LIMIT_PX && inPicture(doc, id, frameId, offset);
    if (moved) reasons.push(`"${name}" looks moved by ${offset.x}, ${offset.y} px`);
    // Text edges are drawn differently by the two, so a difference that is not a move is only reported.
    else if (kind !== 'position') notes.push(`${kind} differs: ${name}`);
  }
  const unique = [...new Set(reasons)];
  if (unique.length) return { result: 'poor', reasons: unique, notes };
  if (!picture.differences) return { result: 'not checked', reasons: [picture.reason], notes };
  return { result: 'good', reasons: [], notes };
}
