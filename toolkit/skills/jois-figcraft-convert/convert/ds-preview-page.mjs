// The page script of a component preview (design D10): finds its examples and walks each one as the screen walk does. The examples of
// a component that the system's script draws are what it drew; those of any other are the parts of the preview.

/* global document, getComputedStyle, Node */

/* global walk, nameOf, colorOf, inPaintOrder */

import { walkSource } from './walk-page.mjs';

// Whether the browser draws an element, or something in it.
function shows(element) {
  if (['script', 'style', 'template', 'link', 'meta', 'fc-pseudo'].includes(element.localName)) return false;
  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const r = element.getBoundingClientRect();
  return style.display === 'contents' || (r.width > 0 && r.height > 0) || shownChildren(element).length > 0;
}

// The elements a part shows: none that the browser does not draw.
function shownChildren(element) {
  return [...element.children].filter(shows);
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

// The elements of an example that carry the component's own name as a class, `empty-state` for `EmptyState`, the example's own among
// them. When no element carries the name alone, those that carry it after a first word, `mk-empty-state`, are given with that word as
// `prefix`. They tell which element of a component that is only classes is the one that makes it that component.
function namedIn(element, wanted) {
  const name = String(wanted).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const all = [element, ...element.querySelectorAll('*')];
  const carrying = (fits) => all.flatMap((at) => {
    const own = [...at.classList].find(fits);
    return own ? [{ tag: at.localName, classes: [...at.classList], root: at === element, name: own, ...(own === name ? {} : { prefix: own.slice(0, own.indexOf('-')) }) }] : [];
  });
  const alone = carrying((own) => own === name);
  return alone.length ? alone : carrying((own) => own.slice(own.indexOf('-') + 1) === name);
}

// What the wanted component drew, wherever it stands in the preview, as React keeps it: for each of its mounts the outermost elements,
// which are several when it draws siblings. What was handed to it as children and passed on as it is, it did not draw. A mount inside another of the same component is part of that one. A mount inside another
// component of the system, `names`, counts only when none stands on its own. -> [[element]] in the order of the page
function drawnParts(library, names, wanted) {
  const type = library?.[wanted];
  if (!window.React || !type) return [];
  const others = names.map((name) => library[name]).filter((other) => other && other !== type);
  const is = (fiber, what) => fiber.type === what || fiber.elementType === what;
  const mounts = new Map();
  for (const element of document.body.querySelectorAll('*')) {
    if (!shows(element)) continue;
    const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'));
    let own = null;
    const below = key ? [element[key]] : [];
    let passed = null;
    for (let fiber = key && element[key].return; fiber && typeof fiber.type !== 'string'; fiber = fiber.return) {
      if (is(fiber, type)) [own, passed] = [fiber, [...below]];
      below.push(fiber);
    }
    if (!own) continue;
    const handed = [own.memoizedProps?.children].flat(Infinity).map((child) => child?.props).filter(Boolean);
    if (passed.some((fiber) => handed.includes(fiber.memoizedProps))) continue;
    let within = false;
    let again = false;
    for (let fiber = own.return; fiber; fiber = fiber.return) {
      again ||= is(fiber, type);
      within ||= others.some((other) => is(fiber, other));
    }
    if (again) continue;
    const mount = mounts.has(own.alternate) ? own.alternate : own;
    if (!mounts.has(mount)) mounts.set(mount, { within, elements: [] });
    mounts.get(mount).elements.push(element);
  }
  const all = [...mounts.values()];
  const alone = all.filter((mount) => !mount.within);
  return (alone.length ? alone : all).map((mount) => mount.elements);
}

// The box around the boxes of some elements.
function extentOfAll(elements) {
  const boxes = elements.map(extentOf);
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return { x, y, w: Math.max(...boxes.map((box) => box.x + box.w)) - x, h: Math.max(...boxes.map((box) => box.y + box.h)) - y };
}

function describe(element, library, wanted) {
  const words = (element.innerText ?? element.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    ...mountOf(element, library, wanted),
    tag: element.localName,
    classes: typeof element.className === 'string' ? element.className.split(/\s+/).filter(Boolean) : [],
    disabled: element.matches(':disabled, [aria-disabled="true"]'),
    label: element.getAttribute('aria-label') ?? words.slice(0, 30).trim(),
    named: namedIn(element, wanted),
  };
}

// The tree of one example, with the box of its element, or of its several elements, as its outer box.
function treeOf(elements, box, context) {
  const nodes = elements.flatMap((element) => walk(element, context));
  // The box is in whole pixels, so the element's own box is up to 2 px smaller than it.
  const same = (n) => ['x', 'y', 'w', 'h'].every((key) => Math.abs(n[key] - box[key]) <= 2);
  if (nodes.length === 1 && nodes[0].kind === 'box' && same(nodes[0])) return { ...nodes[0], ...box };
  return { kind: 'box', name: nameOf(elements[0]), ...box, kids: inPaintOrder(nodes.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))) };
}

// -> the source of a function that finds the examples and marks them, and returns their boxes and descriptions, and in `library` the
// components that the system's script draws with React, and in `words` every class name that the preview uses.
export const splitScript = (namespace, component, names = []) => `() => {
  ${walkSource()}
  ${[shows, shownChildren, partsOf, extentOf, mountOf, namedIn, drawnParts, extentOfAll, describe].map(String).join('\n')}
  const library = window[${JSON.stringify(namespace)}];
  let parts = drawnParts(library, ${JSON.stringify(names)}, ${JSON.stringify(component)});
  if (!parts.length) {
    parts = partsOf(document.body, {})
      .filter((part) => part !== document.body || shownChildren(part).length)
      .map((part) => [part]);
  }
  return {
    whole: parts.length === 1 && parts[0][0] === document.body && shownChildren(document.body).length > 1,
    words: [...new Set([...document.querySelectorAll('[class]')].flatMap((at) => [...at.classList]))],
    library: window.React ? Object.keys(library ?? {}).filter((name) => ['function', 'object'].includes(typeof library[name])) : [],
    examples: parts.map((elements, i) => {
      elements.forEach((element) => element.setAttribute('data-fc-example', i));
      const said = describe(elements[0], library, ${JSON.stringify(component)});
      return { box: extentOfAll(elements), ...said };
    }),
  };
}`;

// -> the source of a function that walks the marked examples. `colours` are the names of the colour tokens, `families` the font lists to
// resolve, `mounts` and `tokens` what the walk needs to know the uses of components and of tokens (see walk-mounts and walk-tokens).
export const walkExamplesScript = () => `({ colours, families, boxes, mounts, tokens }) => {
  ${walkSource()}
  ${[treeOf].map(String).join('\n')}
  materialize();
  const missing = new Set();
  const dropped = new Set();
  const elements = [];
  const mountOf = mounts && mountFinder(mounts);
  const trees = boxes.map((box, i) => {
    const screen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    const marked = [...document.querySelectorAll('[data-fc-example="' + i + '"]')];
    return treeOf(marked.length ? marked : [document.body], box, { screen, clip: screen, rank: 0, link: null, missing, dropped, elements, mountOf });
  });
  // What each colour token holds here tells which theme the preview is drawn in.
  const root = getComputedStyle(document.documentElement);
  const drawn = Object.fromEntries(colours.map((name) => [name, colorOf(root.getPropertyValue('--' + name).trim() || 'none')]));
  const fonts = families.map((list) => familyOf(list, new Set()));
  const background = colorOf(getComputedStyle(document.body).backgroundColor) ?? colorOf(getComputedStyle(document.documentElement).backgroundColor) ?? '#ffffffff';
  if (tokens) markTokens(trees, elements, tokens);
  return { trees, drawn, fonts, background, missing: [...missing], dropped: [...dropped], origin: location.origin };
}`;
