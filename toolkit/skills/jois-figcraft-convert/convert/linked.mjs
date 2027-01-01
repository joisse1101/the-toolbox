// Places built trees that hold uses of components: the instances go in with the rest, their texts and nested instances are set, and each
// is compared with what the browser shows. A use whose instance would miss the bar is built again as plain layers, and says why.

import { allRecords, sidesOf } from './build.mjs';
import { drifted, DRIFT_PX } from './batch.mjs';
import { judge, offBy, boxIn, LIMIT_PX } from './compare.mjs';
import { runScript } from './figcraft-run.mjs';
import { placeScreens, reorderCommands } from './frames.mjs';
import { givingWay, usesIn } from './give-way.mjs';
import { rootOf, textOf } from './look.mjs';

const ROUNDS = 8;
const SAME_SIZE = 0.25;
// A swapped instance has other layers, so what is inside it is set in a further pass, one for each depth of nesting.
const SYNCS = 4;
const DEPTH = 64;

// -> the layers that node.get gave, as the converter's comparison reads a document.
export function documentOf(trees) {
  const nodes = {};
  const add = (layer, parent) => {
    const { id, type, width, height, x, y, characters, fills, strokes, mainComponent, name, visible, strokeWeight, strokeAlign, strokeSides, dashes, textDecoration, rotation, clip, absoluteBounds: bounds } = layer;
    nodes[id] = { id, parent, type: type.toLowerCase(), name, width, height, transform: [1, 0, 0, 1, x, y], characters, fills, strokes, mainComponent, visible, strokeWeight, strokeAlign, strokeSides, dashes, textDecoration, rotation, clip, bounds, children: (layer.children ?? []).map((child) => child.id) };
    (layer.children ?? []).forEach((child) => add(child, id));
  };
  trees.forEach((tree) => add(tree));
  // `drawn`: these layers hold their strokes and text styles, so the small drawn details can be read from them.
  return { nodes, drawn: true };
}

export async function readLayers({ cli, work, file, ids }) {
  if (!ids.length) return { nodes: {} };
  return documentOf(await runScript({ cli, work, commands: ids.map((id) => ({ command: 'node.get', params: { id, depth: DEPTH } })), input: file }));
}

// Matches the layers of an instance to the tree it shows: -> a record like that of a built tree, with `missing` when they differ.
export function pair(node, id, doc) {
  const layer = doc.nodes[id];
  // A use that is one text or drawing has an instance around it, which stands for a box of that size.
  const root = node.use ? rootOf(node) : node;
  const record = { node: root === node ? node : { ...root, link: node.link }, id, children: [], instance: true };
  // The layers that draw its border, which are compared with the browser's like any other.
  if (node.kind === 'box' && layer) record.sideIds = layer.children?.slice(0, sidesOf(node.paint));
  if (node.use) {
    record.use = node.use;
    record.main = layer?.mainComponent;
    if (root !== node) record.children = [pair({ ...node, use: undefined }, layer?.children[0], doc)];
    else record.children = kidsOf(node, layer, doc);
  } else if (node.kind === 'box') record.children = kidsOf(node, layer, doc);
  return record;
}

const kidsOf = (node, layer, doc) => node.kids.map((kid, i) => pair(kid, layer?.children[sidesOf(node.paint) + i], doc));

const flat = (record) => [record, ...record.children.flatMap(flat)];
const words = (text) => (text ?? '').split(/\s+/).filter(Boolean).join(' ');

// The texts and nested instances that the properties of the outer instance could not reach.
function syncCommands(record, doc) {
  const { node, id, use, main, children } = record;
  const layer = doc.nodes[id];
  if (!layer) return [];
  if (node.kind === 'text') {
    const differs = layer.type === 'text' && words(layer.characters) !== words(textOf(node));
    return differs ? [{ command: 'text.set', params: { id, characters: textOf(node) } }] : [];
  }
  if (use && layer.type === 'instance' && main !== use.id) return [{ command: 'instance.swap', params: { ids: [id], component: use.id } }];
  return children.flatMap((child) => syncCommands(child, doc));
}

// -> why the instance does not show what the browser shows, or null.
export function fault(record, doc, frameId) {
  const layer = doc.nodes[record.id];
  if (layer?.type !== 'instance') return 'no instance was made';
  const all = flat(record);
  if (all.some(({ id }) => !doc.nodes[id])) return 'its layers differ from those of the component';
  const { x, y } = record.node;
  const inside = all.slice(1).map(({ node, id, sideIds }) => ({ id, sideIds, node: { ...node, x: node.x - x, y: node.y - y, lines: node.lines?.map((line) => ({ ...line })) } }));
  // The instance's own border counts among the lines it draws.
  const own = { id: record.id, sideIds: record.sideIds, node: { ...record.node, x: 0, y: 0, lines: record.node.lines?.map((line) => ({ ...line })) } };
  const { reasons } = judge({ records: [own, ...inside], doc, frameId: record.id, picture: { differences: [] } });
  if (offBy(record.node, boxIn(doc, record.id, frameId)) > LIMIT_PX) reasons.push('out of place');
  // The browser starts a shortened text at the left of its box, while the layout of a component may centre it. What that adds to the
  // place of the instance, which a later layout of the screen puts on a whole pixel, can pass the limit, so it gets only the drift
  // that any layout is allowed.
  if (inside.some(({ node, id }) => node.drawn?.shortened && offBy(node, boxIn(doc, id, record.id)) > DRIFT_PX)) reasons.push('out of place');
  if (!reasons.length) return null;
  if (reasons.some((r) => /^missing|does not show/.test(r))) return 'a text would be lost or changed';
  return reasons.some((r) => / lines and /.test(r)) ? 'a text would wrap differently' : 'it would be out of place';
}

// -> whether an instance that is not of the size shown got that size, to be tried in the next round.
function setSizes(records, doc) {
  let changed = false;
  for (const { id, node, source } of records) {
    const layer = doc.nodes[id];
    if (!layer || !source.use || source.use.sized || Math.max(Math.abs(layer.width - node.w), Math.abs(layer.height - node.h)) <= SAME_SIZE) continue;
    source.use.size = { width: node.w, height: node.h };
    source.use.sized = changed = true;
  }
  return changed;
}

const placeKey = ({ kind, x, y, w, h }) => [kind, x, y, w, h].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(' ');

// The layers that are out of place or wrap otherwise, by what the browser shows there.
export function misplacedRecords(records, doc, frameId) {
  return records.filter(({ node, id }) => {
    const layer = doc.nodes[id];
    if (!layer) return true;
    const box = boxIn(doc, id, frameId);
    return offBy(node, box) > LIMIT_PX || (node.kind === 'text' && Math.round(box.h / node.style.lineHeight) !== node.lines.length);
  });
}

export const misplaced = (records, doc, frameId) => misplacedRecords(records, doc, frameId).map(({ node }) => placeKey(node));

function plain(node, reason) {
  node.use = undefined;
  node.mount.reason = reason;
}

const instancesOf = (build) => build.inserts.filter((insert) => insert.record.instance).map((insert) => insert.record);

// `items` are [{ page, root, build: (fixed) => built tree }]. The first round places all of them from `input`, which stays as it is,
// into `output`. Each further round builds anew, in `output`, only those whose instances or layouts had to change; the others stay as
// they are. -> { builds, doc: the placed layers of every frame, reorder: commands to run next on `output` }. A build's instance records hold the matched layers.
export async function placeLinked({ cli, work, items, fixed = new Set(), input, output }) {
  const builds = [];
  const records = [];
  const doc = { nodes: {}, drawn: true };
  const read = async (some) => Object.assign(doc.nodes, (await readLayers({ cli, work, file: output, ids: some.map((i) => builds[i].record.id) })).nodes);
  const paired = (some) => {
    for (const i of some) records[i] = instancesOf(builds[i]).map((record) => Object.assign(record, pair(record.source, record.id, doc)));
  };
  let open = items.map((_, i) => i);
  let rebuilt = false;
  for (let round = 0; ; round++) {
    const remove = round ? open.map((i) => ({ page: items[i].page, id: builds[i].record.id })) : [];
    for (const i of open) builds[i] = items[i].build(fixed);
    await placeScreens({ cli, work, builds: open.map((i) => ({ build: builds[i], page: items[i].page })), input: round ? output : input, output, remove });
    await read(open);
    for (const i of open) for (const record of instancesOf(builds[i])) record.source = record.node;
    paired(open);
    let unsynced = open;
    for (let pass = 0; pass < SYNCS; pass++) {
      const wanted = unsynced.map((i) => [i, records[i].flatMap((record) => syncCommands(record, doc))]).filter(([, commands]) => commands.length);
      if (!wanted.length) break;
      await runScript({ cli, work, commands: wanted.flatMap(([, commands]) => commands), input: output, output });
      unsynced = wanted.map(([i]) => i);
      await read(unsynced);
      paired(unsynced);
    }
    const retry = [];
    for (const i of open) {
      const build = builds[i];
      const found = records[i].map((record) => ({ record, reason: fault(record, doc, build.record.id) })).filter((f) => f.reason);
      const moved = drifted(build, doc).filter((node) => !fixed.has(node));
      // Looks come first: no instance may put out of place what the plain layers have in place.
      const { known } = items[i];
      const shifted = known && records[i].length > 0 ? misplacedRecords(allRecords(build.record).slice(1), doc, build.record.id).filter(({ node }) => !known.has(placeKey(node))) : [];
      const worse = shifted.length > 0;
      if (!found.length && !moved.length && !worse) continue;
      // An instance as large as its content can differ from the browser by a part of a pixel, which adds up along a row; before any
      // use is given up, every instance of the screen gets the size that the browser shows.
      if ((found.length || worse) && setSizes(records[i], doc)) {
        retry.push(i);
        continue;
      }
      retry.push(i);
      for (const node of moved) fixed.add(node);
      // After some rounds a tree that still misses keeps no instance at all, so that the rounds end.
      if (round >= ROUNDS) for (const node of usesIn(items[i].root)) plain(node, 'the screen would miss the bar with it');
      else if (found.length) for (const { record, reason } of found) plain(record.source, reason);
      // A layout that is about to get fixed places may be what shifts them, so it is tried that way first.
      else if (!moved.length) for (const record of givingWay(records[i], shifted, doc, build.record.id)) plain(record.source, 'it would move other parts of the screen');
    }
    if (!retry.length || round > ROUNDS) break;
    open = retry;
    rebuilt = true;
  }
  const reorder = rebuilt ? reorderCommands(items.map((item, i) => ({ id: builds[i].record.id, page: item.page }))) : [];
  return { builds, doc, reorder };
}
