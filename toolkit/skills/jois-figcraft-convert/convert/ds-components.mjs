// Builds the examples of one component on the page of the design system: compares each with its picture first, in a file of its own,
// then makes each a main component with its bound values, its nested instances and its properties, grouped as variants.

import path from 'node:path';
import { compare, drifted, measure, textNodes } from './batch.mjs';
import { allRecords, buildTree } from './build.mjs';
import { bindTree, modeOf, newCounts } from './ds-bind.mjs';
import { variantNames } from './ds-names.mjs';
import { judge } from './compare.mjs';
import { readDocument } from './figcraft-run.mjs';
import { placeScreens } from './frames.mjs';
import { keyOf, rootOf } from './look.mjs';
import { makeVariants, resolveUses } from './variants.mjs';

const GAP = 40;
const ROW = 1600;

// Where each example goes: side by side, in further rows when a row is full. -> { places, height }
function layOut(examples, top) {
  let x = 0;
  let y = top;
  let tallest = 0;
  const places = examples.map(({ tree }) => {
    if (x && x + tree.w > ROW) [x, y, tallest] = [0, y + tallest + GAP, 0];
    const place = { x, y, width: tree.w, height: tree.h };
    x += tree.w + GAP;
    tallest = Math.max(tallest, tree.h);
    return place;
  });
  return { places, height: y + tallest - top };
}

// The first build shows the preview's own background, as the picture does; a component on a screen has none of its own.
async function trial({ cli, work, items, widthOf, background }) {
  const scratch = path.join(work, 'component.json');
  const fixed = new Set();
  let doc;
  for (const item of items) item.paint = item.tree.paint;
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const item of items) {
      item.tree.paint = { ...item.paint, fill: item.paint?.fill ?? background };
      item.build = buildTree(item.place, item.tree, widthOf, fixed);
      item.tree.paint = item.paint;
    }
    await placeScreens({ cli, work, builds: items.map((item) => ({ build: item.build, page: 1 })), output: scratch });
    doc = readDocument(scratch);
    const moved = items.flatMap((item) => drifted(item.build, doc));
    if (!moved.length) break;
    for (const node of moved) fixed.add(node);
  }
  await compare(cli, work, scratch, items);
  return items.map(({ build, picture, compared, doc: saved }) => {
    const shown = compared?.capture.sameSize ? { differences: compared.differences } : { reason: picture ? 'the picture and the frame differ in size' : 'the picture of the original could not be taken' };
    return judge({ records: allRecords(build.record).slice(1), frame: build.record.node, doc: saved ?? doc, frameId: build.record.id, picture: shown });
  });
}

// The uses of the component itself inside its own examples stay part of them.
function withoutOwn(node, component) {
  if (node.mount?.component === component) delete node.mount;
  for (const kid of node.kids ?? []) withoutOwn(kid, component);
}

const worst = (results) => ['poor', 'not checked'].find((r) => results.includes(r)) ?? 'good';

// Adds the main components to `file` and their variants to `catalog`. -> { result, reasons, notes, bound, height }
export async function placeComponent({ cli, work, component, preview, catalog, table, pageId, file }) {
  const names = variantNames(preview.examples);
  const single = preview.examples.length === 1;
  const roots = preview.examples.map((example) => {
    const root = rootOf(example.tree);
    delete root.mount;
    (root.kids ?? []).forEach((kid) => withoutOwn(kid, component));
    return root;
  });
  const widthOf = await measure(cli, work, textNodes(roots));
  // As a picture of the preview shows it, with what a nested component draws as plain layers.
  const judged = await trial({ cli, work, widthOf, background: preview.background, items: preview.examples.map((example, i) => ({ picture: example.picture, tree: structuredClone(roots[i]), place: { x: i * (ROW + GAP), y: 0, width: roots[i].w, height: roots[i].h, name: names[i] } })) });

  const counts = newCounts();
  const mode = modeOf(roots, table);
  bindTree(roots, mode, table, counts);
  const top = catalog.bottom;
  await resolveUses(roots.flatMap((root) => root.kids ?? []), { cli, work, catalog, table, file, pageId });

  const { places } = layOut(roots.map((tree) => ({ tree })), catalog.bottom);
  const group = (catalog.components[component] ??= { id: null, set: false, variants: [] });
  const variants = preview.examples.map((example, i) => ({
    component, key: keyOf(roots[i]), tree: roots[i], settings: example.settings, name: names[i], place: { ...places[i] }, texts: [], uses: [],
  }));
  group.variants.push(...variants);
  catalog.bottom = Math.max(...places.map((p) => p.y + p.height)) + GAP;
  await makeVariants(variants, { cli, work, catalog, table, file, pageId });

  const reasons = judged.flatMap((j, i) => j.reasons.map((reason) => (single ? reason : `${names[i]}: ${reason}`)));
  return {
    result: worst(judged.map((j) => j.result)),
    reasons,
    notes: judged.flatMap((j) => j.notes),
    bound: counts.bound,
    height: catalog.bottom - GAP - top,
  };
}
