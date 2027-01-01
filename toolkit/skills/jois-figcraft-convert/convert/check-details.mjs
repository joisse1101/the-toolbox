// Whether a frame shows the small drawn details of its original: borders with their style and place, outlines, underlines,
// strike-throughs and the "…" of a shortened text. It reads them from the layers FigCraft gives back, not from the records the frame
// was built with, so a detail that was built wrong is found.

import { extraBoxes, roundedSides } from './borders.mjs';
import { LIMIT_PX } from './compare.mjs';

const SPARE = 3;
const THIN = 4;
// The most of a line's length, in pixels, that may go missing, however long the line is.
const MOST_GAP = 8;
// A line may be this much thicker than the original's before it counts as a second line beside it.
const THICKER = 0.75;

const shown = (paint) => (paint ?? []).some((p) => p.visible !== false && p.opacity !== 0);

// -> 'solid', 'dashed' or 'dotted' for the dash list of a stroke of the given weight.
const styleOf = (dashes, weight) => (!dashes?.length ? 'solid' : dashes[0] <= weight * 1.5 ? 'dotted' : 'dashed');

// The lines that a layer draws, in the pixels of its frame: its stroke, or itself when it is a thin filled box.
function linesOfLayer(layer, box) {
  const { x, y, w, h } = box;
  if (layer.type === 'rectangle' && shown(layer.fills) && (w <= THIN || h <= THIN)) {
    const level = h <= w;
    return [{ h: level, at: level ? y + h / 2 : x + w / 2, from: level ? x : y, to: level ? x + w : y + h, w: level ? h : w, style: 'solid' }];
  }
  if (!shown(layer.strokes)) return [];
  const align = layer.strokeAlign;
  const inward = { inside: 0.5, center: 0, outside: -0.5 }[align] ?? 0.5;
  const weights = layer.strokeSides ?? Array(4).fill(layer.strokeWeight);
  return weights.flatMap((width, i) => {
    if (!width) return [];
    const level = i % 2 === 0;
    const edge = [y, x + w, y + h, x][i];
    const at = edge + (i === 1 || i === 2 ? -1 : 1) * inward * width;
    const grow = align === 'outside' ? width : 0;
    return [{ h: level, at, from: (level ? x : y) - grow, to: (level ? x + w : y + h) + grow, w: width, style: styleOf(layer.dashes, width) }];
  });
}

// -> { lines, texts } of everything inside a frame that can be seen, texts as { characters, decoration, box }.
export function drawnIn(doc, frameId) {
  const lines = [];
  const texts = [];
  const shapes = [];
  const visit = (id, x, y) => {
    const layer = doc.nodes[id];
    if (!layer || layer.visible === false) return;
    const box = id === frameId ? { x: 0, y: 0, w: layer.width, h: layer.height } : { x: x + (layer.transform?.[4] ?? 0), y: y + (layer.transform?.[5] ?? 0), w: layer.width, h: layer.height };
    if (layer.type === 'text') texts.push({ characters: layer.characters ?? '', decoration: layer.textDecoration, box });
    else {
      lines.push(...linesOfLayer(layer, box));
      if (id !== frameId && (layer.type === 'vector' || shown(layer.fills) || shown(layer.strokes))) shapes.push(box);
    }
    (layer.children ?? []).forEach((child) => visit(child, box.x, box.y));
  };
  visit(frameId, 0, 0);
  return { lines, texts, shapes };
}

const overlap = (a, b) => Math.min(a.to, b.to) - Math.max(a.from, b.from);
const near = (a, b) => a.h === b.h && Math.abs(a.at - b.at) <= LIMIT_PX;

// The thickness that the lines of one place cover together.
function thickness(lines) {
  const bands = lines.map((l) => [l.at - l.w / 2, l.at + l.w / 2]).sort((a, b) => a[0] - b[0]);
  let end = -Infinity;
  return bands.reduce((sum, [from, to]) => {
    const added = Math.max(0, to - Math.max(from, end));
    end = Math.max(end, to);
    return sum + added;
  }, 0);
}

// The part of a line's length that no line of the file covers.
function uncovered(line, there) {
  let at = line.from;
  let gap = 0;
  for (const other of [...there].sort((a, b) => a.from - b.from)) {
    if (other.from > at) gap += Math.max(0, Math.min(other.from, line.to) - at);
    at = Math.max(at, other.to);
  }
  return gap + Math.max(0, line.to - at);
}

const round = (value) => Math.round(value * 10) / 10;

// The lines that the border of a node's box is, whether or not the check expects them: the mark of a check box or radio button, which the
// browser draws itself, and a border hidden under another box are in the file too.
function paintedLines({ x, y, w, h, paint }) {
  const border = paint?.border;
  if (!border) return [];
  return border.widths.flatMap((width, i) => {
    if (!width) return [];
    const level = i % 2 === 0;
    const inward = border.collapsed ? 0 : width / 2;
    const at = [y + inward, x + w - inward, y + h - inward, x + inward][i];
    return [{ h: level, at, from: level ? x : y, to: level ? x + w : y + h, w: width }];
  });
}

// The thickness that the original may have at a line: each of its boxes counts by itself, because two lines that lie on one another
// there may lie side by side in the file, each within its limit.
function thicknessOf(lines) {
  const boxes = new Map();
  for (const line of lines) boxes.set(line.node, [...(boxes.get(line.node) ?? []), line]);
  return [...boxes.values()].reduce((sum, own) => sum + thickness(own), 0);
}

// `wanted` are the lines that have to be there and `painted` those that the original draws besides, which are no second line.
function lineProblem(line, name, wanted, painted, drawn) {
  const what = `${line.style} ${line.h ? 'level' : 'upright'} edge of ${name} at ${round(line.at)} px`;
  const there = drawn.filter((other) => near(line, other) && overlap(line, other) > 0);
  if (uncovered(line, there) > Math.max(SPARE, Math.min(MOST_GAP, (line.to - line.from) * 0.1))) return `the ${what} is missing`;
  const main = there.filter((other) => overlap(line, other) > (line.to - line.from) / 2);
  const other = main.find((o) => o.style !== line.style);
  if (other && !main.some((o) => o.style === line.style)) return `the ${what} is ${other.style} in the file`;
  if (thickness(main) > thicknessOf([...wanted, ...painted].filter((o) => near(line, o) && overlap(line, o) > (line.to - line.from) / 2)) + THICKER) return `the ${what} is drawn double`;
  return null;
}

const nameOf = (node) => (node.kind === 'text' ? `"${node.lines[0].text.slice(0, 40)}"` : `${node.kind} "${node.name}"`);

const boxOf = (layer) => ({ x: layer.transform?.[4] ?? 0, y: layer.transform?.[5] ?? 0, w: layer.width, h: layer.height });

// The sides of a rounded border are layers of their own, in the box. -> { lines, reasons }: the line that each filled path draws along
// its side, and a reason for each box whose side is a straight bar that reaches into a corner, which the original rounds off.
function roundedBorders(records, doc) {
  const lines = [];
  const reasons = [];
  for (const { node, sideIds = [] } of records) {
    if (!sideIds.length || !node.paint || !roundedSides(node.paint)) continue;
    extraBoxes(node.paint, node.w, node.h).forEach((side, i) => {
      const layer = doc.nodes[sideIds[i]];
      if (!layer || side.side === undefined) return;
      const { x, y, w, h } = boxOf(layer);
      if (layer.type === 'vector') {
        if (!shown(layer.fills)) return;
        const level = side.side % 2 === 0;
        const width = node.paint.border.widths[side.side];
        const at = [y + width / 2, x + w - width / 2, y + h - width / 2, x + width / 2][side.side] + (level ? node.y : node.x);
        const from = level ? node.x + x : node.y + y;
        lines.push({ h: level, at, from, to: from + (level ? w : h), w: width, style: 'solid' });
        return;
      }
      const square = layer.type === 'rectangle' && ![layer.cornerRadius].flat().some(Boolean);
      const cornered = (x <= LIMIT_PX / 2 || x + w >= node.w - LIMIT_PX / 2) && (y <= LIMIT_PX / 2 || y + h >= node.h - LIMIT_PX / 2);
      if (square && cornered) reasons.push(`the border of ${nameOf(node)} is rounded in the original and has square corners in the file`);
    });
  }
  return { lines, reasons };
}

// An outline lies around its box, so a layer that cuts off what reaches out of it does not show its own.
function cutOutlines(records, doc) {
  return records.flatMap(({ node, id, sideIds = [] }) => {
    const layer = doc.nodes[id];
    if (!layer?.clip || !node.paint?.outline) return [];
    const cut = sideIds.some((side) => {
      if (!doc.nodes[side]) return false;
      const { x, y, w, h } = boxOf(doc.nodes[side]);
      return x < -0.5 || y < -0.5 || x + w > layer.width + 0.5 || y + h > layer.height + 0.5;
    });
    return cut ? [`the outline of ${nameOf(node)} is cut off`] : [];
  });
}

// What a control of the browser's own must show: its text, and for each mark a layer that stands within the mark's place and is at
// least half as wide or as high.
function controlProblems(node, texts, shapes) {
  const { text, marks } = node.drawn?.control ?? {};
  const reasons = [];
  if (text && !texts.some((t) => t.characters === text)) reasons.push(`the field ${nameOf(node)} does not show "${text}"`);
  for (const mark of marks ?? []) {
    const [x, y] = [node.x + mark.x, node.y + mark.y];
    const within = (box) => box.x >= x - LIMIT_PX && box.y >= y - LIMIT_PX && box.x + box.w <= x + mark.w + LIMIT_PX && box.y + box.h <= y + mark.h + LIMIT_PX;
    if (!shapes.some((box) => within(box) && (box.w >= mark.w / 2 || box.h >= mark.h / 2))) reasons.push(`the ${mark.what} of ${nameOf(node)} is missing`);
  }
  return reasons;
}

// -> the reasons why the frame lacks a detail of the original. `records` are those of the layers of the frame.
export function detailProblems(records, doc, frameId) {
  const wanted = records.flatMap(({ node }) => (node.drawn?.lines ?? []).map((line) => {
    const [across, along] = line.h ? [node.y, node.x] : [node.x, node.y];
    return { ...line, at: line.at + across, from: line.from + along, to: line.to + along, name: nameOf(node), node };
  }));
  const { lines, texts, shapes } = drawnIn(doc, frameId);
  const painted = records.flatMap(({ node }) => paintedLines(node).map((line) => ({ ...line, node })));
  const rounded = roundedBorders(records, doc);
  const reasons = [...rounded.reasons, ...cutOutlines(records, doc), ...wanted.flatMap((line) => lineProblem(line, line.name, wanted, painted, [...lines, ...rounded.lines]) ?? [])];
  reasons.push(...records.flatMap(({ node }) => controlProblems(node, texts, shapes)));
  for (const { node } of records) {
    if (node.kind !== 'text' || !node.drawn) continue;
    const here = texts.filter(({ box }) => box.y < node.y + node.h && box.y + box.h > node.y && box.x < node.x + node.w && box.x + box.w > node.x);
    for (const decoration of node.drawn.decoration ?? []) {
      if (!here.some((t) => t.decoration === decoration && Math.min(t.box.x + t.box.w, node.x + node.w) - Math.max(t.box.x, node.x) >= node.w - SPARE)) reasons.push(`${nameOf(node)} has no ${decoration}`);
    }
    if (node.drawn.shortened && !here.some((t) => t.characters.includes('…'))) reasons.push(`${nameOf(node)} is shortened in the original and shows no "…" (the file shows "${here[0]?.characters ?? ''}")`);
  }
  return reasons;
}
