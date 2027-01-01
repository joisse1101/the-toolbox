// Converts a design system into the page `Design system` of the working file (design D10): the tokens first, then the READMEs as
// documents and each component's examples beside its README. Screens come after it, so that what they use is already there.

import fs from 'node:fs';
import path from 'node:path';
import { tableOf } from './ds-bind.mjs';
import { placeComponent } from './ds-components.mjs';
import { readPreviews } from './ds-read.mjs';
import { summarize } from './ds-report.mjs';
import { familyList, familyListsOf, planTokens, tokenCommands } from './ds-tokens.mjs';
import { readDocument, runScript } from './figcraft-run.mjs';
import { signatureOf } from './walk-mounts.mjs';
import { newCatalog } from './variants.mjs';

export const PAGE = 'Design system';
const DOCUMENT_WIDTH = 600;
const BETWEEN = 100;

// A README without a title of its own gets the name above it, so that a reader sees what it is about.
const titled = (name, markdown) => (/^\s*(<!--[\s\S]*?-->\s*)*# /.test(markdown) ? markdown : `# ${name}\n\n${markdown}`);

// -> the documents to make: the system's own README, and that of each component that has one.
export const documentsOf = (system) => [
  ...(system.readme === null ? [] : [{ name: system.name, markdown: titled(system.name, system.readme), system: true }]),
  ...system.components.filter((c) => c.readme !== null).map((c) => ({ name: c.name, markdown: titled(c.name, c.readme) })),
];

// -> the components, each after those that its preview shows inside it.
function innerFirst(components, previews) {
  const names = new Set(components.map((c) => c.name));
  const inside = (node) => [...(node.mount?.component ? [node.mount.component] : []), ...(node.kids ?? []).flatMap(inside)];
  const uses = new Map(components.map(({ name }) => [name, new Set((previews[name].examples ?? []).flatMap((e) => inside(e.tree)).filter((n) => n !== name && names.has(n)))]));
  const ordered = new Set();
  const add = (name, above = new Set()) => {
    if (ordered.has(name) || above.has(name)) return;
    for (const inner of uses.get(name)) add(inner, new Set([...above, name]));
    ordered.add(name);
  };
  components.forEach(({ name }) => add(name));
  return [...ordered].map((name) => components.find((c) => c.name === name));
}

// -> the word before the first '-' that more than half of all class names of the previews start with, which is the prefix of the
// system's classes, or null. `story-table` in a system without one is a table of stories, not the system's `table`.
function prefixOf(previews) {
  const words = [...new Set(Object.values(previews).flatMap((preview) => preview.words ?? []))];
  const counts = {};
  for (const word of words) if (word.indexOf('-') > 0) counts[word.split('-')[0]] = (counts[word.split('-')[0]] ?? 0) + 1;
  return Object.keys(counts).find((prefix) => counts[prefix] * 2 > words.length) ?? null;
}

// The components that screens can only tell by classes, from the examples no script drew: { signature: [{ component, needs }] }.
// A component that the system's script draws is never among them: React's record tells it, and a plain element around it in its
// preview says nothing about it.
// `needs` is the class of the component's name, when the example holds it inside an element that is not named so: an element with
// the signature is that component only when it holds one of that class. When an example's own element is named after the component,
// every element of its preview that is named so is one too, wherever it stands.
export function classesOf(previews) {
  const found = {};
  const claim = (signature, component, needs) => {
    if (!signature) return;
    const claims = (found[signature] ??= []);
    const same = claims.find((c) => c.component === component);
    // An example that needs nothing inside says that the element alone is the component.
    if (!same) claims.push({ component, needs });
    else if (!needs) same.needs = null;
  };
  const library = new Set(Object.values(previews).flatMap((preview) => preview.library ?? []));
  const prefix = prefixOf(previews);
  const own = (named = []) => named.filter((at) => !at.prefix || at.prefix === prefix);
  for (const [name, preview] of Object.entries(previews)) {
    if (library.has(name)) continue;
    const drawn = (preview.examples ?? []).filter((example) => !example.component);
    const itself = drawn.some((example) => own(example.named).some((at) => at.root));
    for (const { tag, classes, named: candidates } of drawn) {
      const named = own(candidates);
      claim(signatureOf(tag, classes), name, named.length && !named.some((at) => at.root) ? named[0].name : null);
      if (itself) for (const at of named) claim(signatureOf(at.tag, at.classes), name, null);
    }
  }
  return found;
}

// The file is read from `input`, which stays as it is, and saved to `output`. -> { table: the tokens with their ids (see tableOf),
// catalog: the main components and their variants, mounts: what tells a use of a component on a screen, made: the number of variants,
// summary }. `runtime` may hold React for the previews.
export async function convertDesignSystem({ cli, work, system, runtime, pageId, input, output, say = () => {} }) {
  const started = Date.now();
  const colours = planTokens(system.tokens).variables.filter((v) => v.type === 'color').map((v) => v.token);
  const lists = familyListsOf(system.tokens);
  const css = system.files.get('tokens.css')?.().toString('utf8') ?? '';
  const names = system.components.map((c) => c.name);
  const unmade = { variables: {}, styles: {} };
  const walk = { tokens: tableOf(planTokens(system.tokens), unmade, system.name, css).names, mounts: { namespace: system.namespace, names } };
  const { previews, fonts, drawn: shown } = await readPreviews({ system, runtime, work, colours, families: lists.map((list) => String(list)), walk });
  const families = new Map(lists.map((list, i) => [String(list), fonts?.[i]]));
  const plan = planTokens(system.tokens, (list) => families.get(String(list)) ?? familyList(list)[0], shown);

  const current = path.join(work, 'system.figcraft');
  const { commands, ids } = tokenCommands(plan, system.name);
  const tokenResults = await runScript({ cli, work, commands, input, output: current });
  const made = ids(tokenResults);
  const table = tableOf(plan, made, system.name, css);

  const documents = documentsOf(system);
  const placed = documents.length
    ? await runScript({ cli, work, commands: documents.map((d, i) => ({ command: 'node.create', params: { type: 'document', name: d.name, markdown: d.markdown, parent: pageId, x: d.system ? -1400 : -700, y: i * BETWEEN, width: DOCUMENT_WIDTH, select: false } })), input: current, output: current })
    : [];
  const read = path.join(work, 'system.json');
  await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: current, output: read });
  const heights = new Map(documents.map((d, i) => [d.system ? null : d.name, { id: placed[i].id, height: readDocument(read).nodes[placed[i].id].height }]));

  const catalog = newCatalog();
  const results = [];
  const moves = [];
  let top = 0;
  for (const { name } of innerFirst(system.components, previews)) {
    const preview = previews[name];
    const document = heights.get(name);
    let height = 0;
    if (preview.error) results.push({ name, result: 'not converted', reasons: [preview.error] });
    else {
      // A component that cannot be built must leave the file as it was.
      const next = path.join(work, 'component.figcraft');
      const held = structuredClone(catalog);
      try {
        fs.copyFileSync(current, next);
        catalog.bottom = top;
        const built = await placeComponent({ cli, work, component: name, preview: structuredClone(preview), catalog, table, pageId, file: next });
        fs.copyFileSync(next, current);
        height = built.height;
        results.push({ name, result: built.result, reasons: built.reasons, notes: built.notes, bound: built.bound, whole: preview.whole });
      } catch (error) {
        Object.assign(catalog, held);
        results.push({ name, result: 'not converted', reasons: [error.message] });
      }
    }
    if (document) moves.push({ command: 'node.set', params: { ids: [document.id], y: top } });
    top += Math.max(height, document?.height ?? 0) + BETWEEN;
    say(`design system: ${results.length} of ${system.components.length} components`);
  }
  catalog.bottom = top;
  await runScript({ cli, work, commands: moves, input: current, output });

  const final = path.join(work, 'system.json');
  await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: output, output: final });
  const summary = summarize({
    system, plan, results, documents, doc: readDocument(final), pageId,
    missingFonts: Object.values(previews).flatMap((p) => p.missing ?? []),
    dropped: Object.entries(previews).flatMap(([name, p]) => (p.dropped ?? []).map((item) => `${name}: ${item}`)),
    seconds: Math.round((Date.now() - started) / 1000),
  });
  const mounts = { namespace: system.namespace, names, classes: classesOf(previews) };
  const count = Object.values(catalog.components).reduce((n, c) => n + c.variants.length, 0);
  return { table, catalog, mounts, made: count, summary };
}
