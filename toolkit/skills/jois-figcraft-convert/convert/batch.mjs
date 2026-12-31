// Converts a few screens: reads them in the browser, measures their texts, builds them in a file of their own, puts fixed positions
// where an automatic layout moved something, compares each with its picture, and then adds them to the working file.

import path from 'node:path';
import { allRecords, buildScreen } from './build.mjs';
import { boxIn, judge, offBy } from './compare.mjs';
import { probeKey, probeScript } from './fit.mjs';
import { readDocument, runScript } from './figcraft-run.mjs';
import { placeScreens } from './frames.mjs';

const DRIFT_PX = 1;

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

export async function compare(cli, work, scratch, screens) {
  const shown = screens.filter((s) => s.picture);
  if (!shown.length) return;
  const commands = shown.map((s) => ({ command: 'inspect.compare', params: { id: s.build.record.id, path: s.picture } }));
  const results = await runScript({ cli, work, commands, input: scratch });
  shown.forEach((s, i) => (s.compared = results[i]));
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

// `screens` is [{ path, name, page, x, y, width, height }] and `pages` the page ids by name. The finished screens are added to `input`
// and saved as `output`. -> for each screen what the report says of it, with the ids of its layers; or { path, failed: reason }.
export async function convertBatch({ cli, work, reader, screens, pages, input, output }) {
  const read = await reader(screens, path.join(work, 'pictures'));
  const shown = screens.map((screen, i) => ({ screen, ...read[i] })).filter((s) => s.tree);
  const failures = screens.map((screen, i) => ({ path: screen.path, failed: read[i].error })).filter((f) => f.failed);
  if (!shown.length) return { done: [], failures, written: false };

  const widthOf = await measure(cli, work, shown.flatMap((s) => textNodes(s.tree.nodes)));
  const scratch = path.join(work, 'batch.json');
  const fixed = new Set();
  // A second build when an automatic layout moved something; what it holds at fixed positions then stays.
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const s of shown) s.build = buildScreen(s.screen, s.tree, widthOf, fixed);
    // Page 1 of a new document has the id 1.
    await placeScreens({ cli, work, builds: shown.map((s) => ({ build: s.build, page: 1 })), output: scratch });
    const doc = readDocument(scratch);
    for (const s of shown) s.doc = doc;
    const moved = shown.flatMap((s) => drifted(s.build, doc));
    if (!moved.length) break;
    for (const node of moved) fixed.add(node);
  }
  await compare(cli, work, scratch, shown);
  const judged = shown.map((s) => summary(s));
  const links = () => shown.map((s) => allRecords(s.build.record).filter((r) => r.node.link).map((r) => ({ id: r.id, link: r.node.link })));

  // The same build once more, into the working file, where the layers get the ids they keep.
  for (const s of shown) s.build = buildScreen(s.screen, s.tree, widthOf, fixed);
  await placeScreens({ cli, work, builds: shown.map((s) => ({ build: s.build, page: pages[s.screen.page] })), input, output });
  const linked = links();
  const done = shown.map((s, i) => ({ path: s.screen.path, name: s.screen.name, frameId: s.build.record.id, links: linked[i], ...judged[i] }));
  return { done, failures, written: true };
}
