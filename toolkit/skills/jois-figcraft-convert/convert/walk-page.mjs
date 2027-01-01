// The page script: walks a drawn screen and returns its tree of boxes, text lines, images, drawings and links, in page pixels. It is
// made of the functions of the walk files as source text, so that it can be run by the browser tool.

/* global window, document, getComputedStyle, location, Node, XMLSerializer */

/* global linesDrawn, decorationOf, shorteningOf, colorOf, paintOf, radiusOf, textStyleOf, linesOf, textNodes, materialize, fieldText, controlMarks, controlExpected, markerOf, fadesOf, fadeLayers, mountFinder, markTokens */

import * as details from './walk-details.mjs';
import * as controls from './walk-controls.mjs';
import * as paints from './walk-paint.mjs';
import * as texts from './walk-text.mjs';
import * as mounts from './walk-mounts.mjs';
import * as tokens from './walk-tokens.mjs';

// The number under which an element is kept until the tokens of its node are read.
function refOf(element, context) {
  if (!context.elements) return undefined;
  if (context.elements[element.fcRef] !== element) element.fcRef = context.elements.push(element) - 1;
  return element.fcRef;
}

// The box that holds every one of the nodes.
function around(nodes) {
  const x = Math.min(...nodes.map((n) => n.x));
  const y = Math.min(...nodes.map((n) => n.y));
  return { x, y, w: Math.max(...nodes.map((n) => n.x + n.w)) - x, h: Math.max(...nodes.map((n) => n.y + n.h)) - y };
}

function boxOf(element) {
  const r = element.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

function nameOf(element) {
  const given = element.getAttribute('aria-label') ?? (typeof element.className === 'string' ? element.className.split(/\s+/)[0] : '');
  return (given || element.localName).slice(0, 60);
}

// The box that a node and all that it holds reach, which can be more than its own, as with a panel that hangs out of its button.
function reachOf(node) {
  return node.kids?.length ? around([node, ...node.kids.map(reachOf)]) : node;
}

const overlapping = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;

// Whether a node lies over a later one, which a row or column, drawing its layers in their order, cannot show.
export function coversLater(nodes) {
  return nodes.some((node, i) => nodes.slice(i + 1).some((later) => (node.rank ?? 0) > (later.rank ?? 0) && overlapping(reachOf(node), reachOf(later))));
}

// The rank a box is drawn at: that of what hangs out of it, unless the box holds the ranks of its content to itself.
export function liftedRank(rank, box, nodes) {
  const out = (r) => r.x < box.x - 1 || r.y < box.y - 1 || r.x + r.w > box.x + box.w + 1 || r.y + r.h > box.y + box.h + 1;
  return Math.max(rank, ...nodes.filter((node) => out(reachOf(node))).map((node) => node.rank ?? 0));
}

// A drawing with the styles of the page written into it, so that it looks the same on its own.
function drawingOf(svg, box) {
  const copy = svg.cloneNode(true);
  const from = [svg, ...svg.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  const properties = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'fill-rule', 'opacity', 'fill-opacity', 'stroke-opacity', 'stop-color', 'display', 'visibility', 'font-family', 'font-size', 'font-weight', 'text-anchor'];
  from.forEach((element, i) => {
    const style = getComputedStyle(element);
    for (const property of properties) to[i].setAttribute(property, style.getPropertyValue(property).replace(/"/g, "'"));
    to[i].removeAttribute('style');
    to[i].removeAttribute('class');
  });
  // <use> points at a shape that may be anywhere on the page.
  for (const use of copy.querySelectorAll('use')) {
    const target = document.querySelector(use.getAttribute('href') ?? use.getAttribute('xlink:href') ?? '#');
    if (target) use.replaceWith(...(target.localName === 'symbol' ? target.cloneNode(true).childNodes : [target.cloneNode(true)]));
    if (target?.localName === 'symbol' && !copy.getAttribute('viewBox') && target.getAttribute('viewBox')) copy.setAttribute('viewBox', target.getAttribute('viewBox'));
  }
  copy.setAttribute('width', box.w);
  copy.setAttribute('height', box.h);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const words = [...svg.querySelectorAll('text')].map((t) => t.textContent.trim()).filter(Boolean);
  // Where the browser drew each shape of it, from the drawing's own corner, to measure the layers FigCraft makes of them.
  const parts = [...svg.querySelectorAll('g, path, line, rect, circle, ellipse, polyline, polygon')].map(boxOf).map(({ x, y, w, h }) => ({ x: x - box.x, y: y - box.y, w, h }));
  return { kind: 'svg', name: nameOf(svg), ...box, parts, markup: new XMLSerializer().serializeToString(copy), texts: words };
}

function pictureOf(element, box, style, dropped) {
  const inner = (side) => parseFloat(style[`border${side}Width`]) + parseFloat(style[`padding${side}`]);
  const at = { x: box.x + inner('Left'), y: box.y + inner('Top'), w: box.w - inner('Left') - inner('Right'), h: box.h - inner('Top') - inner('Bottom') };
  let src = element.localName === 'img' ? element.currentSrc || element.src : null;
  if (element.localName === 'canvas') {
    try {
      src = element.toDataURL('image/png');
    } catch {
      dropped.add('canvas that cannot be read');
    }
  }
  if (!src || (element.localName === 'img' && !element.naturalWidth)) return [];
  const fit = style.objectFit;
  if (fit === 'none' || (fit === 'fill' && element.naturalWidth && Math.abs(element.naturalWidth / element.naturalHeight - at.w / at.h) > 0.05 * (at.w / at.h))) dropped.add('stretched image');
  return [{ kind: 'image', name: element.getAttribute('alt') || element.localName, ...at, src, fit: fit === 'contain' || fit === 'scale-down' ? 'fit' : 'fill', radius: radiusOf(style, box.w, box.h) }];
}

// The rectangle that an element lets its content show in.
function clipInside(clip, box, style) {
  const clipsX = style.overflowX !== 'visible';
  const clipsY = style.overflowY !== 'visible';
  return {
    left: clipsX ? Math.max(clip.left, box.x) : clip.left,
    right: clipsX ? Math.min(clip.right, box.x + box.w) : clip.right,
    top: clipsY ? Math.max(clip.top, box.y) : clip.top,
    bottom: clipsY ? Math.min(clip.bottom, box.y + box.h) : clip.bottom,
  };
}

function textChild(node, context) {
  const parent = node.parentElement;
  const style = getComputedStyle(parent);
  if (style.visibility !== 'visible' || !node.data.trim()) return [];
  // The box whose width the text wraps in.
  let block = parent;
  while (getComputedStyle(block).display === 'inline' && block.parentElement) block = block.parentElement;
  const blockStyle = getComputedStyle(block);
  const r = block.getBoundingClientRect();
  const limit = r.right - parseFloat(blockStyle.borderRightWidth) - parseFloat(blockStyle.paddingRight);
  const shortening = shorteningOf(block);
  let ellipsis;
  if (shortening) {
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ellipsis = { right: limit, width: probe.measureText('…').width };
    if (shortening === 'lines') {
      const pitch = parseFloat(blockStyle.lineHeight) || parseFloat(blockStyle.fontSize) * 1.2;
      const top = r.top + parseFloat(blockStyle.borderTopWidth) + parseFloat(blockStyle.paddingTop);
      Object.assign(ellipsis, { pitch, bottom: top + pitch * Number(blockStyle.webkitLineClamp) });
    }
  }
  const ref = refOf(parent, context);
  const decoration = decorationOf(parent);
  const textStyle = { ...textStyleOf(parent, context.missing), decoration: decoration[0] ?? null };
  const found = textNodes(linesOf(node, context.clip, ellipsis), textStyle, style.textAlign, limit);
  return found.map((text, i) => {
    // Only what is left out at the end of the last line shown is marked with "…".
    const shortened = i === found.length - 1 && shortening && /…$/.test(text.lines.at(-1).text);
    // The list of fonts it was styled with, to ask the browser which one drew the symbol.
    const css = text.symbol ? style.fontFamily : undefined;
    return { ...text, ref, css, drawn: decoration.length || shortened ? { decoration, shortened } : undefined };
  });
}

// The row or column an element sets its children in, or null.
function flowOf(style) {
  const flex = style.display.endsWith('flex');
  if (!flex && !style.display.endsWith('grid')) return null;
  if (flex && (style.flexWrap !== 'nowrap' || style.flexDirection.endsWith('reverse'))) return null;
  const padding = ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]));
  return { dir: flex ? style.flexDirection : 'grid', justify: style.justifyContent, padding };
}

// The nodes of an element. A use of a component is always one node, a box of its own when the element paints nothing itself.
function walk(element, context) {
  const mount = context.mountOf?.(element);
  const nodes = walkElement(element, context);
  if (!mount || !nodes.length) return nodes;
  const own = nodes.length === 1 && nodes[0].ref !== undefined && context.elements?.[nodes[0].ref] === element;
  const box = boxOf(element);
  const node = own ? nodes[0] : { kind: 'box', ...(box.w && box.h ? box : around(nodes)), rank: Math.max(...nodes.map((n) => n.rank ?? 0)), link: context.link, kids: nodes.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)), ref: refOf(element, context) };
  return [{ ...node, name: mount.component ?? node.name, mount }];
}

function walkElement(element, context) {
  const style = getComputedStyle(element);
  if (style.display === 'none' || Number(style.opacity) === 0) return [];
  const box = boxOf(element);
  // Text that is only for a screen reader is kept in a box of one pixel.
  if (style.display !== 'contents' && style.overflow !== 'visible' && (box.w <= 1 || box.h <= 1)) return [];
  const seen = style.visibility === 'visible';
  if (style.transform !== 'none' && !/^matrix\(1, 0, 0, 1,/.test(style.transform) && seen) context.dropped.add('rotated, scaled or skewed element');
  const bands = seen && style.maskImage && style.maskImage !== 'none' ? fadesOf(style.maskImage, box.h) : null;
  const fades = bands && fadeLayers(element, box, bands);
  if (seen && !fades && style.maskImage && style.maskImage !== 'none') context.dropped.add('maskImage');
  for (const property of ['filter', 'clipPath', 'backdropFilter']) if (seen && style[property] && style[property] !== 'none') context.dropped.add(property);
  const positioned = style.position !== 'static';
  const z = style.zIndex === 'auto' ? 0 : Number(style.zIndex);
  const rank = Math.max(context.rank, positioned ? (z < 0 ? -1 : 1 + z) : 0);
  const link = element.getAttribute('href') ?? context.link;
  const fixed = style.position === 'fixed';
  const clip = fixed ? context.screen : context.clip;
  const finish = (nodes) => [...nodes, ...(nodes.length ? (fades ?? []) : [])].map((node) => ({ ...node, rank: Math.max(node.rank ?? 0, rank), link: node.link ?? link }));
  const outside = box.x >= context.screen.right || box.y >= context.screen.bottom || box.x + box.w <= 0 || box.y + box.h <= 0;

  if (element.localName === 'svg') return seen && !outside && box.w && box.h ? finish([{ ...drawingOf(element, box), ref: refOf(element, context) }]) : [];
  if (element.localName === 'img' || element.localName === 'canvas') {
    const paint = seen && paintOf(element, box, context.dropped);
    const pictures = seen && !outside ? pictureOf(element, box, style, context.dropped) : [];
    return finish(paint ? [{ kind: 'box', name: nameOf(element), ...box, paint, kids: pictures, ref: refOf(element, context) }] : pictures);
  }
  if (['video', 'iframe', 'object', 'embed'].includes(element.localName)) context.dropped.add(element.localName);

  const flow = flowOf(style);
  const inner = { ...context, rank, link, clip: clipInside(clip, box, style) };
  let items = [];
  let expected = null;
  if (element.matches('input, textarea, select, progress')) {
    if (seen) items = [...controlMarks(element, box), ...(element.localName === 'progress' ? [] : fieldText(element, box, context.missing, context.dropped))];
    if (seen && !outside) expected = controlExpected(element, box);
  } else {
    if (seen) items = markerOf(element, box, context.missing);
    // A closed details shows its summary alone, though the rest still has a size.
    const children = [...(element.shadowRoot ?? element).childNodes];
    const shownChildren = element.localName === 'details' && !element.open ? children.filter((child) => child === element.querySelector(':scope > summary')) : style.contentVisibility === 'hidden' ? [] : children;
    for (const child of shownChildren) {
      let found = [];
      if (child.nodeType === Node.ELEMENT_NODE) found = walk(child, inner);
      else if (child.nodeType === Node.TEXT_NODE) found = textChild(child, inner);
      // In a row or column each child stays one layer.
      if (flow && found.length > 1) {
        const own = child.nodeType === Node.ELEMENT_NODE && getComputedStyle(child).display !== 'contents' ? boxOf(child) : around(found);
        found = [{ kind: 'box', name: child.nodeType === Node.ELEMENT_NODE ? nameOf(child) : 'text', ...own, rank: Math.max(...found.map((n) => n.rank ?? 0)), kids: found.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)) }];
      }
      if (flow && found.length && child.nodeType === Node.ELEMENT_NODE && ['absolute', 'fixed'].includes(getComputedStyle(child).position)) found[0].absolute = true;
      items.push(...found);
    }
  }
  const paint = seen && !outside && box.w > 0 && box.h > 0 && element !== document.body && element !== document.documentElement ? paintOf(element, box, context.dropped) : null;
  const clips = style.overflow !== 'visible' && element.scrollWidth + element.scrollHeight > element.clientWidth + element.clientHeight && items.length > 0;
  const faded = Number(style.opacity) < 1 && items.length > 1;
  const laid = flow && items.length > 1 && !coversLater(items);
  const lines = paint ? linesDrawn(element, style, box) : [];
  // What the control must show is kept on its box, or on its first layer when it has none.
  const holds = (node) => ({ ...node, drawn: { ...node.drawn, control: { ...expected, marks: expected.marks.map((m) => ({ ...m, x: m.x + box.x - node.x, y: m.y + box.y - node.y })) } } });
  if (!paint && !clips && !faded && !laid) {
    if (expected && items.length) items = [holds(items[0]), ...items.slice(1)];
    else if (expected) items = [holds({ kind: 'box', name: nameOf(element), ...box, kids: [] })];
    if (Number(style.opacity) < 1) items = items.map((n) => ({ ...n, opacity: Number(style.opacity) * (n.opacity ?? 1) }));
    return finish(items);
  }
  if (!laid) items.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const lifted = style.zIndex === 'auto' && !clips ? liftedRank(rank, box, items) : rank;
  // The padding of the style, borders included, which tells whether a box is only as large as what it holds.
  const pad = ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]));
  const node = { kind: 'box', name: nameOf(element), ...(box.w && box.h ? box : around(items)), paint, clip: clips, kids: items, flow: laid ? flow : undefined, pad, ref: refOf(element, context) };
  if (lines.length) node.drawn = { lines };
  if (Number(style.opacity) < 1) node.opacity = Number(style.opacity);
  return finish([{ ...(expected ? holds(node) : node), rank: lifted }]);
}

// -> { fill, nodes, missing: [font names], dropped: [what was not carried over] }. `options` holds what tells the uses of components
// (see mountFinder) and the tokens (see markTokens) of a design system.
function walkScreen(options = {}) {
  materialize();
  const screen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const elements = options.tokens ? [] : undefined;
  const context = { screen, clip: screen, rank: 0, link: null, missing: new Set(), dropped: new Set(), elements, mountOf: options.mounts && mountFinder(options.mounts) };
  const nodes = walk(document.body, context).sort((a, b) => a.rank - b.rank);
  const fill = colorOf(getComputedStyle(document.body).backgroundColor) ?? colorOf(getComputedStyle(document.documentElement).backgroundColor) ?? '#ffffffff';
  // The ground of the screen is a box of its own to read the token of its colour from.
  const ground = colorOf(getComputedStyle(document.body).backgroundColor) ? document.body : document.documentElement;
  const root = { kind: 'box', paint: { fill }, ref: refOf(ground, context), kids: [] };
  if (options.tokens) markTokens([root, ...nodes], elements, options.tokens);
  return { fill, fillToken: root.token?.fill, nodes, missing: [...context.missing], dropped: [...context.dropped], origin: location.origin };
}

// The source of the walk's functions, for a page script that walks something else than a whole screen.
export function walkSource() {
  const parts = [...Object.values(paints), ...Object.values(texts), ...Object.values(controls), ...Object.values(mounts), ...Object.values(tokens), ...Object.values(details), refOf, around, boxOf, nameOf, drawingOf, pictureOf, clipInside, reachOf, coversLater, liftedRank, textChild, flowOf, walk, walkElement, walkScreen];
  const functions = parts.filter((part) => typeof part === 'function').map(String);
  return `const overlapping = ${overlapping};\nconst REPLACED = ${JSON.stringify(controls.REPLACED)};\nconst COLOR_MARK = ${tokens.COLOR_MARK_SOURCE};\nconst SYMBOL = ${texts.SYMBOL_SOURCE};\n${functions.join('\n')}`;
}

// The source of a function that walks the page it is run in.
export const walkScript = (options = {}) => `() => {\n${walkSource()}\nreturn walkScreen(${JSON.stringify(options)});\n}`;
