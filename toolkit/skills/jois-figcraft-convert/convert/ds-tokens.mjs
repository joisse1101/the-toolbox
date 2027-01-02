// Turns the tokens of a design system into FigCraft variables, one mode for each theme, and into styles for what a variable cannot
// hold (design D10). A token whose whole value is `{name}` refers to that token. Nothing here runs FigCraft.

import { parseColor, parseLength, parseShadows } from './css-values.mjs';

const REFERENCE = /^\{([^{}]+)\}$/;
const NOT_GROUPS = ['name', 'version', 'meta', 'type'];

export const familyList = (value) => String(value).split(',').map((name) => name.trim().replace(/^["']|["']$/g, ''));
const firstFamily = (list) => familyList(list)[0];

// Every token that is not a text style: those of each group, and the font families.
function entriesOf(tokens) {
  const groups = Object.entries(tokens).filter(([key, group]) => !NOT_GROUPS.includes(key) && Array.isArray(group?.tokens));
  const entries = groups.flatMap(([group, { tokens: list }]) => list.map((token) => ({ group, name: token.name, value: token.value, usage: token.usage })));
  for (const [name, list] of Object.entries(tokens.type?.families ?? {})) entries.push({ group: 'fontFamily', name, value: list, family: true });
  return entries;
}

export const textStylesOf = (tokens) => (tokens.type?.groups ?? []).flatMap((group) => (group.styles ?? []).map((style) => ({ ...style, group: group.name, family: style.family || group.family })));

export const familyListsOf = (tokens) => [...Object.values(tokens.type?.families ?? {}), ...textStylesOf(tokens).map((s) => s.family).filter((f) => f && !tokens.type?.families?.[f])];

function themesOf(tokens, drawn) {
  const themes = tokens.color?.themes?.length ? tokens.color.themes : [{ id: 'default', name: 'Default' }];
  const byName = new Map((tokens.color?.tokens ?? []).map((token) => [token.name, token.value]));
  const valueOf = (name, theme, seen = 0) => {
    const value = byName.get(name);
    const text = value !== null && typeof value === 'object' ? (value[theme.id] ?? value[theme.name]) : value;
    const other = REFERENCE.exec(String(text))?.[1];
    return other && seen < 9 ? valueOf(other, theme, seen + 1) : parseColor(text ?? '');
  };
  const agreeing = themes.map((theme) => Object.entries(drawn).filter(([name, colour]) => colour && valueOf(name, theme) === colour).length);
  const best = agreeing.indexOf(Math.max(...agreeing));
  return [themes[best], ...themes.filter((theme, i) => i !== best)];
}

// -> { modes, variables: [{ name, type, values: { mode: value | { alias } }, resolved }], effects: [{ name, value, binds }],
// texts: [{ name, value }], unmatched: [{ name, reason }], sources: [names] }. `familyOf(list)` is the family the browser draws.
// `drawn` is { name: colour } as the browser shows it: the theme that agrees with most of it comes first, because the first mode is the
// one a file shows.
export function planTokens(tokens, familyOf = firstFamily, drawn = {}) {
  const themes = themesOf(tokens, drawn);
  const modes = themes.map((theme) => theme.name ?? theme.id);
  const entries = entriesOf(tokens);
  // Two groups may use one name; the later token then carries its group in its name.
  const taken = new Set();
  for (const entry of entries) {
    entry.as = taken.has(entry.name) ? `${entry.group}/${entry.name}` : entry.name;
    taken.add(entry.as);
  }
  const byName = new Map();
  for (const entry of entries) if (!byName.has(entry.name)) byName.set(entry.name, entry);

  const raw = (entry, i) => {
    const { value } = entry;
    if (value === null || typeof value !== 'object') return value;
    return value[themes[i].id] ?? value[themes[i].name] ?? Object.values(value)[0];
  };
  // The text of a token in one theme with every reference in it written out, or null for a reference that leads nowhere.
  const written = (entry, i, seen = new Set()) => {
    if (seen.has(entry)) return null;
    let broken = false;
    const text = String(raw(entry, i)).replace(/\{([^{}]+)\}/g, (all, name) => {
      const other = byName.get(name);
      const found = other ? written(other, i, new Set([...seen, entry])) : null;
      if (found === null) broken = true;
      return found;
    });
    return broken ? null : text;
  };
  const kindOf = (entry) => {
    const values = modes.map((mode, i) => written(entry, i));
    if (values.includes(null)) return { reason: 'it refers to a token that does not exist or to itself' };
    if (entry.family) return { type: 'string', values: values.map((list) => familyOf(list)) };
    if (entry.group !== 'shadow') {
      const colors = values.map(parseColor);
      if (!colors.includes(null)) return { type: 'color', values: colors };
      const lengths = values.map(parseLength);
      if (!lengths.includes(null)) return { type: 'number', values: lengths };
      if (/font|family/i.test(entry.group)) return { type: 'string', values: values.map((list) => familyOf(list)) };
    }
    const shadows = values.map(parseShadows);
    if (!shadows.includes(null)) return { type: 'shadow', values: shadows };
    return { reason: `its value "${values[0]}" is no colour, size, font or shadow` };
  };

  const plan = { modes, variables: [], effects: [], texts: [], unmatched: [], sources: [] };
  for (const entry of entries) entry.kind = kindOf(entry);
  for (const entry of entries) {
    plan.sources.push(entry.as);
    const { type, values, reason } = entry.kind;
    if (reason) plan.unmatched.push({ name: entry.as, reason });
    else if (type === 'shadow') plan.effects.push(effectStyle(entry, values, modes));
    else {
      const byMode = modes.map((mode, i) => {
        const other = byName.get(REFERENCE.exec(String(raw(entry, i)))?.[1]);
        return [mode, other && other.kind.type === type ? { alias: other.as } : values[i]];
      });
      plan.variables.push({ name: entry.as, token: entry.name, type, values: Object.fromEntries(byMode), resolved: values[0], description: entry.usage });
    }
  }
  plan.variables = inOrder(plan.variables);
  for (const style of textStylesOf(tokens)) addTextStyle(plan, style, tokens, familyOf);
  return plan;
}

// A style has no modes. Colours that differ between the themes are bound to variables of their own, which have them.
function effectStyle(entry, values, modes) {
  const [value] = values;
  const effect = { name: entry.as, value, binds: [] };
  const sameShape = values.every((v) => v.length === value.length && v.every((e, i) => ['type', 'radius', 'spread'].every((key) => e[key] === value[i][key]) && String(e.offset) === String(value[i].offset)));
  value.forEach((shadow, i) => {
    if (values.every((v) => v[i]?.color === shadow.color) || !sameShape) return;
    const name = `${entry.as}/colour${value.length > 1 ? ` ${i + 1}` : ''}`;
    effect.binds.push({ field: `effects/${i}/color`, variable: { name, type: 'color', values: Object.fromEntries(modes.map((mode, m) => [mode, values[m][i].color])) } });
  });
  if (!sameShape) effect.note = `the shadow ${entry.as} differs between themes in more than colour, so only that of ${modes[0]} is kept`;
  return effect;
}

// A variable that refers to another has to be made after it.
function inOrder(variables) {
  const byName = new Map(variables.map((v) => [v.name, v]));
  const ordered = [];
  const seen = new Set();
  const add = (variable) => {
    if (seen.has(variable)) return;
    seen.add(variable);
    for (const value of Object.values(variable.values)) if (value?.alias) add(byName.get(value.alias));
    ordered.push(variable);
  };
  variables.forEach(add);
  return ordered;
}

function addTextStyle(plan, style, tokens, familyOf) {
  const name = plan.sources.includes(style.name) ? `${style.group}/${style.name}` : style.name;
  plan.sources.push(name);
  const size = parseLength(style.fontSize);
  if (size === null) return plan.unmatched.push({ name, reason: `its font size "${style.fontSize}" is no length` });
  const line = String(style.lineHeight ?? '');
  // A line height without a unit is a multiple of the font size.
  const lineHeight = /^\d*\.?\d+$/.test(line) ? Math.round(Number(line) * size * 100) / 100 : parseLength(line);
  const spacing = String(style.letterSpacing ?? '0');
  const letterSpacing = spacing.endsWith('em') && !spacing.endsWith('rem') ? parseFloat(spacing) * size : (parseLength(spacing) ?? 0);
  const value = { fontFamily: familyOf(tokens.type.families?.[style.family] ?? style.family ?? 'sans-serif'), fontSize: size, fontWeight: Number(style.fontWeight ?? 400), letterSpacing };
  if (lineHeight !== null) value.lineHeight = lineHeight;
  if (style.fontStyle && style.fontStyle !== 'normal') value.fontStyle = 'Italic';
  plan.texts.push({ name, value });
}

// -> the commands that make the variables and styles of a plan, in a collection of the system's name. `ids(results)` then gives
// { variables: { name: id }, styles: { name: id } }.
export function tokenCommands(plan, collection) {
  const extra = plan.effects.flatMap((effect) => effect.binds.map((bind) => bind.variable));
  const variables = [...plan.variables, ...extra];
  const commands = variables.length ? [{ command: 'variable.createCollection', params: { name: collection, modes: plan.modes } }] : [];
  const first = commands.length;
  for (const { name, type, values, description } of variables) {
    commands.push({ command: 'variable.create', params: { collection, name, type, values, ...(description ? { description } : {}) } });
  }
  const styles = [...plan.effects.map((e) => ({ type: 'effect', name: e.name, value: e.value })), ...plan.texts.map((t) => ({ type: 'text', name: t.name, value: t.value }))];
  const styled = commands.length;
  for (const params of styles) commands.push({ command: 'style.create', params });
  for (const effect of plan.effects) {
    for (const { field, variable } of effect.binds) commands.push({ command: 'style.bind', params: { style: effect.name, field, variable: variable.name } });
  }
  const ids = (results) => ({
    variables: Object.fromEntries(variables.map((v, i) => [v.name, results[first + i].id])),
    styles: Object.fromEntries(styles.map((s, i) => [s.name, results[styled + i].id])),
  });
  return { commands, ids };
}
