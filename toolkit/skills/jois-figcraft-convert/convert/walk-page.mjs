// The page script: walks a drawn screen and returns its tree of boxes, text lines, images, drawings and links, in page pixels. It is
// made of the functions of the walk files as source text, so that it can be run by the browser tool.

/* global window, document, getComputedStyle, location, Node, XMLSerializer */

/* global colorOf, paintOf, radiusOf, textStyleOf, linesOf, textNodes, materialize, fieldText, controlMarks, markerOf */

import * as controls from './walk-controls.mjs';
import * as paints from './walk-paint.mjs';
import * as texts from './walk-text.mjs';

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
  return { kind: 'svg', name: nameOf(svg), ...box, markup: new XMLSerializer().serializeToString(copy), texts: words };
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
  let ellipsis;
  if (blockStyle.textOverflow === 'ellipsis' && block.scrollWidth > block.clientWidth) {
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ellipsis = { right: limit, width: probe.measureText('…').width };
  }
  return textNodes(linesOf(node, context.clip, ellipsis), textStyleOf(parent, context.missing), style.textAlign, limit);
}

// The row or column an element sets its children in, or null.
function flowOf(style) {
  const flex = style.display.endsWith('flex');
  if (!flex && !style.display.endsWith('grid')) return null;
  if (flex && (style.flexWrap !== 'nowrap' || style.flexDirection.endsWith('reverse'))) return null;
  const padding = ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]));
  return { dir: flex ? style.flexDirection : 'grid', justify: style.justifyContent, padding };
}

function walk(element, context) {
  const style = getComputedStyle(element);
  if (style.display === 'none' || Number(style.opacity) === 0) return [];
  const box = boxOf(element);
  // Text that is only for a screen reader is kept in a box of one pixel.
  if (style.display !== 'contents' && style.overflow !== 'visible' && (box.w <= 1 || box.h <= 1)) return [];
  const seen = style.visibility === 'visible';
  if (style.transform !== 'none' && !/^matrix\(1, 0, 0, 1,/.test(style.transform) && seen) context.dropped.add('rotated, scaled or skewed element');
  for (const property of ['filter', 'maskImage', 'clipPath', 'backdropFilter']) if (seen && style[property] && style[property] !== 'none') context.dropped.add(property);
  const positioned = style.position !== 'static';
  const z = style.zIndex === 'auto' ? 0 : Number(style.zIndex);
  const rank = Math.max(context.rank, positioned ? (z < 0 ? -1 : 1 + z) : 0);
  const link = element.getAttribute('href') ?? context.link;
  const fixed = style.position === 'fixed';
  const clip = fixed ? context.screen : context.clip;
  const finish = (nodes) => nodes.map((node) => ({ ...node, rank: Math.max(node.rank ?? 0, rank), link: node.link ?? link }));
  const outside = box.x >= context.screen.right || box.y >= context.screen.bottom || box.x + box.w <= 0 || box.y + box.h <= 0;

  if (element.localName === 'svg') return seen && !outside && box.w && box.h ? finish([drawingOf(element, box)]) : [];
  if (element.localName === 'img' || element.localName === 'canvas') {
    const paint = seen && paintOf(element, box, context.dropped);
    const pictures = seen && !outside ? pictureOf(element, box, style, context.dropped) : [];
    return finish(paint ? [{ kind: 'box', name: nameOf(element), ...box, paint, kids: pictures }] : pictures);
  }
  if (['video', 'iframe', 'object', 'embed'].includes(element.localName)) context.dropped.add(element.localName);

  const flow = flowOf(style);
  const inner = { ...context, rank, link, clip: clipInside(clip, box, style) };
  let items = [];
  if (element.matches('input, textarea, select')) {
    if (seen) items = [...controlMarks(element, box), ...fieldText(element, box, context.missing, context.dropped)];
  } else {
    if (seen) items = markerOf(element, box, context.missing);
    for (const child of (element.shadowRoot ?? element).childNodes) {
      let found = [];
      if (child.nodeType === Node.ELEMENT_NODE) found = walk(child, inner);
      else if (child.nodeType === Node.TEXT_NODE) found = textChild(child, inner);
      // In a row or column each child stays one layer.
      if (flow && found.length > 1) {
        const own = child.nodeType === Node.ELEMENT_NODE && getComputedStyle(child).display !== 'contents' ? boxOf(child) : around(found);
        found = [{ kind: 'box', name: child.nodeType === Node.ELEMENT_NODE ? nameOf(child) : 'text', ...own, rank: Math.max(...found.map((n) => n.rank ?? 0)), kids: found }];
      }
      if (flow && found.length && child.nodeType === Node.ELEMENT_NODE && ['absolute', 'fixed'].includes(getComputedStyle(child).position)) found[0].absolute = true;
      items.push(...found);
    }
  }
  const paint = seen && !outside && box.w > 0 && box.h > 0 && element !== document.body && element !== document.documentElement ? paintOf(element, box, context.dropped) : null;
  const clips = style.overflow !== 'visible' && element.scrollWidth + element.scrollHeight > element.clientWidth + element.clientHeight && items.length > 0;
  const faded = Number(style.opacity) < 1 && items.length > 1;
  const laid = flow && items.length > 1;
  if (!paint && !clips && !faded && !laid) {
    if (Number(style.opacity) < 1) items = items.map((n) => ({ ...n, opacity: Number(style.opacity) * (n.opacity ?? 1) }));
    return finish(items);
  }
  if (!laid) items.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const node = { kind: 'box', name: nameOf(element), ...(box.w && box.h ? box : around(items)), paint, clip: clips, kids: items, flow: laid ? flow : undefined };
  if (Number(style.opacity) < 1) node.opacity = Number(style.opacity);
  return finish([node]);
}

// -> { fill, nodes, missing: [font names], dropped: [what was not carried over] }
function walkScreen() {
  materialize();
  const screen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const context = { screen, clip: screen, rank: 0, link: null, missing: new Set(), dropped: new Set() };
  const nodes = walk(document.body, context).sort((a, b) => a.rank - b.rank);
  const fill = colorOf(getComputedStyle(document.body).backgroundColor) ?? colorOf(getComputedStyle(document.documentElement).backgroundColor) ?? '#ffffffff';
  return { fill, nodes, missing: [...context.missing], dropped: [...context.dropped], origin: location.origin };
}

// The source of the walk's functions, for a page script that walks something else than a whole screen.
export function walkSource() {
  const parts = [...Object.values(paints), ...Object.values(texts), ...Object.values(controls), around, boxOf, nameOf, drawingOf, pictureOf, clipInside, textChild, flowOf, walk, walkScreen];
  const functions = parts.filter((part) => typeof part === 'function').map(String);
  return `const REPLACED = ${JSON.stringify(controls.REPLACED)};\n${functions.join('\n')}`;
}

// The source of a function that walks the page it is run in.
export const walkScript = () => `() => {\n${walkSource()}\nreturn walkScreen();\n}`;
