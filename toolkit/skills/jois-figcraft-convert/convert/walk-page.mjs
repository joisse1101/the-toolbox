// The page script: walks a drawn screen and returns its tree of boxes, text lines, images, drawings and links, in page pixels. It is
// made of the functions of the walk files as source text, so that it can be run by the browser tool.

/* global window, document, getComputedStyle, location, Node, XMLSerializer, NodeFilter, DOMMatrix */

/* global keysOf, inPaintOrder, transformed, linesDrawn, clippedAway, decorationOf, shorteningOf, colorOf, paintOf, radiusOf, textStyleOf, linesOf, textNodes, materialize, fieldText, controlMarks, controlExpected, markerOf, fadesOf, fadeLayers, mountFinder, markTokens */

import * as details from './walk-details.mjs';
import * as controls from './walk-controls.mjs';
import * as paints from './walk-paint.mjs';
import * as texts from './walk-text.mjs';
import * as mounts from './walk-mounts.mjs';
import * as tokens from './walk-tokens.mjs';
import * as order from './paint-order.mjs';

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

// -> [a, b, c, d] of the turn or flip that an element is drawn with, its own and those around it, or null when it stands upright.
export function turnOf(element) {
  let total = new DOMMatrix();
  for (let at = element; at; at = at.parentElement) {
    const style = getComputedStyle(at);
    const [turn, scale] = [style.rotate, style.scale];
    let own = new DOMMatrix();
    if (turn && turn !== 'none') own = own.rotate(parseFloat(turn) * (turn.endsWith('rad') && !turn.endsWith('grad') ? 180 / Math.PI : turn.endsWith('turn') ? 360 : 1));
    if (scale && scale !== 'none') {
      const [x, y = x] = scale.split(' ').map(Number);
      own = own.scale(x, y);
    }
    if (style.transform !== 'none') own = own.multiply(new DOMMatrix(style.transform));
    total = own.multiply(total);
  }
  const linear = [total.a, total.b, total.c, total.d].map((value) => Math.round(value * 1e4) / 1e4);
  return linear.every((value, i) => Math.abs(value - [1, 0, 0, 1][i]) < 0.001) ? null : linear;
}

// Puts what a drawing holds under the turn the page draws it with, around the middle of its box, which stays as measured.
function turnDrawing(copy, svg, box, [a, b, c, d], properties) {
  const style = getComputedStyle(svg);
  const [w, h] = [parseFloat(style.width) || box.w, parseFloat(style.height) || box.h];
  const view = (copy.getAttribute('viewBox') ?? `0 0 ${w} ${h}`).split(/[\s,]+/).map(Number);
  const fit = Math.min(w / view[2], h / view[3]);
  const inner = `translate(${(w - view[2] * fit) / 2 - view[0] * fit} ${(h - view[3] * fit) / 2 - view[1] * fit}) scale(${fit})`;
  const middle = [box.w / 2 - (a * w + c * h) / 2, box.h / 2 - (b * w + d * h) / 2].map((value) => Math.round(value * 1000) / 1000);
  const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  group.setAttribute('transform', `matrix(${a} ${b} ${c} ${d} ${middle[0]} ${middle[1]}) ${inner}`);
  for (const property of properties) {
    if (copy.hasAttribute(property)) group.setAttribute(property, copy.getAttribute(property));
    copy.removeAttribute(property);
  }
  group.append(...copy.childNodes);
  copy.append(group);
  copy.setAttribute('viewBox', `0 0 ${box.w} ${box.h}`);
  // Where the browser has the ends of each shape, which the layers of a turned drawing must have too.
  return [...svg.querySelectorAll('path, line, rect, circle, ellipse, polyline, polygon')].filter((shape) => !shape.closest('defs, symbol, clipPath, mask')).flatMap((shape) => {
    const to = shape.getScreenCTM();
    const length = shape.getTotalLength();
    return to && length ? [0, length].map((at) => shape.getPointAtLength(at).matrixTransform(to)).map((point) => ({ x: point.x - box.x, y: point.y - box.y })) : [];
  });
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
  const turn = turnOf(svg);
  const marks = turn ? turnDrawing(copy, svg, box, turn, properties) : undefined;
  const words = [...svg.querySelectorAll('text')].map((t) => t.textContent.trim()).filter(Boolean);
  // Where the browser drew each shape of it, from the drawing's own corner, to measure the layers FigCraft makes of them.
  const parts = [...svg.querySelectorAll('g, path, line, rect, circle, ellipse, polyline, polygon')].map(boxOf).map(({ x, y, w, h }) => ({ x: x - box.x, y: y - box.y, w, h }));
  return { kind: 'svg', name: nameOf(svg), ...box, parts, marks, markup: new XMLSerializer().serializeToString(copy), texts: words };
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
    context.counter ??= { n: 0 };
    const key = [...(context.group ?? []), -0.5, (context.counter.n += 1)];
    return { ...text, key, ref, css, drawn: decoration.length || shortened ? { decoration, shortened } : undefined };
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
  if (style.display === 'none' || Number(style.opacity) === 0 || clippedAway(style)) return [];
  const box = boxOf(element);
  // Text that is only for a screen reader is kept in a box of one pixel.
  if (style.display !== 'contents' && style.overflow !== 'visible' && (box.w <= 1 || box.h <= 1)) return [];
  const seen = style.visibility === 'visible';
  if (style.transform !== 'none' && !/^matrix\(1, 0, 0, 1,/.test(style.transform) && seen && element.localName !== 'svg' && !element.querySelector(':scope > svg:only-child')) context.dropped.add('rotated, scaled or skewed element');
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
  const order = keysOf(style, context);
  // A fade lies over all that the element holds.
  const over = () => (fades ?? []).map((node) => ({ ...node, key: [...order.key.slice(0, -1), context.counter.n + 0.5] }));
  const finish = (nodes) => [...nodes, ...(nodes.length ? over() : [])].map((node) => ({ ...node, key: node.key ?? order.key, rank: Math.max(node.rank ?? 0, rank), link: node.link ?? link }));
  const outside = box.x >= context.screen.right || box.y >= context.screen.bottom || box.x + box.w <= 0 || box.y + box.h <= 0;

  if (element.localName === 'svg') return seen && !outside && box.w && box.h ? finish([{ ...drawingOf(element, box), ref: refOf(element, context) }]) : [];
  if (element.localName === 'img' || element.localName === 'canvas') {
    const paint = seen && paintOf(element, box, context.dropped);
    const pictures = seen && !outside ? pictureOf(element, box, style, context.dropped) : [];
    return finish(paint ? [{ kind: 'box', name: nameOf(element), ...box, paint, kids: pictures, ref: refOf(element, context) }] : pictures);
  }
  if (['video', 'iframe', 'object', 'embed'].includes(element.localName)) context.dropped.add(element.localName);

  const flow = flowOf(style);
  const inner = { ...context, rank, link, clip: clipInside(clip, box, style), ctx: order.ctx, group: order.group, flex: /flex|grid/.test(style.display) };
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
  let paint = seen && !outside && box.w > 0 && box.h > 0 && element !== document.body && element !== document.documentElement ? paintOf(element, box, context.dropped) : null;
  // An element inside a run of text that wraps is painted line by line, not as the one box around its lines.
  const fragments = paint && style.display === 'inline' ? [...element.getClientRects()].filter((r) => r.width > 0 && r.height > 0) : [];
  if (fragments.length > 1) {
    const boxes = fragmentsOf(element, style, fragments, paint).map((node) => ({ ...node, ref: refOf(element, context) }));
    items = [...boxes, ...items];
    paint = null;
  }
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
  const place = box.w && box.h ? box : around(items);
  let held = { clip: clips, kids: items, flow: laid ? flow : undefined, pad };
  // An outline lies around its box, where a box that cuts its content would cut the outline too, so a box inside it cuts the content.
  if (clips && paint?.outline && paint.outline.width + paint.outline.offset > 0) held = { clip: false, kids: [{ kind: 'box', name: 'content', ...place, ...held }] };
  const node = { kind: 'box', name: nameOf(element), ...place, paint, ...held, ref: refOf(element, context) };
  if (lines.length) node.drawn = { lines };
  if (Number(style.opacity) < 1) node.opacity = Number(style.opacity);
  return finish([{ ...(expected ? holds(node) : node), rank: lifted }]);
}

// The boxes of the lines of an inline element, as `box-decoration-break: slice` paints them: only the first has the left side and its
// corners, only the last the right.
function fragmentsOf(element, style, rects, paint) {
  return rects.map((r, i) => {
    const [first, last] = [i === 0, i === rects.length - 1];
    const box = { x: r.left, y: r.top, w: r.width, h: r.height };
    const own = { ...paint };
    const ends = (values, none) => values.map((value, side) => ((side === 3 && !first) || (side === 1 && !last) ? none : value));
    if (paint.radius) own.radius = paint.radius.map((value, corner) => (((corner === 0 || corner === 3) && !first) || ((corner === 1 || corner === 2) && !last) ? 0 : value));
    if (paint.border) own.border = { ...paint.border, widths: ends(paint.border.widths, 0) };
    const lines = linesDrawn(element, style, box).filter((line) => line.h || (Math.abs(line.at) < box.w / 2 ? first : last));
    return { kind: 'box', name: nameOf(element), ...box, paint: own, kids: [], drawn: lines.length ? { lines } : undefined };
  });
}

// -> the words that the edge of the screen or of a clipping box cuts through, read apart from the layers that are built, so that
// the comparison finds one that the file lacks.
function cutTextsOf(screen) {
  const found = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    const style = getComputedStyle(parent);
    if (!node.data.trim() || parent.closest('svg, select, textarea, script, style') || style.visibility !== 'visible') continue;
    let { left, top, right, bottom } = screen;
    let skipped = false;
    for (let at = parent; at && at !== document.body; at = at.parentElement) {
      const own = getComputedStyle(at);
      skipped ||= Number(own.opacity) === 0 || clippedAway(own) || own.textOverflow === 'ellipsis' || own.webkitLineClamp !== 'none';
      if (own.overflow === 'visible') continue;
      const r = at.getBoundingClientRect();
      skipped ||= r.width <= 1 || r.height <= 1;
      [left, top, right, bottom] = [Math.max(left, r.left), Math.max(top, r.top), Math.min(right, r.right), Math.min(bottom, r.bottom)];
      if (own.position === 'fixed') break;
    }
    if (skipped) continue;
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const r = range.getBoundingClientRect();
      const seen = Math.min(r.right, right) - Math.max(r.left, left) > 2 && Math.min(r.bottom, bottom) - Math.max(r.top, top) > 3;
      if (seen && (r.left < left - 1 || r.top < top - 1 || r.right > right + 1 || r.bottom > bottom + 1)) found.push(transformed(word[0], style.textTransform));
    }
  }
  return found;
}

// -> { fill, nodes, missing: [font names], dropped: [what was not carried over] }. `options` holds what tells the uses of components
// (see mountFinder) and the tokens (see markTokens) of a design system.
function walkScreen(options = {}) {
  materialize();
  const screen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const elements = options.tokens ? [] : undefined;
  const context = { screen, clip: screen, rank: 0, link: null, missing: new Set(), dropped: new Set(), elements, mountOf: options.mounts && mountFinder(options.mounts) };
  const nodes = inPaintOrder(walk(document.body, context).sort((a, b) => a.rank - b.rank));
  const fill = colorOf(getComputedStyle(document.body).backgroundColor) ?? colorOf(getComputedStyle(document.documentElement).backgroundColor) ?? '#ffffffff';
  // The ground of the screen is a box of its own to read the token of its colour from.
  const ground = colorOf(getComputedStyle(document.body).backgroundColor) ? document.body : document.documentElement;
  const root = { kind: 'box', paint: { fill }, ref: refOf(ground, context), kids: [] };
  const cutTexts = cutTextsOf(screen);
  if (options.tokens) markTokens([root, ...nodes], elements, options.tokens);
  return { fill, fillToken: root.token?.fill, cutTexts, nodes, missing: [...context.missing], dropped: [...context.dropped], origin: location.origin };
}

// The source of the walk's functions, for a page script that walks something else than a whole screen.
export function walkSource() {
  const parts = [...Object.values(paints), ...Object.values(texts), ...Object.values(controls), ...Object.values(mounts), ...Object.values(tokens), ...Object.values(details), ...Object.values(order), fragmentsOf, turnOf, turnDrawing, cutTextsOf, refOf, around, boxOf, nameOf, drawingOf, pictureOf, clipInside, reachOf, coversLater, liftedRank, textChild, flowOf, walk, walkElement, walkScreen];
  const functions = parts.filter((part) => typeof part === 'function').map(String);
  return `const overlapping = ${overlapping};\nconst REPLACED = ${JSON.stringify(controls.REPLACED)};\nconst COLOR_MARK = ${tokens.COLOR_MARK_SOURCE};\nconst SYMBOL = ${texts.SYMBOL_SOURCE};\n${functions.join('\n')}`;
}

// The source of a function that walks the page it is run in.
export const walkScript = (options = {}) => `() => {\n${walkSource()}\nreturn walkScreen(${JSON.stringify(options)});\n}`;
