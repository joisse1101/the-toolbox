// Builds the examples of one component on the page of the design system: compares each with its picture first, in a file of its own,
// then places them, binds their colours, makes each a component and groups them as variants.

import path from 'node:path';
import { compare, drifted, measure, textNodes } from './batch.mjs';
import { allRecords, buildTree } from './build.mjs';
import { bindCommands } from './ds-bind.mjs';
import { variantNames } from './ds-names.mjs';
import { judge } from './compare.mjs';
import { readDocument, runScript } from './figcraft-run.mjs';
import { placeScreens } from './frames.mjs';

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
  const judged = items.map(({ build, picture, compared }) => {
    const shown = compared?.capture.sameSize ? { differences: compared.differences } : { reason: picture ? 'the picture and the frame differ in size' : 'the picture of the original could not be taken' };
    return judge({ records: allRecords(build.record).slice(1), doc, frameId: build.record.id, picture: shown });
  });
  return { judged, fixed };
}

const worst = (results) => ['poor', 'not checked'].find((r) => results.includes(r)) ?? 'good';

// -> { entry: { id, variants: [{ id, name, component, settings, tag, classes, label }] }, result, reasons, notes, height, output }
export async function placeComponent({ cli, work, component, preview, tokens, pageId, top, input, output }) {
  const names = variantNames(preview.examples);
  const single = preview.examples.length === 1;
  const { places, height } = layOut(preview.examples, top);
  const items = preview.examples.map((example, i) => ({ ...example, place: { ...places[i], name: single ? component : `Variant=${names[i]}` } }));
  const widthOf = await measure(cli, work, items.flatMap((item) => textNodes([item.tree])));
  const { judged, fixed } = await trial({ cli, work, items, widthOf, background: preview.background });

  for (const item of items) item.build = buildTree(item.place, item.tree, widthOf, fixed);
  await placeScreens({ cli, work, builds: items.map((item) => ({ build: item.build, page: pageId })), input, output });
  const doc = readDocument(await asJson({ cli, work, file: output }));
  const commands = items.flatMap((item) => bindCommands(item.build.record, tokens, doc));
  const bound = commands.length;
  const ids = items.map((item) => item.build.record.id);
  for (const id of ids) commands.push({ command: 'component.create', params: { ids: [id] } });
  if (!single) commands.push({ command: 'component.combineVariants', params: { ids } });
  const results = await runScript({ cli, work, commands, input: output, output });
  let id = ids[0];
  if (!single) {
    id = results.at(-1).id;
    await runScript({ cli, work, commands: [{ command: 'node.set', params: { ids: [id], name: component } }], input: output, output });
  }

  const reasons = judged.flatMap((j, i) => j.reasons.map((reason) => (single ? reason : `${names[i]}: ${reason}`)));
  return {
    entry: { id, variants: preview.examples.map((example, i) => ({ id: ids[i], name: names[i], component: example.component, settings: example.settings, tag: example.tag, classes: example.classes, label: example.label })) },
    result: worst(judged.map((j) => j.result)),
    reasons,
    notes: judged.flatMap((j) => j.notes),
    bound,
    height,
  };
}

// The same file as readable JSON, which FigCraft writes by the name's ending.
async function asJson({ cli, work, file }) {
  const output = path.join(work, 'component-read.json');
  await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: file, output });
  return output;
}
