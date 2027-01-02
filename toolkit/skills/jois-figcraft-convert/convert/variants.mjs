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
import { fits, follow, keyOf, move, rootOf, slotsOf, textOf } from './look.mjs';

// The most looks of one component; a use of a further one stays plain layers.
export const MOST_VARIANTS = 100;
const GAP = 40;
const ROW = 1600;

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
  follow(variant.tree, root);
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

// Whether a tree holds other components, told by what drew its layers.
export const holdsComponents = (node) => (node.kids ?? []).some((kid) => Boolean(kid.mount) || holdsComponents(kid));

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
  const holds = holdsComponents(root);
  const tree = structuredClone(root);
  delete tree.mount;
  delete tree.use;
  move(tree, tree.x, tree.y);
  const variant = { added: true, holds, component, key, tree, settings, name: uniqueName(node, group), texts: [], uses: [] };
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

// Puts the new variants of each component under its name, all components together: alone while it has one, as a set of variants after that. Where
// they lie inside the set is left to the end (see tidy.mjs).
async function group({ cli, work, file, catalog }, wanted) {
  const commands = [];
  const sets = [];
  for (const component of new Set(wanted.map((v) => v.component))) {
    const entry = catalog.components[component];
    const added = wanted.filter((v) => v.component === component);
    const rename = (variant) => ({ command: 'node.set', params: { ids: [variant.id], name: `Variant=${variant.name}` } });
    if (entry.set) commands.push(...added.flatMap((v) => [rename(v), { command: 'node.reparent', params: { ids: [v.id], parent: entry.id } }]));
    else if (entry.variants.length === 1) entry.id = entry.variants[0].id;
    else {
      commands.push(...entry.variants.map(rename), { command: 'component.combineVariants', params: { ids: entry.variants.map((v) => v.id) } });
      sets.push({ entry, component, at: commands.length - 1 });
    }
  }
  if (!commands.length) return;
  const results = await runScript({ cli, work, commands, input: file, output: file });
  for (const { entry, at } of sets) Object.assign(entry, { id: results[at].id, set: true });
  // The new sets are named in a second run, because their ids come from the first.
  const names = sets.map(({ entry, component }) => ({ command: 'node.set', params: { ids: [entry.id], name: component } }));
  if (names.length) await runScript({ cli, work, commands: names, input: file, output: file });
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
  const { builds, doc, reorder } = await placeLinked({ cli, work, items, input: file, output: next });
  const commands = [...reorder];
  wanted.forEach((variant, i) => {
    variant.id = builds[i].record.id;
    commands.push(...bindCommands(builds[i].record, table.modes[0], table, doc), ...propertyCommands(variant, builds[i]));
  });
  if (commands.length) await runScript({ cli, work, commands, input: next, output: next });
  fs.renameSync(next, file);
  await group(options, wanted);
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
