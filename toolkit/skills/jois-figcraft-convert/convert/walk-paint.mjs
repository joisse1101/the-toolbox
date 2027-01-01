// Part of the page script: reads what an element paints from its computed style. These functions run in the browser as source text,
// joined with the other walk files, so they use nothing but each other.

/* global document, getComputedStyle */

/* global notchOf */

// -> '#rrggbbaa', or null for a colour that shows nothing.
export function colorOf(value) {
  if (!value || value === 'none' || value === 'transparent') return null;
  let rgba = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(value);
  if (rgba) rgba = [+rgba[1], +rgba[2], +rgba[3], rgba[4] === undefined ? 255 : +rgba[4] * 255];
  else {
    // Any other colour space is read back from a painted pixel.
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    rgba = [...context.getImageData(0, 0, 1, 1).data];
  }
  return rgba[3] < 1 ? null : `#${rgba.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

// The parts of a list such as two shadows, split at the commas that are outside brackets.
export function listOf(value) {
  const parts = [''];
  let depth = 0;
  for (const letter of value) {
    if (letter === '(') depth += 1;
    else if (letter === ')') depth -= 1;
    if (letter === ',' && !depth) parts.push('');
    else parts[parts.length - 1] += letter;
  }
  return parts.map((part) => part.trim());
}

export function shadowsOf(value) {
  if (value === 'none') return [];
  return listOf(value).flatMap((part) => {
    const color = colorOf(/(?:rgba?|hsla?|color|oklab|oklch|lab|lch)\([^)]*\)|#[0-9a-f]+/i.exec(part)?.[0] ?? 'black');
    const [x = 0, y = 0, blur = 0, spread = 0] = (part.replace(/\([^)]*\)/g, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat);
    return color ? [{ x, y, blur, spread, color, inset: /\binset\b/.test(part) }] : [];
  });
}

// -> { from, to, stops: [[colour, position]] } in fractions of the box, or null for a gradient that is not a plain linear one.
export function gradientOf(value, width, height) {
  const body = /^linear-gradient\((.*)\)$/.exec(value)?.[1];
  if (!body) return null;
  const parts = listOf(body);
  let angle = 180;
  const first = parts[0];
  if (/deg$/.test(first)) angle = parseFloat(parts.shift());
  else if (first.startsWith('to ')) {
    parts.shift();
    angle = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 }[first] ?? 135;
  }
  const stops = parts.map((part, i) => {
    const position = /\s(-?[\d.]+)%$/.exec(part);
    return [colorOf(part.replace(/\s-?[\d.]+(%|px)$/, '')) ?? '#00000000', position ? position[1] / 100 : i / (parts.length - 1)];
  });
  const radians = (angle * Math.PI) / 180;
  const [sin, cos] = [Math.sin(radians), -Math.cos(radians)];
  // The CSS gradient line is long enough for both corners to take the end colours.
  const half = (Math.abs(width * sin) + Math.abs(height * cos)) / 2;
  const point = (sign) => [0.5 + (sign * half * sin) / width, 0.5 + (sign * half * cos) / height];
  return { from: point(-1), to: point(1), stops };
}

// -> the bands where a top-to-bottom mask fades an element, as { y, h, from, to } with the share of it that shows at the top and the
// bottom of each, or null for a mask of another kind.
export function fadesOf(value, height) {
  const body = /^linear-gradient\((.*)\)$/.exec(value)?.[1];
  if (!body) return null;
  const parts = listOf(body);
  if (['180deg', 'to bottom'].includes(parts[0])) parts.shift();
  const stops = parts.map((part) => {
    const found = /^(rgba?\([^)]*\)) (?:(-?[\d.]+)(px|%)|calc\(100% - (-?[\d.]+)px\))$/.exec(part);
    if (!found) return null;
    const [, color, number, unit, back] = found;
    const at = back !== undefined ? height - back : unit === '%' ? (number / 100) * height : Number(number);
    const alpha = /^rgba\(.*, ([\d.]+)\)$/.exec(color)?.[1];
    return { at: Math.min(height, Math.max(0, at)), shown: alpha === undefined ? 1 : Number(alpha) };
  });
  if (stops.some((stop) => !stop)) return null;
  return stops.slice(1).flatMap((next, i) => {
    const { at, shown } = stops[i];
    return next.at - at >= 1 && (shown < 1 || next.shown < 1) ? [{ y: at, h: next.at - at, from: shown, to: next.shown }] : [];
  });
}

// A fade to nothing over a plain ground looks as that ground laid over the element, more of it where less of the element shows.
// -> those layers, or null when the ground is not one plain colour.
export function fadeLayers(element, box, bands) {
  let ground = null;
  for (let at = element.parentElement; at && !ground; at = at.parentElement) {
    const style = getComputedStyle(at);
    if (style.backgroundImage !== 'none') return null;
    ground = colorOf(style.backgroundColor);
  }
  ground ??= '#ffffffff';
  if (!ground.endsWith('ff')) return null;
  const covered = (shown) => `${ground.slice(0, 7)}${Math.round((1 - shown) * 255).toString(16).padStart(2, '0')}`;
  return bands.map((band) => ({ kind: 'box', name: 'fade', x: box.x, y: box.y + band.y, w: box.w, h: band.h, paint: { gradient: { from: [0.5, 0], to: [0.5, 1], stops: [[covered(band.from), 0], [covered(band.to), 1]] } }, kids: [] }));
}

export function radiusOf(style, width, height) {
  const corners = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius];
  const radius = corners.map((c) => Math.min(c.endsWith('%') ? (parseFloat(c) / 100) * Math.min(width, height) : parseFloat(c), Math.min(width, height) / 2));
  return radius.some(Boolean) ? radius : null;
}

// -> what the element itself paints, or null when it paints nothing. `dropped` collects what cannot be carried over.
export function paintOf(element, box, dropped) {
  const style = getComputedStyle(element);
  const paint = {};
  const fill = colorOf(style.backgroundColor);
  if (fill) paint.fill = fill;
  if (style.backgroundImage !== 'none') {
    for (const layer of listOf(style.backgroundImage)) {
      const url = /^url\("(.*)"\)$/.exec(layer)?.[1];
      const gradient = gradientOf(layer, box.w, box.h);
      if (url) paint.image = { src: url, fit: style.backgroundSize === 'contain' ? 'fit' : 'fill' };
      else if (gradient) paint.gradient = gradient;
      else dropped.add(`background ${layer.slice(0, layer.indexOf('('))}`);
    }
  }
  const sides = ['Top', 'Right', 'Bottom', 'Left'];
  const colors = sides.map((side) => (['none', 'hidden'].includes(style[`border${side}Style`]) ? null : colorOf(style[`border${side}Color`])));
  const widths = sides.map((side, i) => (colors[i] ? parseFloat(style[`border${side}Width`]) : 0));
  if (widths.some(Boolean)) {
    paint.border = { widths, colors, styles: sides.map((side) => (['dashed', 'dotted'].includes(style[`border${side}Style`]) ? style[`border${side}Style`] : 'solid')) };
    if (style.borderCollapse === 'collapse' && style.display.startsWith('table')) paint.border.collapsed = true;
    const notch = notchOf(element, style, box);
    if (notch) paint.border.notch = notch;
  }
  // A control that the style leaves as the browser draws it has a thin rounded border, whatever the computed one says.
  if (paint.border && style.appearance !== 'none' && ['inset', 'outset'].includes(style.borderTopStyle) && element.matches('input, select, button')) {
    paint.border.widths = paint.border.widths.map((width) => Math.min(width, 1));
    paint.radius = Array(4).fill(2);
  }
  const outline = parseFloat(style.outlineWidth);
  if (style.outlineStyle !== 'none' && outline > 0 && colorOf(style.outlineColor)) {
    const kind = ['dashed', 'dotted'].includes(style.outlineStyle) ? style.outlineStyle : 'solid';
    paint.outline = { width: outline, color: colorOf(style.outlineColor), style: kind, offset: parseFloat(style.outlineOffset) || 0 };
  }
  let shadows = shadowsOf(style.boxShadow);
  // An inset shadow that only spreads is a ring inside the border, which FigCraft draws as no shadow: it widens a border of its
  // colour, is the border of a box without one, and is an outline drawn inwards otherwise.
  const ring = shadows.find((s) => s.inset && !s.x && !s.y && !s.blur && s.spread > 0);
  if (ring) {
    const own = paint.border;
    if (!own) paint.border = { widths: Array(4).fill(ring.spread), colors: Array(4).fill(ring.color), styles: Array(4).fill('solid') };
    else if (own.widths.every((w, i) => w && own.colors[i] === ring.color && own.styles[i] === 'solid')) own.widths = own.widths.map((w) => w + ring.spread);
    else if (!paint.outline) paint.outline = { width: ring.spread, color: ring.color, style: 'solid', offset: -(Math.max(...own.widths) + ring.spread) };
    else ring.kept = true;
    if (!ring.kept) shadows = shadows.filter((s) => s !== ring);
    delete ring.kept;
  }
  if (shadows.length) paint.shadows = shadows;
  if (!Object.keys(paint).length) return null;
  const radius = radiusOf(style, box.w, box.h);
  if (radius) paint.radius = radius;
  return paint;
}
