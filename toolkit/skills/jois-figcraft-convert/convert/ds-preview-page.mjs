// The page script of a component preview (design D10): splits it into its examples and walks each one as the screen walk does. A second
// walk with each colour token set to a colour of its own shows which colours of the first one come from a token.

/* global document, getComputedStyle, Node */

/* global walk, nameOf, colorOf */

import { walkSource } from './walk-page.mjs';

// The elements a part shows: none that the browser does not draw.
function shownChildren(element) {
  return [...element.children].filter((child) => {
    if (['script', 'style', 'template', 'link', 'meta', 'fc-pseudo'].includes(child.localName)) return false;
    const style = getComputedStyle(child);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const r = child.getBoundingClientRect();
    return style.display === 'contents' || (r.width > 0 && r.height > 0) || shownChildren(child).length > 0;
  });
}

// An example is a direct part of a row or stack. -> the parts of an element, which is the element itself when it is no row or stack.
function partsOf(element, found) {
  const children = shownChildren(element);
  const text = [...element.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim());
  if (!children.length || text) return [element];
  const names = typeof element.className === 'string' ? element.className.split(/\s+/) : [];
  const style = getComputedStyle(element);
  const bare = style.backgroundImage === 'none' && !colorOf(style.backgroundColor) && parseFloat(style.borderTopWidth) === 0 && style.boxShadow === 'none';
  const wrapper = ['body', 'main', 'div', 'section', 'span'].includes(element.localName) && !element.hasAttribute('role');
  const group = wrapper && names.some((name) => /(^|-)demo(-|$)/i.test(name) || (bare && /(^|-)(row|stack|grid)\d*(-|$)/i.test(name)));
  if (group) {
    found.split = true;
    return children.filter((child) => !/(^|-)cap(tion)?(-|$)/i.test(child.className)).flatMap((child) => partsOf(child, found));
  }
  // What only holds one thing is looked through: the page, the place a script draws into, and a bare frame around it.
  const mount = element.localName === 'body' || (element.parentElement === document.body && element.id);
  const shell = mount || (wrapper && bare && (!names.join('') || names.some((name) => /(^|-)frame(-|$)/i.test(name))));
  return shell && children.length === 1 ? partsOf(children[0], found) : [element];
}

// The box of an element with what sticks out of it, in whole pixels.
function extentOf(element) {
  const rects = [];
  const visit = (at) => {
    const r = at.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && at !== document.body) rects.push(r);
    if (at === document.body || getComputedStyle(at).overflow === 'visible') for (const child of shownChildren(at)) visit(child);
  };
  visit(element);
  if (!rects.length) rects.push(element.getBoundingClientRect());
  const x = Math.max(0, Math.floor(Math.min(...rects.map((r) => r.left))));
  const y = Math.max(0, Math.floor(Math.min(...rects.map((r) => r.top))));
  return { x, y, w: Math.ceil(Math.max(...rects.map((r) => r.right))) - x, h: Math.ceil(Math.max(...rects.map((r) => r.bottom))) - y };
}

// The component of the design system that drew an element, with its plain settings, as React keeps them. -> { component, settings }
function mountOf(element, library, wanted) {
  const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'));
  const components = Object.entries(library ?? {});
  const found = [];
  for (let fiber = key && element[key].return; fiber && typeof fiber.type !== 'string'; fiber = fiber.return) {
    const name = components.find(([, type]) => type === fiber.type)?.[0];
    if (name) found.push({ component: name, settings: Object.fromEntries(Object.entries(fiber.memoizedProps ?? {}).filter(([key, value]) => key !== 'children' && ['string', 'number', 'boolean'].includes(typeof value))) });
  }
  return found.find((f) => f.component === wanted) ?? found.at(-1) ?? { component: null, settings: {} };
}

function describe(element, library, wanted) {
  const words = (element.innerText ?? element.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    ...mountOf(element, library, wanted),
    tag: element.localName,
    classes: typeof element.className === 'string' ? element.className.split(/\s+/).filter(Boolean) : [],
    disabled: element.matches(':disabled, [aria-disabled="true"]'),
    label: element.getAttribute('aria-label') ?? words.slice(0, 30).trim(),
  };
}

// The tree of one example, with the element's own box as its outer box.
function treeOf(element, box, context) {
  const nodes = walk(element, context);
  // The box is in whole pixels, so the element's own box is up to 2 px smaller than it.
  const same = (n) => ['x', 'y', 'w', 'h'].every((key) => Math.abs(n[key] - box[key]) <= 2);
  if (nodes.length === 1 && nodes[0].kind === 'box' && same(nodes[0])) return { ...nodes[0], ...box };
  return { kind: 'box', name: nameOf(element), ...box, kids: nodes.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)) };
}

// Notes in `plain` the token of each colour that differs in `marked`, the walk of the same page with the colours of the tokens changed.
function markTokens(plain, marked, tokenOf) {
  const bind = (key, value) => {
    const token = tokenOf[value];
    if (token) (plain.bound ??= {})[key] = token;
  };
  if (plain.kind === 'text') bind('fill', marked.style.color);
  if (plain.kind === 'svg') {
    const colours = (markup) => markup.match(/rgba?\([^)]*\)/g) ?? [];
    const changed = colours(marked.markup);
    colours(plain.markup).forEach((colour, i) => {
      const token = tokenOf[colorOf(changed[i])];
      if (token) (plain.drawingColors ??= {})[colorOf(colour)] = token;
    });
  }
  if (plain.paint && marked.paint) {
    bind('fill', marked.paint.fill);
    const { border, outline } = marked.paint;
    if (outline) bind('stroke', outline.color);
    if (border) {
      const used = border.colors.filter((colour, i) => border.widths[i]);
      if (new Set(used).size === 1) bind('stroke', used[0]);
      else if (used.some((colour) => tokenOf[colour])) (plain.bound ??= {}).sides = used.map((colour) => tokenOf[colour] ?? null);
    }
  }
  (plain.kids ?? []).forEach((kid, i) => marked.kids?.[i]?.kind === kid.kind && markTokens(kid, marked.kids[i], tokenOf));
}

// -> the source of a function that finds the examples and marks them, and returns their boxes and descriptions.
export const splitScript = (namespace, component) => `() => {
  ${walkSource()}
  ${[shownChildren, partsOf, extentOf, mountOf, describe].map(String).join('\n')}
  const found = { split: false };
  let parts = partsOf(document.body, found);
  parts = parts.filter((part) => part !== document.body || shownChildren(part).length);
  const library = window[${JSON.stringify(namespace)}];
  return {
    whole: parts.length === 1 && parts[0] === document.body && shownChildren(document.body).length > 1,
    examples: parts.map((part, i) => {
      part.setAttribute('data-fc-example', i);
      return { box: extentOf(part), ...describe(part, library, ${JSON.stringify(component)}) };
    }),
  };
}`;

// -> the source of a function that walks the marked examples. `colours` are the names of the colour tokens and `families` the font lists
// to resolve.
export const walkExamplesScript = () => `({ colours, families, boxes }) => {
  ${walkSource()}
  ${[treeOf, markTokens].map(String).join('\n')}
  materialize();
  const missing = new Set();
  const dropped = new Set();
  const walkAll = () => boxes.map((box, i) => {
    const screen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    const element = document.querySelector('[data-fc-example="' + i + '"]') ?? document.body;
    return treeOf(element, box, { screen, clip: screen, rank: 0, link: null, missing, dropped });
  });
  const trees = walkAll();
  // What each colour token holds here tells which theme the preview is drawn in.
  const root = getComputedStyle(document.documentElement);
  const drawn = Object.fromEntries(colours.map((name) => [name, colorOf(root.getPropertyValue('--' + name).trim() || 'none')]));
  const fonts = families.map((list) => familyOf(list, new Set()));
  const background = colorOf(getComputedStyle(document.body).backgroundColor) ?? colorOf(getComputedStyle(document.documentElement).backgroundColor) ?? '#ffffffff';
  const hex = (i) => '#03' + i.toString(16).padStart(4, '0') + 'ff';
  const sheet = document.createElement('style');
  sheet.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; } :root, [data-theme] {'
    + colours.map((name, i) => '--' + name + ': rgb(3, ' + (i >> 8) + ', ' + (i & 255) + ') !important;').join('') + '}';
  document.head.append(sheet);
  const marked = walkAll();
  sheet.remove();
  const tokenOf = Object.fromEntries(colours.map((name, i) => [hex(i), name]));
  trees.forEach((tree, i) => markTokens(tree, marked[i], tokenOf));
  return { trees, drawn, fonts, background, missing: [...missing], dropped: [...dropped], origin: location.origin };
}`;
