// Converts a few screens: reads them in the browser, measures their texts, builds them in a file of their own, puts fixed positions
// where an automatic layout moved something, then adds them to the working file, with instances and bound values where a design system
// was converted, and compares each with its picture.

import fs from 'node:fs';
import path from 'node:path';
import { allRecords, buildScreen } from './build.mjs';
import { boxIn, judge, offBy } from './compare.mjs';
import { bindCommands, bindTree, modeOf, newCounts } from './ds-bind.mjs';
import { probeKey, probeScript } from './fit.mjs';
import { readDocument, runScript } from './figcraft-run.mjs';
import { placeScreens } from './frames.mjs';
import { linkedLinks, usesOf, variantsUsed } from './link-report.mjs';
import { misplaced, placeLinked, readLayers } from './linked.mjs';
import { resolveUses } from './variants.mjs';

export const DRIFT_PX = 1;

export const textNodes = (nodes) => nodes.flatMap((n) => [...(n.kind === 'text' ? [n] : []), ...textNodes(n.kids ?? [])]);

export async function measure(cli, work, nodes) {
  const { keys, commands } = probeScript(nodes);
  const widths = new Map();
  if (keys.length) {
    const output = path.join(work, 'probe.json');
    const results = await runScript({ cli, work, commands, output });
    const doc = readDocument(output);
    keys.forEach((key, i) => widths.set(key, doc.nodes[results[i].id].width));
  }
  return (node, text) => widths.get(probeKey(node, text));
}

// -> the nodes whose automatic layout put an item more than 1 px from where the browser shows it.
export function drifted(build, doc) {
  const frame = build.record.id;
  return build.auto
    .filter((record) => record.children.some((child) => !child.node.absolute && offBy(child.node, boxIn(doc, child.id, frame)) > DRIFT_PX))
    .map((record) => record.node);
}

// Places the items in a file of their own, `output`, and builds again each one whose automatic layout moved something; what a layout
// holds at fixed positions then stays. An item that nothing moved is not built again. `build(item)` gives its built tree, which is
// left on the item. -> the placed document.
export async function placeSteady({ cli, work, items, build, fixed, output }) {
  let open = items;
  let doc;
  for (let attempt = 0; attempt < 3 && open.length; attempt++) {
    const remove = attempt ? open.map((item) => ({ page: 1, id: item.build.record.id })) : [];
    for (const item of open) item.build = build(item);
    // Page 1 of a new document has the id 1.
    await placeScreens({ cli, work, builds: open.map((item) => ({ build: item.build, page: 1 })), input: attempt ? output : undefined, output, remove });
    doc = readDocument(output);
    const moved = open.map((item) => ({ item, nodes: drifted(item.build, doc).filter((node) => !fixed.has(node)) }));
    for (const { nodes } of moved) for (const node of nodes) fixed.add(node);
    open = moved.filter((m) => m.nodes.length).map((m) => m.item);
  }
  return doc;
}

export async function compare(cli, work, scratch, screens) {
  const shown = screens.filter((s) => s.picture);
  if (!shown.length) return;
  const commands = shown.map((s) => ({ command: 'inspect.compare', params: { id: s.build.record.id, path: s.picture } }));
  const results = await runScript({ cli, work, commands, input: scratch });
  // The layers as FigCraft gives them hold the strokes and text styles that the drawn details are read from.
  const doc = await readLayers({ cli, work, file: scratch, ids: shown.map((s) => s.build.record.id) });
  shown.forEach((s, i) => {
    s.compared = results[i];
    s.doc = doc;
  });
}

const summary = (screen) => {
  const { tree, build } = screen;
  const records = allRecords(build.record).slice(1);
  const frameId = build.record.id;
  const picture = screen.compared?.capture.sameSize
    ? { differences: screen.compared.differences }
    : { reason: screen.picture ? 'the picture and the frame differ in size' : 'the picture of the original could not be taken' };
  return {
    ...judge({ records, doc: screen.doc, frameId, picture }),
    layers: records.length + allRecords(build.record).reduce((n, r) => n + (r.sides ?? 0), 0),
    auto: build.auto.length,
    fixed: build.fixedCount,
    dropped: tree.dropped,
    missing: tree.missing,
  };
};

// -> what the page script needs to know the uses of components and tokens of a converted design system.
export const walkOptions = (system) => (system ? { mounts: system.mounts, tokens: system.table.names } : {});

// Ties the values of a screen's tree to the tokens of its theme. -> { mode, counts, ground: the variable of the screen's own colour }
function bindScreen(tree, table) {
  const counts = newCounts();
  const ground = tree.fillToken ? { name: tree.fillToken, colour: tree.fill } : undefined;
  const mode = modeOf(tree.nodes, table, ground);
  bindTree([{ kind: 'box', token: tree.fillToken ? { fill: tree.fillToken } : {}, paint: { fill: tree.fill }, kids: [] }], mode, table, counts);
  bindTree(tree.nodes, mode, table, counts);
  const bound = tree.fillToken && table.colours[tree.fillToken]?.values[mode] === tree.fill ? table.colours[tree.fillToken].id : undefined;
  return { mode, counts, ground: bound };
}

// Every use of the trees stays plain layers, for the one reason.
const refuse = (nodes, reason) => nodes.forEach((node) => {
  if (node.mount) node.mount.reason = reason;
  refuse(node.kids ?? [], reason);
});

// The screens with their instances, in a copy of the working file that holds the variants they need.
async function addLinked({ cli, work, shown, pages, widthOf, fixed, system, plainOnly, input, output }) {
  const { table, catalog, dsPage } = system;
  for (const s of shown) Object.assign(s, bindScreen(s.tree, table));
  const staged = path.join(work, 'staged.figcraft');
  fs.copyFileSync(input, staged);
  if (plainOnly) shown.forEach((s) => refuse(s.tree.nodes, plainOnly));
  else await resolveUses(shown.flatMap((s) => s.tree.nodes), { cli, work, catalog, table, file: staged, pageId: dsPage });
  const items = shown.map((s) => ({ page: pages[s.screen.page], known: s.known, root: { kids: s.tree.nodes }, build: (held) => buildScreen(s.screen, s.tree, widthOf, held) }));
  const { builds, doc, reorder } = await placeLinked({ cli, work, items, fixed, input: staged, output });
  const commands = [...reorder];
  shown.forEach((s, i) => {
    s.build = builds[i];
    s.doc = doc;
    const frame = s.build.record.id;
    if (s.mode !== table.modes[0]) commands.push({ command: 'variable.setMode', params: { ids: [frame], collection: table.collection, mode: s.mode } });
    if (s.ground) commands.push({ command: 'variable.bind', params: { ids: [frame], field: 'fill', variable: s.ground } });
    commands.push(...bindCommands(s.build.record, s.mode, table, doc, s.counts));
  });
  if (commands.length) await runScript({ cli, work, commands, input: output, output });
  fs.rmSync(staged, { force: true });
}

// `screens` is [{ path, name, page, x, y, width, height }] and `pages` the page ids by name. The finished screens are added to `input`
// and saved as `output`. `system` is the converted design system, whose catalog gains the variants the screens need.
// -> for each screen what the report says of it, with the ids of its layers; or { path, failed: reason }.
export async function convertBatch({ cli, work, reader, screens, pages, system, plainOnly, input, output }) {
  const read = await reader(screens, path.join(work, 'pictures'), walkOptions(system));
  const shown = screens.map((screen, i) => ({ screen, ...read[i] })).filter((s) => s.tree);
  const failures = screens.map((screen, i) => ({ path: screen.path, failed: read[i].error })).filter((f) => f.failed);
  if (!shown.length) return { done: [], failures, written: false };

  const widthOf = await measure(cli, work, shown.flatMap((s) => textNodes(s.tree.nodes)));
  const scratch = path.join(work, 'batch.json');
  const fixed = new Set();
  const doc = await placeSteady({ cli, work, items: shown, fixed, output: scratch, build: (s) => buildScreen(s.screen, s.tree, widthOf, fixed) });
  for (const s of shown) s.doc = doc;

  if (system) {
    for (const s of shown) s.known = new Set(misplaced(allRecords(s.build.record).slice(1), s.doc, s.build.record.id));
    await addLinked({ cli, work, shown, pages, widthOf, fixed, system, plainOnly, input, output });
    await compare(cli, work, output, shown);
  } else {
    await compare(cli, work, scratch, shown);
  }
  const judged = shown.map((s) => ({ ...summary(s), ...(system ? { uses: usesOf(s.tree.nodes), of: variantsUsed(s.tree.nodes), bound: s.counts.bound, plain: s.counts.plain, equal: s.counts.equal } : {}) }));

  // Without a design system, the same build once more, into the working file, where the layers get the ids they keep.
  if (!system) {
    for (const s of shown) s.build = buildScreen(s.screen, s.tree, widthOf, fixed);
    await placeScreens({ cli, work, builds: shown.map((s) => ({ build: s.build, page: pages[s.screen.page] })), input, output });
  }
  const done = shown.map((s, i) => ({ path: s.screen.path, name: s.screen.name, frameId: s.build.record.id, links: linkedLinks(s.build.record), ...judged[i] }));
  return { done, failures, written: true, catalog: system?.catalog };
}
