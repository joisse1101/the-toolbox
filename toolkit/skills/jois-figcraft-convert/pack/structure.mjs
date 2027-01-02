// The structure of a screen: the layers that show, with the values an agent builds from. It is made from a list of chosen fields, so
// that comments, hidden layers, ids and the notes of components stay out. It also gathers what the screen is checked with.

import { imagePaints, isShown, shownLayers } from './read.mjs';

const KEPT = ['layout', 'gap', 'crossGap', 'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'mainAlign', 'crossAlign', 'wrap', 'cornerRadius', 'opacity', 'rotation', 'strokeWeight', 'strokeAlign', 'textCase', 'textDecoration'];
// A font drawn at its own line height is about this many times its size, which tells how many lines an "Auto" box holds.
const AUTO_LINE = 1.21;
const LINK_KEYS = new Set(['link', 'url', 'hyperlink', 'docsUrl', 'interactions']);

const round = (n) => Math.round(n * 100) / 100;

// The stored layer and the layers of the main components it was made from, which hold what an instance does not override.
function chainOf(doc, id) {
  const chain = [];
  for (let node = doc.nodes[id]; node && !chain.includes(node); node = doc.nodes[node.source]) chain.push(node);
  return chain;
}

// Every text under a key that holds an address, at any depth: links of a text and of a part of it, and prototype targets.
function linksIn(value, inside = false, found = []) {
  if (typeof value === 'string') {
    if (inside) found.push(value);
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) linksIn(child, inside || LINK_KEYS.has(key), found);
  }
  return found;
}

const paintOf = (paint, names) => {
  if (paint.type === 'image') return { image: names.get(paint.image) };
  if (paint.type === 'solid') return paint.color;
  return paint.type;
};

const paintsOf = (list, names) => (list ?? []).filter((paint) => paint.visible !== false).map((paint) => paintOf(paint, names));

// The binding of a layer to a property of its component, which an instance's layer takes from the layer it was made from.
const boundTo = (doc, id) => chainOf(doc, id).map((node) => node.prop_refs?.characters).find(Boolean);

// The layers of one instance, without those of the instances inside it, whose properties are their own.
const ownLayers = (node) => (node.children ?? []).filter(isShown).flatMap((child) => [child, ...(child.type === 'INSTANCE' ? [] : ownLayers(child))]);

// -> { component: its name, properties: { name: value } }. A text property is given only as a layer that shows has it: the value of
// a hidden one must not be written.
function instanceOf(doc, node) {
  const main = doc.nodes[node.explicit.mainComponent];
  if (!main) return { component: node.explicit.mainComponentName };
  const set = doc.nodes[main.parent]?.type === 'componentSet' ? doc.nodes[main.parent] : null;
  const variants = set ? Object.fromEntries(main.name.split(',').map((pair) => pair.split('=').map((part) => part.trim())).filter((pair) => pair.length === 2)) : {};
  const given = node.explicit.componentProperties ?? {};
  const layers = ownLayers(node);
  const properties = { ...variants };
  for (const [name, { type, default: fallback }] of Object.entries((set ?? main).props ?? {})) {
    const value = given[name] ?? fallback;
    if (type === 'text') {
      const layer = layers.find((child) => boundTo(doc, child.id) === name);
      if (layer) properties[name] = layer.explicit.characters;
    } else if (type === 'boolean') properties[name] = value;
    else if (type === 'instanceSwap') properties[name] = doc.nodes[value]?.name;
    else if (type === 'variant') properties[name] ??= value;
  }
  return { component: (set ?? main).name, ...(Object.keys(properties).length ? { properties } : {}) };
}

function lineCount(explicit, height) {
  const size = explicit.fontSize ?? 12;
  const given = String(explicit.lineHeight ?? 'Auto');
  const line = given.endsWith('%') ? (parseFloat(given) / 100) * size : parseFloat(given) || AUTO_LINE * size;
  return Math.max(1, Math.round(height / line));
}

// -> { structure, links: [every address a visible layer holds], problems: [sentence], expected: what the page is checked against }
export function structureOf({ stem, name, page, doc, context, root, images }) {
  const links = [];
  const variables = {};
  const texts = [];
  const families = new Set();
  const origin = root.derived.absoluteBounds;

  const layer = (node) => {
    const { explicit = {}, derived = {}, tokens = {} } = node;
    const chain = chainOf(doc, node.id);
    links.push(...chain.flatMap((stored) => linksIn({ ...stored, children: undefined })));
    const width = round(derived.width ?? explicit.width ?? derived.absoluteBounds?.width ?? 0);
    const height = round(derived.height ?? explicit.height ?? derived.absoluteBounds?.height ?? 0);
    const out = { name: node.name, type: node.type.toLowerCase(), x: explicit.x, y: explicit.y, width, height };
    if (node.type === 'TEXT') {
      out.text = explicit.characters;
      out.font = { family: explicit.fontFamily, style: explicit.fontStyle, size: explicit.fontSize, lineHeight: explicit.lineHeight, ...(explicit.textAlign === 'left' ? {} : { align: explicit.textAlign }) };
      families.add(explicit.fontFamily);
      for (const run of explicit.styleRuns ?? []) if (run.fontFamily) families.add(run.fontFamily);
      const link = chain.map((stored) => (stored.style ?? stored.kind?.style)?.link).find(Boolean);
      if (link) out.link = link;
      const box = derived.absoluteBounds;
      texts.push({
        text: explicit.characters,
        x: round(box.x - origin.x),
        y: round(box.y - origin.y),
        width: round(box.width),
        height: round(box.height),
        align: explicit.textAlign,
        lines: lineCount(explicit, box.height),
        auto: explicit.textAutoResize === 'widthAndHeight',
        lineHeight: explicit.lineHeight,
        turned: Boolean(explicit.rotation),
      });
    }
    for (const [field, key] of [['fills', 'fill'], ['strokes', 'stroke']]) {
      const paints = paintsOf(explicit[field], images.names);
      if (paints.length) out[key] = paints;
    }
    for (const key of KEPT) if (explicit[key] !== undefined) out[key] = explicit[key];
    if (explicit.effects?.length) out.effects = explicit.effects.filter((effect) => effect.visible !== false);
    if (explicit.sizing) out.sizing = explicit.sizing;
    if (node.type === 'INSTANCE') Object.assign(out, instanceOf(doc, node));
    const bound = {};
    for (const [field, id] of Object.entries(explicit.boundVariables ?? {})) bound[field] = context.variables?.[id]?.name;
    for (const [field, token] of Object.entries(tokens)) bound[field] = token.name;
    for (const id of Object.values(explicit.boundVariables ?? {})) {
      const variable = context.variables?.[id];
      if (variable) variables[variable.name] = { collection: variable.collection, type: variable.type, modes: variable.modes.map(({ mode, resolved }) => ({ mode, value: resolved })) };
    }
    if (Object.keys(bound).length) out.variables = bound;
    const children = (node.children ?? []).filter(isShown).map(layer);
    if (children.length) out.children = children;
    return out;
  };

  const tree = layer(root);
  const missing = (context.fonts ?? []).filter((font) => !font.installed && families.has(font.family)).map((font) => font.family);
  const problems = missing.map((family) => `the font "${family}" is not installed, so the picture and the page show another one`);
  if (context.truncated) problems.push('the screen has more layers than can be read, so a part of it is missing');
  if (shownLayers(root).some((node) => imagePaints(node).some((paint) => !images.names.has(paint.image)))) problems.push('an image of the screen is not held in the file');
  return {
    structure: { screen: stem, frame: name, page, width: tree.width, height: tree.height, variables, layers: tree },
    links,
    problems,
    expected: { width: tree.width, height: tree.height, texts },
  };
}
