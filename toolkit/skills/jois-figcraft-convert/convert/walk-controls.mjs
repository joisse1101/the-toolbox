// Part of the page script: what the browser draws without any element or text node of its own, which are form values, check boxes,
// list markers and ::before and ::after. See walk-paint.mjs for how it runs.

/* global document, getComputedStyle */

/* global textStyleOf, textNodes, colorOf */

export const REPLACED = 'img,svg,canvas,video,iframe,input,textarea,select,br,hr,object,embed';

// Puts a real element in place of each ::before and ::after, so that it can be measured like any other. The picture of the screen is
// taken before this.
export function materialize() {
  const found = [];
  for (const element of document.body.querySelectorAll('*')) {
    if (element.closest('svg') || element.matches(REPLACED)) continue;
    for (const side of ['before', 'after']) {
      const style = getComputedStyle(element, `::${side}`);
      if (style.content === 'none' || style.content === 'normal' || style.display === 'none') continue;
      const span = document.createElement('fc-pseudo');
      for (const property of style) span.style.setProperty(property, style.getPropertyValue(property));
      span.textContent = [...style.content.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, '$1')).join('');
      // What the tokens of this stand-in are is read from the pseudo-element it stands for.
      Object.assign(span, { fcHost: element, fcSide: side });
      found.push({ element, side, span });
    }
  }
  const off = document.createElement('style');
  off.textContent = '[data-fc-before]::before,[data-fc-after]::after{content:none!important}';
  document.head.append(off);
  for (const { element, side, span } of found) {
    element.setAttribute(`data-fc-${side}`, '');
    element[side === 'before' ? 'prepend' : 'append'](span);
  }
}

// The text of a field: its value or placeholder, the chosen option, or the dots of a password.
export function fieldText(element, box, missing, dropped) {
  const type = element.type;
  if (['hidden', 'checkbox', 'radio', 'image'].includes(type)) return [];
  if (['range', 'file', 'color'].includes(type)) {
    dropped.add(`${type} control`);
    return [];
  }
  const style = getComputedStyle(element);
  const font = textStyleOf(element, missing);
  const chosen = element.localName === 'select' ? element.selectedOptions[0]?.text : element.value;
  let text = type === 'password' ? '•'.repeat(chosen.length) : (chosen ?? '');
  if (!text && element.placeholder) {
    text = element.placeholder;
    font.color = colorOf(getComputedStyle(element, '::placeholder').color) ?? font.color;
  }
  if (!text) return [];
  const context = document.createElement('canvas').getContext('2d');
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const side = (name) => parseFloat(style[`border${name}Width`]) + parseFloat(style[`padding${name}`]);
  const left = box.x + side('Left');
  const width = box.w - side('Left') - side('Right');
  const measured = context.measureText(text);
  const height = font.lineHeight ?? Math.round(measured.fontBoundingBoxAscent + measured.fontBoundingBoxDescent);
  // A button centres its label whatever its style says.
  const centred = ['button', 'submit', 'reset'].includes(type);
  const align = centred ? 'center' : style.textAlign;
  const rows = element.localName === 'textarea' ? wrapped(text, context, width) : [text.replace(/\s+/g, ' ')];
  const top = element.localName === 'textarea' ? box.y + side('Top') : box.y + box.h / 2 - height / 2;
  const lines = rows.map((row, i) => {
    const w = context.measureText(row).width + font.letterSpacing * row.length;
    const x = align === 'right' || align === 'end' ? left + width - w : align === 'center' ? left + (width - w) / 2 : left;
    return { text: row, x, w, cy: top + height * (i + 0.5), h: height };
  });
  return textNodes(lines, { ...font, lineHeight: height }, align, left + width);
}

export function wrapped(text, context, width) {
  return text.split('\n').flatMap((paragraph) => {
    const lines = [''];
    for (const word of paragraph.split(' ')) {
      const joined = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (lines.at(-1) && context.measureText(joined).width > width) lines.push(word);
      else lines[lines.length - 1] = joined;
    }
    return lines;
  });
}

// The mark of a check box or radio button that the browser draws itself, and the arrow of a select.
export function controlMarks(element, box) {
  const style = getComputedStyle(element);
  if (style.appearance === 'none') return [];
  if (element.localName === 'select' && !element.multiple) {
    const x = box.x + box.w - 16;
    const color = colorOf(style.color) ?? '#000000ff';
    return [{ kind: 'svg', name: 'arrow', x, y: box.y + box.h / 2 - 4, w: 12, h: 8, texts: [], markup: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="8"><path d="M2 2l4 4 4-4" fill="none" stroke="${color.slice(0, 7)}" stroke-width="1.5"/></svg>` }];
  }
  if (!['checkbox', 'radio'].includes(element.type)) return [];
  const accent = colorOf(style.accentColor === 'auto' ? 'rgb(0, 117, 255)' : style.accentColor);
  const round = element.type === 'radio' ? box.w / 2 : 2;
  const mark = (inset, paint) => ({ kind: 'box', name: element.type, x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2, paint, kids: [] });
  const outer = mark(0, { fill: element.checked && element.type === 'checkbox' ? accent : '#ffffffff', border: { widths: [1, 1, 1, 1], colors: Array(4).fill(element.checked ? accent : '#767676ff') }, radius: Array(4).fill(round) });
  if (!element.checked) return [outer];
  if (element.type === 'radio') return [outer, mark(box.w / 4, { fill: accent, radius: Array(4).fill(box.w / 4) })];
  return [outer, { kind: 'svg', name: 'tick', x: box.x, y: box.y, w: box.w, h: box.h, texts: [], markup: `<svg xmlns="http://www.w3.org/2000/svg" width="${box.w}" height="${box.h}" viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5 4.5-5.5" fill="none" stroke="#ffffff" stroke-width="2"/></svg>` }];
}

// The bullet or number of a list item that stands outside its box.
export function markerOf(element, box, missing) {
  const style = getComputedStyle(element);
  if (style.display !== 'list-item' || style.listStyleType === 'none' || style.listStylePosition === 'inside') return [];
  const font = textStyleOf(element, missing);
  const cy = box.y + parseFloat(style.paddingTop) + (font.lineHeight ?? font.size * 1.15) / 2;
  if (['disc', 'circle', 'square'].includes(style.listStyleType)) {
    const size = Math.round(font.size * 0.35);
    const paint = style.listStyleType === 'circle' ? { border: { widths: [1, 1, 1, 1], colors: Array(4).fill(font.color) } } : { fill: font.color };
    if (style.listStyleType !== 'square') paint.radius = Array(4).fill(size / 2);
    return [{ kind: 'box', name: 'bullet', x: box.x - Math.round(font.size * 1.05), y: Math.round(cy - size / 2), w: size, h: size, paint, kids: [] }];
  }
  if (!style.listStyleType.startsWith('decimal')) return [];
  const list = element.parentElement;
  const items = [...list.children].filter((child) => child.localName === 'li');
  const text = `${(list.start ?? 1) + items.indexOf(element)}.`;
  const context = document.createElement('canvas').getContext('2d');
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const w = context.measureText(text).width;
  return textNodes([{ text, x: box.x - w - context.measureText(' ').width, w, cy, h: font.lineHeight ?? font.size * 1.15 }], font, 'right', box.x);
}
