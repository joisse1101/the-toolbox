// Ties the values of drawn layers to the variables and styles of the design system (design D11). A value is bound only when the source
// takes it from a token and it is still that token's own in the screen's theme; everything else stays a plain value and is counted.
// Nothing here runs FigCraft.

import { isStroke } from './borders.mjs';

const SAME_PX = 0.5;
const SIDES = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// -> the custom property of the stylesheet that holds a text style: one named as the style, else one whose name ends with it.
function propertyOf(style, css) {
  const names = [...css.matchAll(/(--[\w-]+)\s*:\s*([^;}]*)/g)].filter(([, , value]) => value.includes(`${style.value.fontSize}px`) && /\d\s*\//.test(value)).map(([, name]) => name);
  return names.find((name) => name === `--${style.name}`) ?? names.find((name) => new RegExp(`-${escaped(style.name)}$`).test(name));
}

// -> what the page script and the binding need of the tokens of a converted system. `made` holds the ids of the variables and styles.
export function tableOf(plan, made, collection, css = '') {
  const byName = new Map(plan.variables.map((v) => [v.name, v]));
  const valueIn = (variable, mode, seen = 0) => {
    const value = variable.values[mode];
    return value?.alias && seen < 9 ? valueIn(byName.get(value.alias), mode, seen + 1) : value;
  };
  const tokens = (type) => Object.fromEntries(plan.variables.filter((v) => v.type === type).map((v) => [v.token, { id: made.variables[v.name], values: Object.fromEntries(plan.modes.map((mode) => [mode, valueIn(v, mode)])) }]));
  const effects = Object.fromEntries(plan.effects.map((effect) => {
    const colours = Object.fromEntries(plan.modes.map((mode) => [mode, effect.value.map((shadow, i) => effect.binds.find((b) => b.field === `effects/${i}/color`)?.variable.values[mode] ?? shadow.color)]));
    return [effect.name, { id: made.styles[effect.name], value: effect.value, colours }];
  }));
  const texts = Object.fromEntries(plan.texts.map((t) => [t.name, { id: made.styles[t.name], value: t.value }]));
  const table = { collection, modes: plan.modes, colours: tokens('color'), numbers: tokens('number'), effects, texts };
  table.names = {
    colour: Object.keys(table.colours),
    number: Object.keys(table.numbers),
    shadow: Object.keys(effects),
    text: plan.texts.flatMap((t) => (propertyOf(t, css) ? [[t.name, propertyOf(t, css)]] : [])),
  };
  return table;
}

const walkAll = (nodes, visit) => nodes.forEach((node) => (visit(node), walkAll(node.kids ?? [], visit)));

// -> the theme that most of the colours taken from tokens agree with, and the first one when none does.
export function modeOf(nodes, table, ground) {
  const votes = table.modes.map(() => 0);
  const vote = (name, colour) => table.modes.forEach((mode, i) => table.colours[name]?.values[mode] === colour && (votes[i] += 1));
  if (ground) vote(ground.name, ground.colour);
  walkAll(nodes, ({ token, paint, style }) => {
    if (token?.fill) vote(token.fill, style?.color ?? paint?.fill);
    if (token?.stroke) vote(token.stroke, paint?.border?.colors.find((c, i) => paint.border.widths[i]) ?? paint?.outline?.color);
  });
  return table.modes[votes.indexOf(Math.max(...votes))];
}

export const newCounts = () => ({ bound: 0, plain: 0, equal: {} });

// Counts one value of a layer: bound, or plain with the tokens it equals.
function count(counts, value, bound, tokens, mode) {
  if (value === undefined || value === null) return;
  if (bound) return void (counts.bound += 1);
  counts.plain += 1;
  const equal = Object.entries(tokens).filter(([, token]) => token.values[mode] === value).map(([name]) => name);
  if (!equal.length) return;
  const key = `${typeof value === 'number' ? `${value} px` : value.replace(/ff$/, '')} equals ${equal.join(' or ')}`;
  counts.equal[key] = (counts.equal[key] ?? 0) + 1;
}

const sameShadows = (shadows, effect, mode) => shadows.length === effect.value.length && shadows.every((s, i) => {
  const e = effect.value[i];
  return s.x === e.offset[0] && s.y === e.offset[1] && s.blur === e.radius && s.spread === e.spread && s.color === effect.colours[mode][i];
});

const sameStyle = (style, { value }) => style.size === value.fontSize && style.weight === value.fontWeight && style.family === value.fontFamily
  && Boolean(style.italic) === Boolean(value.fontStyle) && Math.abs((style.letterSpacing ?? 0) - value.letterSpacing) <= 0.1
  && (value.lineHeight === undefined || Math.abs(style.lineHeight - value.lineHeight) <= SAME_PX);

// Writes into each node `bind`: { field: token name } for what its layer can take from a token, and adds its values to `counts`.
export function bindTree(nodes, mode, table, counts) {
  const colourIs = (name, colour) => table.colours[name]?.values[mode] === colour;
  const numberIs = (name, value) => table.numbers[name] !== undefined && Math.abs(table.numbers[name].values[mode] - value) <= SAME_PX;
  walkAll(nodes, (node) => {
    const token = node.token ?? {};
    const bind = {};
    const colour = (field, name, value) => {
      if (value === undefined || value === null) return;
      if (colourIs(name, value)) bind[field] = name;
      count(counts, value, bind[field], table.colours, mode);
    };
    const number = (field, name, value) => {
      if (!value) return;
      if (numberIs(name, value)) bind[field] = name;
      count(counts, value, bind[field], table.numbers, mode);
    };
    if (node.kind === 'text') {
      colour('fill', token.fill, node.style.color);
      const style = table.texts[token.textStyle];
      if (style && sameStyle(node.style, style)) {
        bind.textStyle = token.textStyle;
        counts.bound += 1;
      } else number('fontSize', token.fontSize, node.style.size);
    } else if (node.kind === 'svg') {
      const used = new Set([...node.markup.matchAll(/(?:fill|stroke)="(rgb[^"]*)"/g)].map((m) => m[1]));
      for (const value of used) {
        const [r, g, b, a = 1] = value.match(/[\d.]+/g).map(Number);
        const hex = `#${[r, g, b, a * 255].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
        if (a > 0) count(counts, hex, colourIs(node.drawingColors?.[hex], hex), table.colours, mode);
      }
      if (node.drawingColors) bind.drawing = Object.fromEntries(Object.entries(node.drawingColors).filter(([hex, name]) => colourIs(name, hex)));
    } else if (node.kind === 'box') {
      const { paint } = node;
      if (paint) {
        colour('fill', token.fill, paint.fill);
        const border = paint.border;
        const used = border?.colors.filter((c, i) => border.widths[i]);
        if (used?.length && isStroke(border)) colour('stroke', token.stroke, used[0]);
        // A border drawn as boxes of its own takes its tokens on those boxes: a stroke bound on the box itself would add a border.
        else if (used && (token.sides || token.stroke)) {
          bind.sides = used.map((c, i) => [token.sides?.[i] ?? token.stroke].find((name) => colourIs(name, c)) ?? null);
          used.forEach((c, i) => count(counts, c, bind.sides[i], table.colours, mode));
        }
        if (paint.outline) colour('outline', token.stroke, paint.outline.color);
        if (paint.radius && new Set(paint.radius).size === 1) number('cornerRadius', token.cornerRadius, paint.radius[0]);
        const effect = table.effects[token.effect];
        if (effect && paint.shadows && sameShadows(paint.shadows, effect, mode)) {
          bind.effect = token.effect;
          counts.bound += 1;
        }
      }
      // What a layout holds is checked when the layout is known.
      for (const field of ['gap', ...SIDES]) if (token[field]) bind[field] = token[field];
      number('width', token.width, token.width ? node.w : 0);
      number('height', token.height, token.height ? node.h : 0);
    }
    if (Object.keys(bind).length) node.bind = bind;
  });
}

const layersIn = (doc, id) => (doc.nodes[id]?.children ?? []).flatMap((child) => [child, ...layersIn(doc, child)]);
const paintHex = (paint) => (paint?.color ? `${paint.color.toLowerCase()}${Math.round((paint.opacity ?? 1) * 255).toString(16).padStart(2, '0')}` : null);

// What an automatic layout takes from a token: only where the layout holds the token's own value.
function layoutBinds(record, mode, table) {
  const { bind, pad } = record.node;
  const { layout } = record;
  if (!layout || !bind) return [];
  const value = (name) => table.numbers[name]?.values[mode];
  const same = (name, there) => value(name) !== undefined && Math.abs(value(name) - there) <= SAME_PX;
  const found = same(bind.gap, layout.gap) && layout.gap ? [['gap', bind.gap]] : [];
  SIDES.forEach((field, i) => same(bind[field], layout.padding[i]) && pad && layout.padding[i] && found.push([field, bind[field]]));
  return found;
}

// -> the commands that bind what was placed: `record` is that of a built tree whose layers have their ids, `doc` the placed layers of
// its drawings, `counts` gets what the layouts bind.
export function bindCommands(record, mode, table, doc, counts) {
  const commands = [];
  const bindTo = (id, field, variable) => commands.push({ command: 'variable.bind', params: { ids: [id], field, variable } });
  const visit = (at) => {
    // An instance takes its bindings from its main component.
    if (at.instance) return;
    const { id, node, sideIds, sideOf, drawing } = at;
    for (const [field, name] of Object.entries(node.bind ?? {})) {
      if (field === 'fill' || field === 'stroke') bindTo(id, field, table.colours[name].id);
      else if (['cornerRadius', 'fontSize', 'width', 'height'].includes(field)) bindTo(id, field, table.numbers[name].id);
      else if (field === 'textStyle') commands.unshift({ command: 'style.apply', params: { ids: [id], style: table.texts[name].id } });
      else if (field === 'effect') commands.push({ command: 'style.apply', params: { ids: [id], style: table.effects[name].id } });
    }
    for (const [field, name] of layoutBinds(at, mode, table)) {
      bindTo(id, field, table.numbers[name].id);
      if (counts) counts.bound += 1;
    }
    // Sides of different colours are thin boxes of their own.
    if (node.bind?.outline && sideIds) sideIds.forEach((side, i) => sideOf[i].of === 'outline' && bindTo(side, 'stroke', table.colours[node.bind.outline].id));
    if (node.bind?.sides && sideIds) sideIds.forEach((side, i) => {
      const name = node.bind.sides[sideOf[i].of];
      if (name) bindTo(side, sideOf[i].field, table.colours[name].id);
    });
    if (drawing && node.bind?.drawing) {
      for (const layer of layersIn(doc, id)) {
        for (const [field, paints] of [['fill', doc.nodes[layer].fills], ['stroke', doc.nodes[layer].strokes]]) {
          const name = node.bind.drawing[paintHex(paints?.[0])];
          if (name) bindTo(layer, field, table.colours[name].id);
        }
      }
    }
    at.children.forEach(visit);
  };
  visit(record);
  return commands;
}
