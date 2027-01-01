// Part of the page script: the text the browser shows, line by line, with where each line is. See walk-paint.mjs for how it runs.

/* global document, getComputedStyle */

/* global colorOf */

// Characters that a text font often lacks, so that the browser draws them with another one.
export const SYMBOL_SOURCE = /[\u2190-\u2bff\u{1f000}-\u{1faff}]/u;

/* global SYMBOL */

// Whether a family name draws with its own face in this browser.
export function hasFont(name) {
  const context = document.createElement('canvas').getContext('2d');
  const width = (font) => {
    context.font = `72px ${font}`;
    return context.measureText('mmmmmmlliWWW0123 AVg').width;
  };
  return ['monospace', 'serif'].some((other) => width(`"${name}", ${other}`) !== width(other));
}

// -> the family FigCraft is asked for: the first of the list that the browser has, and for a generic name the face the browser uses.
export function familyOf(list, missing) {
  const generic = {
    'sans-serif': ['Arial', 'Helvetica', 'DejaVu Sans', 'Liberation Sans'],
    serif: ['Times New Roman', 'Times', 'DejaVu Serif', 'Liberation Serif'],
    monospace: ['Consolas', 'Courier New', 'Menlo', 'DejaVu Sans Mono'],
    'system-ui': ['Segoe UI', 'Helvetica Neue', 'Ubuntu', 'DejaVu Sans'],
    'ui-monospace': ['Consolas', 'Menlo', 'DejaVu Sans Mono'],
    'ui-sans-serif': ['Segoe UI', 'Helvetica Neue', 'Arial'],
  };
  const names = list.split(',').map((name) => name.trim().replace(/^["']|["']$/g, ''));
  for (const [i, name] of names.entries()) {
    const found = generic[name] ? generic[name].find(hasFont) : hasFont(name) && name;
    // Only the first name is what the screen was designed with; the rest of a list are its own stand-ins.
    if (found && i > 0 && !generic[names[0]] && !names[0].startsWith('-') && names[0] !== 'BlinkMacSystemFont') missing.add(names[0]);
    if (found) return found;
  }
  return 'Times New Roman';
}

export function textStyleOf(element, missing) {
  const style = getComputedStyle(element);
  const size = parseFloat(style.fontSize);
  const line = style.textDecorationLine;
  return {
    family: familyOf(style.fontFamily, missing),
    size,
    weight: Number(style.fontWeight),
    italic: style.fontStyle !== 'normal',
    color: colorOf(style.color) ?? '#00000000',
    lineHeight: parseFloat(style.lineHeight) || null,
    letterSpacing: parseFloat(style.letterSpacing) || 0,
    decoration: line.includes('underline') ? 'underline' : line.includes('line-through') ? 'strikethrough' : null,
  };
}

export function transformed(word, transform) {
  if (transform === 'uppercase') return word.toUpperCase();
  if (transform === 'lowercase') return word.toLowerCase();
  if (transform === 'capitalize') return word.replace(/\p{L}/u, (letter) => letter.toUpperCase());
  return word;
}

// The words of a text node with their rectangles; a word the browser breaks over two lines is given letter by letter.
export function wordsOf(node, pre, letters) {
  const range = document.createRange();
  const measure = (start, end) => {
    range.setStart(node, start);
    range.setEnd(node, end);
    return [...range.getClientRects()].filter((r) => r.width > 0);
  };
  const words = [];
  let space = '';
  for (const match of node.data.matchAll(/\S+|\s+/g)) {
    const [word] = match;
    if (/^\s/.test(word)) {
      space = pre ? word.slice(word.lastIndexOf('\n') + 1) : ' ';
      continue;
    }
    const rects = measure(match.index, match.index + word.length);
    // A symbol is measured by itself, because it becomes a layer of its own.
    if (rects.length === 1 && !letters && !SYMBOL.test(word)) words.push({ text: word, space, rect: rects[0] });
    else {
      let at = match.index;
      for (const letter of word) {
        const [rect] = measure(at, at + letter.length);
        if (rect) words.push({ text: letter, space: at === match.index ? space : '', rect });
        at += letter.length;
      }
    }
    space = '';
  }
  return words;
}

// -> [{ text, x, w, cy, h }] of a text node: only what its clipping ancestors leave visible, cut with "…" where the style says so.
export function linesOf(node, clip, ellipsis) {
  const style = getComputedStyle(node.parentElement);
  const pre = style.whiteSpace.startsWith('pre') || style.whiteSpaceCollapse === 'preserve';
  const lines = [];
  for (const word of wordsOf(node, pre, Boolean(ellipsis))) {
    const { rect } = word;
    // Below the last line of a block that shows only so many lines.
    if (ellipsis?.bottom && rect.top + rect.height / 2 > ellipsis.bottom) continue;
    const cy = rect.top + rect.height / 2;
    // A word that an edge cuts through is there as long as some of it shows; the frame or the clipping box cuts it off.
    if (Math.min(rect.right, clip.right) - Math.max(rect.left, clip.left) <= 2 || Math.min(rect.bottom, clip.bottom) - Math.max(rect.top, clip.top) <= 3) continue;
    let line = lines.at(-1);
    const symbol = SYMBOL.test(word.text);
    if (!line || Math.abs(cy - line.cy) > rect.height / 2 || line.symbol !== symbol) lines.push((line = { text: '', x: rect.left, right: rect.right, cy, h: rect.height, symbol }));
    const last = !ellipsis?.bottom || cy > ellipsis.bottom - ellipsis.pitch;
    if (ellipsis && last && (line.cut || rect.right > ellipsis.right - ellipsis.width)) {
      // The "…" stands where the first letter that did not fit would have started, after the space before it when there is one.
      // The browser never leaves out the first letter of a line: where it alone does not fit, it is shown cut off, with no "…".
      if (!line.cut && !line.text) Object.assign(line, { cut: true, text: transformed(word.text, style.textTransform), right: rect.right });
      else if (!line.cut) Object.assign(line, { cut: true, text: `${line.text}${line.text ? word.space : ''}…`, right: Math.max(line.right, Math.min(rect.left + ellipsis.width, ellipsis.right)) });
      continue;
    }
    // The layer starts at its first word, so the spaces before it are in the place of the layer and not in its characters.
    line.text += (line.text ? word.space : '') + transformed(word.text, style.textTransform);
    line.x = Math.min(line.x, rect.left);
    line.right = Math.max(line.right, rect.right);
  }
  // The last line of a block that shows only so many lines ends in "…" also when its words leave room for it. Where an edge hides
  // that line, the one above it, now the last here, has none.
  if (ellipsis?.bottom && lines.length && !lines.at(-1).cut && lines.at(-1).cy > ellipsis.bottom - ellipsis.pitch) lines.at(-1).text += '…';
  return lines.map(({ text, x, right, cy, h, symbol }) => ({ text, x, w: right - x, cy, h, symbol }));
}

// -> the text layers of the lines of one text node. Lines that share an edge or a middle and are evenly spaced become one layer.
export function textNodes(lines, style, textAlign, limit) {
  if (!lines.length || style.color === '#00000000') return [];
  const same = (value) => lines.every((line) => Math.abs(value(line) - value(lines[0])) <= 1);
  let align = textAlign === 'right' || textAlign === 'end' ? 'right' : textAlign === 'center' ? 'center' : 'left';
  // Symbols and what stands beside them on their line are each placed where the browser has them.
  if (lines.some((line) => line.symbol)) {
    if (lines.length > 1) return lines.flatMap((line) => textNodes([line], style, textAlign, limit));
    align = 'center';
  }
  if (lines.length > 1) {
    align = same((l) => l.x) ? 'left' : same((l) => l.x + l.w / 2) ? 'center' : same((l) => l.x + l.w) ? 'right' : null;
    const pitch = (lines.at(-1).cy - lines[0].cy) / (lines.length - 1);
    const even = lines.every((line, i) => Math.abs(line.cy - lines[0].cy - pitch * i) <= 1);
    if (!align || !even || pitch <= 0) return lines.flatMap((line) => textNodes([line], style, textAlign, limit));
    style = { ...style, lineHeight: pitch };
  }
  const lineHeight = style.lineHeight ?? lines[0].h;
  const x = Math.min(...lines.map((l) => l.x));
  return [{
    kind: 'text',
    symbol: lines[0].symbol || undefined,
    lines: lines.map((l) => ({ text: l.text, x: l.x, w: l.w })),
    style: { ...style, lineHeight },
    align,
    limit,
    x,
    y: lines[0].cy - lineHeight / 2,
    w: Math.max(...lines.map((l) => l.x + l.w)) - x,
    h: lineHeight * lines.length,
  }];
}
