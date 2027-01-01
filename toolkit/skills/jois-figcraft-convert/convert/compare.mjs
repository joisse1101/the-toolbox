// Compares a frame with its original (design D5). The texts are compared as lists of words and each layer's place with the place of
// what it was made from; FigCraft's own comparison with the picture adds what looks moved. A screen is poor when a text is missing or
// changed or wraps into another number of lines, when something is more than 2 px out of place, or when a small drawn detail (see
// check-details.mjs) is missing. Nothing else makes it poor. A layer measured here is not judged by FigCraft's picture comparison: on
// real screens it reported moves of up to 16 px for layers that stood within 2 px, because it matches repeated text and empty boxes to
// other places of the picture.

import { extraBoxes } from './borders.mjs';
import { detailProblems } from './check-details.mjs';
import { compareKeys, cut, inkOf, overlaps } from './paint-order.mjs';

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

// The layers that draw a box's border and outline, each held against where the box puts it. -> { placed: their ids, reasons }
function sidesOfRecords(records, doc, frameId) {
  const placed = [];
  const reasons = [];
  for (const { node, sideIds = [] } of records) {
    if (!sideIds.length) continue;
    extraBoxes(node.paint, node.w, node.h).forEach((side, i) => {
      const id = sideIds[i];
      if (!doc.nodes[id]) return reasons.push(`missing border of ${named(node)}`);
      const off = offBy({ x: node.x + side.x, y: node.y + side.y, w: side.width, h: side.height }, boxIn(doc, id, frameId));
      if (off > LIMIT_PX) reasons.push(`border of ${named(node)} is ${Math.round(off * 10) / 10} px out of place`);
      else placed.push(id);
    });
  }
  return { placed, reasons };
}

// The layers inside a drawing that stand, within the limit, where the browser drew one of its shapes. -> their ids
function shapesOfRecords(records, doc) {
  return records.flatMap(({ node, id }) => {
    if (!node.parts || !doc.nodes[id]) return [];
    const placed = [];
    // A layer's place is that of its frame: a group has no places of its own.
    const visit = (at, x, y) => (doc.nodes[at].children ?? []).forEach((child) => {
      const layer = doc.nodes[child];
      if (!layer) return;
      const box = { x: x + (layer.transform?.[4] ?? 0), y: y + (layer.transform?.[5] ?? 0), w: layer.width, h: layer.height };
      // A turned layer, such as the handle of a magnifier, covers another box than its place and size give, so the one FigCraft
      // says it covers is measured.
      const covered = layer.rotation && layer.bounds ? { x: layer.bounds.x - doc.nodes[id].bounds.x, y: layer.bounds.y - doc.nodes[id].bounds.y, w: layer.bounds.width, h: layer.bounds.height } : box;
      if (node.parts.some((part) => offBy(part, covered) <= LIMIT_PX)) placed.push(child);
      if (layer.type === 'group') visit(child, x, y);
      else visit(child, box.x, box.y);
    });
    visit(id, 0, 0);
    return placed;
  });
}

// What overlaps in the original and has its layers the other way round in the file.
export function orderProblems(records, doc, frameId) {
  const places = new Map();
  const visit = (id) => {
    places.set(id, places.size);
    (doc.nodes[id]?.children ?? []).forEach(visit);
  };
  visit(frameId);
  const clips = new Map();
  for (const { node } of records) {
    if (!node.clip) continue;
    const inside = (kid) => {
      clips.set(kid, cut(node, clips.get(kid)));
      (kid.kids ?? []).forEach(inside);
    };
    (node.kids ?? []).forEach(inside);
  }
  // The layers of an instance are matched to copies of the nodes it stands for, which are cut by the same boxes.
  for (const record of records) {
    const clip = clips.get(record.source);
    const within = (at) => {
      clips.set(at.node, cut(clip, clips.get(at.node)));
      (at.children ?? []).forEach(within);
    };
    if (clip) within(record);
  }
  // Each layer inside an instance has a record of its own, so every record stands for what its node itself paints.
  const painted = records.filter(({ node, id }) => node.key && places.has(id)).sort((a, b) => places.get(a.id) - places.get(b.id))
    .flatMap(({ node, id }) => inkOf(node).map((rect) => ({ id, of: node, rect: cut(rect, clips.get(node)) }))).filter(({ rect }) => rect.w > 0 && rect.h > 0);
  const reasons = [];
  painted.forEach((a, i) => {
    const b = painted.slice(i + 1).find((other) => other.id !== a.id && overlaps(a.rect, other.rect) && compareKeys(a.of.key, other.of.key) > 0);
    if (b) reasons.push(`${named(a.of)} is drawn under ${named(b.of)}, which the original draws beneath it`);
  });
  return reasons.slice(0, 5);
}

// A turned or flipped drawing must have the ends of its shapes where the browser has them, which an upright one has not.
export function turnProblems(records, doc) {
  return records.flatMap(({ node, id }) => {
    if (!node.marks?.length || !doc.nodes[id]) return [];
    const points = [];
    // The places of the layers inside a group are those of the frame around it.
    const visit = (at, x, y) => (doc.nodes[at].children ?? []).forEach((child) => {
      const layer = doc.nodes[child];
      if (!layer) return;
      const [a, b, c, d, e, f] = layer.transform ?? [1, 0, 0, 1, 0, 0];
      const own = layer.network?.vertices ?? [{ x: 0, y: 0 }, { x: layer.width, y: 0 }, { x: 0, y: layer.height }, { x: layer.width, y: layer.height }];
      if (layer.type !== 'group') points.push(...own.map((p) => ({ x: x + e + a * p.x + c * p.y, y: y + f + b * p.x + d * p.y })));
      if (layer.type === 'group') visit(child, x, y);
      else visit(child, x + e, y + f);
    });
    visit(id, 0, 0);
    const lost = node.marks.some((mark) => !points.some((p) => Math.hypot(p.x - mark.x, p.y - mark.y) <= LIMIT_PX));
    return lost ? [`${named(node)} is turned in the original and not in the file`] : [];
  });
}

// A word that an edge cuts through and that no text layer holds.
export function cutProblems(records, doc, frameId) {
  const there = textLayers(doc, frameId).map((layer) => layer.characters).join('\n');
  const absent = [...new Set(records.flatMap(({ node }) => node.cutTexts ?? []))].filter((word) => !there.includes(word));
  return absent.length ? [`text that an edge cuts is missing: ${absent.join(', ')}`] : [];
}

// `picture` is { differences } from inspect.compare, or { reason } when there was no comparison with a picture.
// `records` are those of the layers of the frame. -> { result: 'good' | 'poor' | 'not checked', reasons, notes }
// `frame` is the node of the frame itself when it draws something of its own, as a component's does.
export function judge({ records, doc, frameId, picture, frame }) {
  const sides = sidesOfRecords(records, doc, frameId);
  const reasons = [...sides.reasons, ...textProblems(records, doc, frameId), ...placeProblems(records, doc, frameId), ...orderProblems(records, doc, frameId), ...turnProblems(records, doc), ...cutProblems(records, doc, frameId), ...(doc.drawn ? detailProblems(frame ? [{ node: { ...frame, x: 0, y: 0 } }, ...records] : records, doc, frameId) : [])];
  // A layer whose place was measured here and is right stays where it is, whatever FigCraft finds in the picture.
  const measured = new Set([...records.map((record) => record.id), ...sides.placed, ...shapesOfRecords(records, doc)]);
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
