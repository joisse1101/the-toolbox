// The main components of a converted design system and the variants they gain from the screens (design D11): each use of a component
// gets the variant that shows its look, and a look no variant shows becomes a new one. A variant holds its texts and nested instances
// as properties, which each instance sets.

import fs from 'node:fs';
import path from 'node:path';
import { measure, textNodes } from './batch.mjs';
import { allRecords, buildTree } from './build.mjs';
import { bindCommands } from './ds-bind.mjs';
import { variantNames } from './ds-names.mjs';
import { runScript } from './figcraft-run.mjs';
import { placeLinked } from './linked.mjs';
import { fits, keyOf, rootOf, slotsOf, textOf } from './look.mjs';

// The most looks of one component; a use of a further one stays plain layers.
export const MOST_VARIANTS = 100;
const GAP = 40;
const ROW = 1600;
const INSIDE = 20;

export const newCatalog = () => ({ components: {}, bottom: 0 });

const words = (text) => (text ?? '').split(/\s+/).filter(Boolean).join(' ');

function uniqueName(node, group) {
  const settings = node.mount?.settings ?? {};
  const base = variantNames([{ settings, classes: [], disabled: Boolean(settings.disabled), label: 'from a screen', tag: 'variant' }])[0];
  const used = new Set(group.variants.map((v) => v.name));
  let name = base;
  for (let n = 2; used.has(name); n++) name = `${base} ${n}`;
  return name;
}

// What the instance of `variant` for this use sets.
function assign(node, variant) {
  const root = rootOf(node);
  const { texts, uses } = slotsOf(root);
  const props = {};
  texts.forEach((text, i) => {
    const slot = variant.texts[i];
    if (slot && words(textOf(text)) !== words(slot.default)) props[slot.name] = textOf(text);
  });
  uses.forEach((inner, i) => {
    const slot = variant.uses[i];
    if (slot && inner.use.id !== slot.default) props[slot.name] = inner.use.id;
  });
  const size = {};
  if (!variant.tree.hugW && Math.abs(root.w - variant.tree.w) > 0.5) size.width = root.w;
  if (!variant.tree.hugH && Math.abs(root.h - variant.tree.h) > 0.5) size.height = root.h;
  node.use = { id: variant.id, component: node.mount.component, props, size };
}

// -> the variant for a use, planned when no variant shows its look, or the reason why it gets none.
function choose(node, catalog, planned) {
  const { component, unclear, many, settings } = node.mount;
  if (unclear) return { reason: 'it fits more than one component' };
  if (many) return { reason: 'it draws several elements' };
  const root = rootOf(node);
  const key = keyOf(root);
  const group = (catalog.components[component] ??= { id: null, set: false, variants: [] });
  const same = group.variants.filter((variant) => variant.key === key);
  const found = same.find((variant) => fits(variant.tree, root));
  if (found) return { variant: found };
  if (same.some((variant) => fits(variant.tree, root, true))) return { reason: 'a text would move its neighbours' };
  if (group.variants.length >= MOST_VARIANTS) return { reason: `more than ${MOST_VARIANTS} different looks` };
  const tree = structuredClone(root);
  delete tree.mount;
  delete tree.use;
  const variant = { component, key, tree, settings, name: uniqueName(node, group), texts: [], uses: [] };
  group.variants.push(variant);
  planned.push(variant);
  return { variant };
}

// The place of each new main component: side by side below what the page of the design system already holds.
function places(wanted, catalog) {
  let [x, y, tallest] = [0, catalog.bottom, 0];
  for (const variant of wanted) {
    const { w, h } = variant.tree;
    if (variant.place) continue;
    if (x && x + w > ROW) [x, y, tallest] = [0, y + tallest + GAP, 0];
    variant.place = { x, y, width: w, height: h };
    x += w + GAP;
    tallest = Math.max(tallest, h);
    catalog.bottom = y + tallest + GAP;
  }
}

// The commands that give a main component a property for each text and nested instance it holds.
function propertyCommands(variant, build) {
  const records = new Map(allRecords(build.record).map((record) => [record.node, record.id]));
  const { texts, uses } = slotsOf(variant.tree);
  const main = build.record.id;
  variant.texts = texts.map((node, i) => ({ name: i ? `Text ${i + 1}` : 'Text', default: textOf(node), layer: records.get(node) }));
  const count = new Map();
  variant.uses = uses.map((node) => {
    const n = (count.get(node.use.component) ?? 0) + 1;
    count.set(node.use.component, n);
    return { name: n > 1 ? `${node.use.component} ${n}` : node.use.component, default: node.use.id, layer: records.get(node) };
  });
  const add = (type) => ({ name, default: value, layer }) => ({ command: 'component.addProperty', params: { id: main, name, type, default: value, layer } });
  return [...variant.texts.map(add('text')), ...variant.uses.map(add('instanceSwap'))];
}

const sizeOf = async (cli, work, file, id) => {
  const [layer] = await runScript({ cli, work, commands: [{ command: 'node.get', params: { id, depth: 0 } }], input: file });
  return { width: layer.width, height: layer.height };
};

// Puts the new variants of one component under its name: alone while it has one, as a set of variants after that.
async function group({ cli, work, file }, component, entry, added) {
  const rename = (variant) => ({ command: 'node.set', params: { ids: [variant.id], name: `Variant=${variant.name}` } });
  if (!entry.set && entry.variants.length === 1) return void (entry.id = entry.variants[0].id);
  if (!entry.set) {
    const ids = entry.variants.map((variant) => variant.id);
    const results = await runScript({ cli, work, commands: [...entry.variants.map(rename), { command: 'component.combineVariants', params: { ids } }], input: file, output: file });
    entry.id = results.at(-1).id;
    entry.set = true;
    await runScript({ cli, work, commands: [{ command: 'node.set', params: { ids: [entry.id], name: component } }], input: file, output: file });
    return;
  }
  let { width, height } = await sizeOf(cli, work, file, entry.id);
  const commands = [];
  for (const variant of added) {
    commands.push(rename(variant), { command: 'node.reparent', params: { ids: [variant.id], parent: entry.id } });
    commands.push({ command: 'node.set', params: { ids: [variant.id], x: INSIDE, y: height } });
    width = Math.max(width, variant.tree.w + 2 * INSIDE);
    height += variant.tree.h + INSIDE;
  }
  commands.push({ command: 'node.set', params: { ids: [entry.id], width, height } });
  await runScript({ cli, work, commands, input: file, output: file });
}

// Builds the main components of the planned variants into `file`. `mode` is the theme whose values the bindings were checked in.
export async function makeVariants(wanted, options) {
  const { cli, work, catalog, file, pageId, table } = options;
  if (!wanted.length) return;
  places(wanted, catalog);
  const widthOf = await measure(cli, work, textNodes(wanted.map((v) => v.tree)));
  const next = path.join(work, 'variants.figcraft');
  const items = wanted.map((variant) => ({
    page: pageId,
    root: variant.tree,
    build: (fixed) => {
      const { component } = variant;
      const alone = !catalog.components[component].set && catalog.components[component].variants.length === 1;
      const built = buildTree({ ...variant.place, name: alone ? component : `Variant=${variant.name}` }, variant.tree, widthOf, fixed, true);
      built.params.type = 'component';
      return built;
    },
  }));
  const { builds, doc } = await placeLinked({ cli, work, items, input: file, output: next });
  const commands = [];
  wanted.forEach((variant, i) => {
    variant.id = builds[i].record.id;
    commands.push(...bindCommands(builds[i].record, table.modes[0], table, doc), ...propertyCommands(variant, builds[i]));
  });
  if (commands.length) await runScript({ cli, work, commands, input: next, output: next });
  fs.renameSync(next, file);
  for (const component of new Set(wanted.map((v) => v.component))) {
    await group(options, component, catalog.components[component], wanted.filter((v) => v.component === component));
  }
}

// Gives every use in the trees its `use`, inner ones first, or a reason on its mount. `options` is { cli, work, catalog, file,
// pageId, table }; new variants are built into `file`.
export async function resolveUses(roots, options) {
  const levels = [];
  const height = (node) => {
    const inner = Math.max(0, ...(node.kids ?? []).map(height));
    if (!node.mount) return inner;
    (levels[inner] ??= []).push(node);
    return inner + 1;
  };
  roots.forEach(height);
  for (const nodes of levels) {
    const planned = [];
    const chosen = nodes.map((node) => [node, choose(node, options.catalog, planned)]);
    await makeVariants(planned, options);
    for (const [node, { variant, reason }] of chosen) {
      if (variant) assign(node, variant);
      else node.mount.reason = reason;
    }
  }
}
