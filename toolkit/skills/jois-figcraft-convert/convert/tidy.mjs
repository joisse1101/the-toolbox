// Tidies the page of the design system at the end: a variant that was added for a use and that no instance shows goes, the variants of
// each set lie in rows inside it, and the components stand below one another, each with its document beside it.

import path from 'node:path';
import { readDocument, runScript } from './figcraft-run.mjs';

const GAP = 40;
const INSIDE = 20;
const ROW = 1600;
const BETWEEN = 100;

// The component an instance shows, as a saved file holds it.
const mainOf = (node) => (node.kind?.type === 'instance' ? node.kind.component : undefined);

// -> the ids of the added variants that no instance shows. An instance inside a variant that goes does not count.
export function unusedVariants(catalog, nodes) {
  const added = Object.values(catalog.components).flatMap((entry) => entry.variants).filter((v) => v.added && nodes[v.id]).map((v) => v.id);
  const gone = new Set();
  const kept = (node) => {
    for (let at = node; at; at = nodes[at.parent]) if (gone.has(at.id)) return false;
    return true;
  };
  for (let changed = true; changed;) {
    const used = new Set(Object.values(nodes).filter((n) => mainOf(n) && kept(n)).map(mainOf));
    const unused = added.filter((id) => !gone.has(id) && !used.has(id));
    unused.forEach((id) => gone.add(id));
    changed = unused.length > 0;
  }
  return [...gone];
}

// -> where each box of a list of { id, width, height } goes inside a set, in rows, and the size the set gets.
export function inRows(boxes) {
  let [x, y, tallest, width] = [INSIDE, INSIDE, 0, 0];
  const places = boxes.map(({ id, width: w, height: h }) => {
    if (x > INSIDE && x + w > ROW) [x, y, tallest] = [INSIDE, y + tallest + GAP, 0];
    const place = { id, x, y };
    width = Math.max(width, x + w + INSIDE);
    x += w + GAP;
    tallest = Math.max(tallest, h);
    return place;
  });
  return { places, width, height: y + tallest + INSIDE };
}

const top = (node) => node.transform?.[5] ?? 0;

// -> the node.set commands that arrange the page. `nodes` are the layers of the file without the variants that go.
export function arrange(catalog, nodes, pageId) {
  const set = (id, params) => ({ command: 'node.set', params: { ids: [id], ...params } });
  const commands = [];
  const blocks = new Map();
  const block = (name) => blocks.get(name) ?? blocks.set(name, { parts: [], height: 0 }).get(name);
  for (const [name, entry] of Object.entries(catalog.components)) {
    const node = nodes[entry.id];
    if (!node) continue;
    let { height } = node;
    if (entry.set) {
      const rows = inRows((node.children ?? []).map((id) => nodes[id]).filter(Boolean));
      commands.push(...rows.places.map(({ id, x, y }) => set(id, { x, y })), set(entry.id, { width: rows.width, height: rows.height }));
      height = rows.height;
    }
    block(name).parts.push({ id: entry.id, x: 0, y: top(node) });
    block(name).height = Math.max(block(name).height, height);
  }
  // The document of the whole system stands in a column of its own, further left.
  const documents = Object.values(nodes).filter((n) => n.parent === pageId && n.markdown !== undefined);
  const column = Math.max(...documents.map((n) => n.transform?.[4] ?? 0));
  for (const node of documents.filter((n) => (n.transform?.[4] ?? 0) === column)) {
    block(node.name).parts.push({ id: node.id, y: top(node) });
    block(node.name).height = Math.max(block(node.name).height, node.height);
  }
  let at = 0;
  for (const { parts, height } of [...blocks.values()].sort((a, b) => Math.min(...a.parts.map((p) => p.y)) - Math.min(...b.parts.map((p) => p.y)))) {
    commands.push(...parts.map(({ id, x }) => set(id, x === undefined ? { y: at } : { x, y: at })));
    at += height + BETWEEN;
  }
  return commands;
}

// `used` is what variantsUsed found on all the screens together. -> the added variants that hold other components and that fewer than
// two uses share: such a use is plain layers.
export function lonelyVariants(catalog, used) {
  const variants = Object.values(catalog.components).flatMap((entry) => entry.variants);
  return variants.filter((v) => v.added && v.holds && (used[v.id]?.[1] ?? 0) < 2).map((v) => v.id);
}

// -> by page, the instances of these variants that can be turned into plain layers. One inside an instance changes with its main, and
// one inside a main component stays, because instances of that component may have put another in its place.
export function detachable(nodes, ids) {
  const pages = new Map();
  for (const node of Object.values(nodes)) {
    if (!ids.has(mainOf(node))) continue;
    let [at, held] = [node, false];
    while (nodes[at.parent]) {
      at = nodes[at.parent];
      // A saved file names a component by `type` and an instance by `kind`.
      held ||= at.type === 'component' || at.kind?.type === 'instance';
    }
    // The outermost of them is the page.
    if (!held) pages.set(at.id, [...(pages.get(at.id) ?? []), node.id]);
  }
  return pages;
}

// Changes `file` in place. -> { removed: the number of variants removed, detached: the variants whose instance became plain layers }
export async function tidySystem({ cli, work, catalog, pageId, file, used = {} }) {
  const read = path.join(work, 'tidy.json');
  const layers = async () => {
    await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: file, output: read });
    return readDocument(read).nodes;
  };
  const change = (page, command, ids) => [{ command: 'page.select', params: { id: page } }, { command, params: { ids } }];
  let nodes = await layers();
  const lonely = new Set(lonelyVariants(catalog, used));
  const detached = new Set();
  // Again after each turn, which brings out what an instance held inside it.
  for (let pages = detachable(nodes, lonely); pages.size; pages = detachable(nodes, lonely)) {
    for (const id of [...pages.values()].flat()) detached.add(mainOf(nodes[id]));
    const commands = [...pages].flatMap(([page, ids]) => change(page, 'component.detach', ids));
    await runScript({ cli, work, commands, input: file, output: file });
    nodes = await layers();
  }
  const unused = unusedVariants(catalog, nodes);
  if (unused.length) {
    await runScript({ cli, work, commands: change(pageId, 'edit.delete', unused), input: file, output: file });
    nodes = await layers();
  }
  const commands = arrange(catalog, nodes, pageId);
  if (commands.length) await runScript({ cli, work, commands, input: file, output: file });
  return { removed: unused.length, detached: [...detached] };
}
