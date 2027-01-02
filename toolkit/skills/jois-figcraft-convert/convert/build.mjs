// Turns the drawn tree of one screen into the parameters of one node.create. A record beside them keeps, for each layer, the node of the
// tree it was made from, so that the ids FigCraft gives back can be matched to it. Nothing here runs FigCraft.

import crypto from 'node:crypto';
import { extraBoxes, isStroke, strokeProps } from './borders.mjs';
import { fitText, textProps } from './fit.mjs';
import { autoLayout, componentLayout } from './layout.mjs';

export const imageHash = (data) => crypto.createHash('sha256').update(Buffer.from(data, 'base64')).digest('hex');

const effectsOf = (shadows) => shadows.map((s) => ({ type: s.inset ? 'innerShadow' : 'dropShadow', offset: [s.x, s.y], radius: s.blur, spread: s.spread, color: s.color }));

function fillsOf(paint) {
  const fills = paint.fill ? [paint.fill] : [];
  if (paint.gradient) {
    const { from, to, stops } = paint.gradient;
    fills.push({ type: 'linearGradient', from, to, stops: stops.map(([color, position]) => ({ color, position })) });
  }
  if (paint.image?.data) fills.push({ type: 'image', image: imageHash(paint.image.data), scaleMode: paint.image.fit });
  return fills;
}

// The number of layers that a box holds before its content, for its border and outline.
export const sidesOf = (paint) => extraBoxes(paint, 1e4, 1e4).length;

// -> { props, sides } for what a box paints.
function paintProps(paint, node) {
  const props = { fills: [] };
  if (!paint) return { props, sides: [] };
  props.fills = fillsOf(paint);
  if (paint.radius) props.cornerRadius = paint.radius;
  if (paint.shadows) props.effects = effectsOf(paint.shadows);
  if (paint.border && isStroke(paint.border)) Object.assign(props, strokeProps(paint.border));
  return { props, sides: extraBoxes(paint, node.w, node.h) };
}

// The layer of one node of the tree, placed inside a parent at `origin`. -> { params, record }
function layerOf(node, origin, state) {
  const place = { name: node.name, x: node.x - origin.x, y: node.y - origin.y, width: node.w, height: node.h };
  const record = { node, children: [] };
  const extra = {};
  if (node.opacity !== undefined) extra.opacity = node.opacity;
  if (node.absolute) extra.absolute = true;

  if (node.kind === 'text') {
    const fit = fitText(node, (text) => state.widthOf(node, text));
    const props = { ...textProps(node.style, node.align), ...extra, textAutoResize: fit.autoResize };
    const params = { type: 'text', x: fit.x - origin.x, y: place.y, text: fit.text, props };
    if (fit.autoResize === 'height') params.width = fit.width;
    if (fit.autoResize === 'none') Object.assign(params, { width: fit.width, height: node.h });
    if (fit.letterSpacing !== undefined) props.letterSpacing = fit.letterSpacing;
    record.box = { x: fit.x, y: node.y, w: fit.width, h: node.h };
    return { params, record };
  }
  if (node.kind === 'image') {
    const props = { fills: [{ type: 'image', image: imageHash(node.data), scaleMode: node.fit }], ...extra };
    if (node.radius) props.cornerRadius = node.radius;
    return { params: { type: 'rectangle', ...place, props }, record };
  }

  const { props, sides } = paintProps(node.paint, node);
  Object.assign(props, extra);
  if (!node.kids.length && !sides.length) return { params: { type: 'rectangle', ...place, props }, record };

  // A path gives its own size: a width and height beside it would scale it.
  const children = sides.map((box) => ({ ...box, side: undefined, ...(box.path ? { width: undefined, height: undefined } : {}) }));
  record.sides = sides.length;
  // Which of the used sides each of those layers draws, for the tokens that are bound to them.
  const used = (node.paint?.border?.widths ?? []).flatMap((width, i) => (width ? [i] : []));
  record.sideOf = sides.map((box) => ({ of: box.side === undefined ? 'outline' : used.indexOf(box.side), field: box.props.strokes?.length ? 'stroke' : 'fill' }));
  props.clip = Boolean(node.clip);
  const flowing = [];
  for (const kid of node.kids) {
    // FigCraft builds a drawing only at the top of a page, and an instance only from a command of its own; both are moved into
    // their place afterwards.
    if (kid.use || kid.kind === 'svg') {
      const later = { node: kid, [kid.use ? 'instance' : 'drawing']: true, children: [] };
      state.inserts.push({ record: later, parent: record, index: sides.length + record.children.length, x: kid.x - node.x, y: kid.y - node.y });
      record.children.push(later);
      if (kid.use && !kid.absolute) flowing.push(later);
      continue;
    }
    const made = layerOf(kid, node, state);
    children.push(made.params);
    record.children.push(made.record);
    if (!kid.absolute) flowing.push(made.record);
  }
  const later = node.kids.some((kid) => (kid.use || kid.kind === 'svg') && !kid.absolute);
  // A drawing or an instance is in place only after the second run, so its box is counted as it is in the browser.
  const items = () => node.kids.filter((kid) => !kid.absolute).map((kid) => (later && (kid.use || kid.kind === 'svg') ? kid : flowing.find((r) => r.node === kid)?.box ?? kid));
  let layout = null;
  if (node.flow) {
    layout = state.fixed.has(node) ? null : autoLayout(node, node.flow, items());
    if (!layout) state.fixedCount += 1;
  }
  if (state.component) {
    // A main component reflows when an instance changes its text, so it is laid out wherever that keeps everything in place.
    layout = state.fixed.has(node) ? null : componentLayout(node, items(), layout);
    node.laid = Boolean(layout);
    // Without a layout the box does not follow its content, so an instance has to be given its size.
    if (!layout) node.hugW = node.hugH = false;
  }
  if (layout) {
    // FigCraft counts an inside stroke as part of the layout, so the padding of a main component leaves the border out.
    const border = state.component && node.paint?.border;
    if (border) layout = { ...layout, padding: layout.padding.map((v, i) => Math.max(0, v - border.widths[i])) };
    Object.assign(props, layout);
    record.layout = layout;
    state.auto.push(record);
  }
  return { params: { type: 'frame', ...place, props, children }, record };
}

// `placed` is { name, x, y, width, height } on the page. `widthOf(node, text)` is the FigCraft width of a line in the node's style.
// `fixed` holds the nodes whose automatic layout moved their items.
export function buildScreen(placed, tree, widthOf, fixed = new Set()) {
  const root = { kind: 'box', name: placed.name, x: 0, y: 0, w: placed.width, h: placed.height, paint: { fill: tree.fill }, clip: true, kids: tree.nodes, cutTexts: tree.cutTexts };
  return buildTree(placed, root, widthOf, fixed);
}

// The same for a tree that has its own outer box, such as a component: `root` is a box node at 0, 0.
export function buildTree(placed, root, widthOf, fixed = new Set(), component = false) {
  const state = { widthOf, fixed, component, auto: [], fixedCount: 0, inserts: [] };
  const { params, record } = layerOf(root, root, state);
  Object.assign(params, { type: 'frame', name: placed.name, x: placed.x, y: placed.y, children: params.children ?? [] });
  return { params, record, auto: state.auto, fixedCount: state.fixedCount, inserts: state.inserts };
}

// Matches the ids of a node.create result, which mirrors the parameters, to the record.
export function assignIds(record, result) {
  record.id = result.id;
  if (record.sides) record.sideIds = result.children.slice(0, record.sides).map((child) => child.id);
  let at = record.sides ?? 0;
  for (const child of record.children) if (!child.drawing && !child.instance) assignIds(child, result.children[at++]);
}

export const allRecords = (record) => [record, ...record.children.flatMap(allRecords)];
