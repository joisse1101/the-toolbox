// Part of the page script: the small details that the browser draws, read from its own styles apart from the layers that are built, so
// that the comparison can tell whether the file shows them. See walk-paint.mjs for how it runs.

/* global getComputedStyle */

/* global colorOf */

// -> the line along each drawn side of an element's border and outline, as offsets from its box: `h` for a level line, `at` across it,
// `from`..`to` along it, `w` its thickness and `style` solid, dashed or dotted.
export function linesDrawn(element, style, box) {
  if (style.visibility !== 'visible' || !box.w || !box.h) return [];
  // In a table with collapsed borders a line lies on the edge between two cells, not inside either.
  const collapsed = style.borderCollapse === 'collapse' && style.display.startsWith('table');
  const notch = notchOf(element, style, box);
  const top = notch ? notch.top : 0;
  const found = [];
  const frame = (x, y, w, h, sides, inward, round) => sides.forEach(({ width, color, kind }, i) => {
    if (!width || !color || ['none', 'hidden'].includes(kind)) return;
    const level = i % 2 === 0;
    const edge = [y, x + w, y + h, x][i];
    const at = edge + (i === 1 || i === 2 ? -1 : 1) * inward(width);
    const line = { h: level, at, from: (level ? x : y) + round, to: (level ? x + w : y + h) - round, w: width, style: ['dashed', 'dotted'].includes(kind) ? kind : 'solid' };
    if (i === 0 && notch) found.push({ ...line, to: notch.from }, { ...line, from: notch.to });
    else found.push(line);
  });
  const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.w / 2, box.h / 2);
  const sidesOfStyle = (name) => ({ width: parseFloat(style[`border${name}Width`]), color: colorOf(style[`border${name}Color`]), kind: style[`border${name}Style`] });
  frame(0, top, box.w, box.h - top, ['Top', 'Right', 'Bottom', 'Left'].map(sidesOfStyle), collapsed ? () => 0 : (width) => width / 2, radius);
  const width = parseFloat(style.outlineWidth);
  if (style.outlineStyle !== 'none' && width > 0) {
    const out = width + (parseFloat(style.outlineOffset) || 0);
    const side = { width, color: colorOf(style.outlineColor), kind: style.outlineStyle === 'auto' ? 'solid' : style.outlineStyle };
    frame(-out, top - out, box.w + out * 2, box.h - top + out * 2, [side, side, side, side], (w) => w / 2, radius);
  }
  return found.filter((line) => line.to - line.from >= 4);
}

// Whether a style cuts an element away whole, as it does for words that are only for a screen reader, whatever size the element has.
export function clippedAway(style) {
  const inset = /^inset\((\d+)%\)$/.exec(style.clipPath ?? '');
  if (inset && Number(inset[1]) >= 50) return true;
  // `clip` works only on what is out of the flow.
  const sides = ['absolute', 'fixed'].includes(style.position) && /^rect\((.+)\)$/.exec(style.clip ?? '')?.[1].split(/[ ,]+/).map(parseFloat);
  return Boolean(sides) && (sides[1] <= sides[3] || sides[2] <= sides[0]);
}

// -> { top, from, to } of a field set: its border starts in the middle of its legend and leaves a gap behind it, or null.
export function notchOf(element, style, box) {
  if (element.localName !== 'fieldset') return null;
  const legend = [...element.children].find((child) => child.localName === 'legend');
  // A legend that is out of the flow, as a hidden one is, leaves the border whole.
  if (!legend || ['absolute', 'fixed'].includes(getComputedStyle(legend).position) || getComputedStyle(legend).float !== 'none') return null;
  const r = legend.getBoundingClientRect();
  if (!r?.width || !r.height) return null;
  const border = parseFloat(style.borderTopWidth) || 0;
  return { top: Math.max(0, r.top + r.height / 2 - box.y - border / 2), from: r.left - box.x, to: r.right - box.x };
}

// The lines a text is drawn with, its own or one of an element around it in the same run of text.
export function decorationOf(element) {
  const found = new Set();
  for (let at = element; at; at = at.parentElement) {
    const style = getComputedStyle(at);
    for (const line of ['underline', 'line-through']) if (style.textDecorationLine.includes(line)) found.add(line === 'underline' ? 'underline' : 'strikethrough');
    // A box of its own starts a new run, which the lines of the elements around it do not reach.
    if (['absolute', 'fixed'].includes(style.position) || style.display === 'inline-block' || style.float !== 'none') break;
  }
  return [...found];
}

// -> how a block shortens its text: by a number of lines, by the width of one line, or null when it shows all of it.
export function shorteningOf(block) {
  const style = getComputedStyle(block);
  if (Number(style.webkitLineClamp) > 0 && block.scrollHeight > block.clientHeight + 1) return 'lines';
  return style.textOverflow === 'ellipsis' && block.scrollWidth > block.clientWidth ? 'width' : null;
}
