// Part of the page script: which token each value of a drawn tree comes from. The browser's computed value alone does not tell it, so
// every token gets a value of its own, on every element, and what then shows that value took it from the token, however the style rules
// and inheritance led there. The page is put back afterwards. See walk-paint.mjs for how it runs.

/* global document, getComputedStyle, colorOf, shadowsOf, drawingOf */

// A shade made from a token, such as calc(), shows another value than the marker and so stays plain.
const COLOR_MARK = (i) => `rgb(3, ${i >> 8}, ${i & 255})`;
export const COLOR_MARK_SOURCE = String(COLOR_MARK);

// `names` is { colour: [token], number: [token], shadow: [token], text: [[token, its custom property]] }.
export function markSheet(names) {
  const set = [
    ...names.colour.map((name, i) => `--${name}: ${COLOR_MARK(i)}`),
    ...names.number.map((name, i) => `--${name}: ${7000 + i}px`),
    ...names.shadow.map((name, i) => `--${name}: 0px 0px 0px ${7000 + i}px rgb(3, 0, 0)`),
    ...names.text.map(([, property], i) => `${property}: 400 ${9000 + i}px/${9000 + i}px serif`),
  ];
  const sheet = document.createElement('style');
  sheet.textContent = `*, *::before, *::after { transition: none !important; animation: none !important; ${set.map((line) => `${line} !important;`).join(' ')} }`;
  return sheet;
}

// Notes on each node of the trees `token`: { field: token name }. `elements` are those the nodes' `ref` points into.
export function markTokens(trees, elements, names) {
  const colours = Object.fromEntries(names.colour.map((name, i) => [`#03${i.toString(16).padStart(4, '0')}ff`, name]));
  const sheet = markSheet(names);
  // -> the drawings before the tokens change, to tell which of their colours did.
  const nodes = [];
  const visit = (node) => {
    if (node.ref !== undefined) nodes.push(node);
    for (const kid of node.kids ?? []) visit(kid);
  };
  trees.forEach(visit);
  document.head.append(sheet);
  const at = (list, value) => (/^\d+px$/.test(value) ? list[parseInt(value, 10) - 7000] : undefined);
  const colourOf = (value) => colours[colorOf(value)];
  for (const node of nodes) {
    const element = elements[node.ref];
    const style = element.fcHost ? getComputedStyle(element.fcHost, `::${element.fcSide}`) : getComputedStyle(element);
    const token = {};
    const take = (field, name) => name !== undefined && (token[field] = name);
    if (node.kind === 'text') {
      take('fill', colourOf(style.color));
      const size = parseInt(style.fontSize, 10);
      take('textStyle', names.text[size - 9000]?.[0]);
      take('fontSize', at(names.number, style.fontSize));
    } else if (node.kind === 'svg') {
      const found = (markup) => markup.match(/rgba?\([^)]*\)/g) ?? [];
      const marked = found(drawingOf(element, node).markup);
      found(node.markup).forEach((colour, i) => {
        const name = colourOf(marked[i]);
        if (name) (node.drawingColors ??= {})[colorOf(colour)] = name;
      });
    } else if (node.kind === 'box') {
      if (node.paint) {
        take('fill', colourOf(style.backgroundColor));
        const sides = ['Top', 'Right', 'Bottom', 'Left'];
        const border = node.paint.border;
        if (border) {
          const marked = sides.map((side) => colourOf(style[`border${side}Color`]));
          const used = marked.filter((name, i) => border.widths[i]);
          if (new Set(border.colors.filter((colour, i) => border.widths[i])).size === 1) take('stroke', used[0]);
          else if (used.some(Boolean)) token.sides = used.map((name) => name ?? null);
        }
        if (node.paint.outline) take('stroke', colourOf(style.outlineColor));
        take('cornerRadius', at(names.number, style.borderTopLeftRadius));
        const shadow = node.paint.shadows && shadowsOf(style.boxShadow)[0];
        if (shadow) take('effect', names.shadow[shadow.spread - 7000]);
      }
      take('gap', at(names.number, style.flexDirection.startsWith('column') ? style.rowGap : style.columnGap));
      take('paddingTop', at(names.number, style.paddingTop));
      take('paddingRight', at(names.number, style.paddingRight));
      take('paddingBottom', at(names.number, style.paddingBottom));
      take('paddingLeft', at(names.number, style.paddingLeft));
      take('width', at(names.number, style.width));
      take('height', at(names.number, style.height));
    }
    if (Object.keys(token).length) node.token = token;
  }
  sheet.remove();
  for (const node of nodes) delete node.ref;
}
