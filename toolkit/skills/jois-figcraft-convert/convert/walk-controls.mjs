// Part of the page script: what the browser draws without any element or text node of its own, which are form values, check boxes,
// list markers and ::before and ::after. See walk-paint.mjs for how it runs.

/* global document, getComputedStyle */

/* global matchMedia, textStyleOf, textNodes, colorOf */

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
  if (type === 'date') return dateText(element, box, font);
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
  // The browser keeps room of its own before the chosen option of a select that it draws.
  const room = element.localName === 'select' && !element.multiple && style.appearance !== 'none' ? 4 : 0;
  const left = box.x + side('Left') + room;
  const width = box.w - side('Left') - side('Right') - room;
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
  const found = textNodes(lines, { ...font, lineHeight: height }, align, left + width);
  // A value longer than its field is cut off at the field's inner edge, and does not run over what stands there.
  if (element.localName !== 'input' || !found.some((node) => node.w > width + 1)) return found;
  return [{ kind: 'box', name: 'field text', x: left, y: box.y, w: width, h: box.h, clip: true, kids: found }];
}

// The date that a date field shows, or the letters it asks for one with, as the browser writes them in its own language.
export function dateShown(element) {
  const format = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' });
  const letters = { month: 'mm', day: 'dd', year: 'yyyy' };
  const parts = format.formatToParts(new Date(`${element.value || '2000-01-01'}T00:00:00Z`));
  return parts.map((part) => (element.value ? part.value : (letters[part.type] ?? part.value))).join('');
}

// The browser keeps 1 px on each side of the two separators of a date, which the spacing of the letters of one layer makes up for.
export function dateText(element, box, font) {
  const style = getComputedStyle(element);
  const context = document.createElement('canvas').getContext('2d');
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const text = dateShown(element);
  const measured = context.measureText(text);
  const height = font.lineHeight ?? Math.round(measured.fontBoundingBoxAscent + measured.fontBoundingBoxDescent);
  const letterSpacing = font.letterSpacing + 4 / text.length;
  const x = box.x + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) + 1;
  const w = measured.width + letterSpacing * text.length;
  return textNodes([{ text, x, w, cy: box.y + box.h / 2, h: height }], { ...font, letterSpacing, lineHeight: height }, 'left', x + w);
}

// A drawing of the browser's own, at the given box.
export function markDrawing(name, x, y, w, h, body) {
  return { kind: 'svg', name, x, y, w, h, texts: [], markup: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>` };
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

// Whether the browser draws its controls dark: where the style allows only that, or allows both and the browser prefers it.
export function darkLook(scheme) {
  return scheme.includes('dark') && (!scheme.includes('light') || matchMedia('(prefers-color-scheme: dark)').matches);
}

// What the browser draws in a control of its own accord: the mark of a check box or radio button, the arrow of a select, the calendar
// of a date field, the grip of a text area and the bar of a progress element. The colours are those of its light and dark looks.
export function controlMarks(element, box) {
  const style = getComputedStyle(element);
  const disabled = element.matches(':disabled');
  const dark = darkLook(style.colorScheme);
  const side = (name) => parseFloat(style[`border${name}Width`]) + parseFloat(style[`padding${name}`]);
  if (element.type === 'date') {
    if (disabled || element.readOnly) return [];
    const ink = dark ? '#ffffff' : '#000000';
    const body = `<path d="M2 0h1.3v1.5H2zM7.7 0H9v1.5H7.7zM0 1.2h11v3H0z" fill="${ink}"/><path d="M0.6 4v7.4h9.8V4" fill="none" stroke="${ink}" stroke-width="1.2"/>`;
    return [markDrawing('calendar', box.x + box.w - side('Right') - 14.7, box.y + box.h / 2 - 6, 11, 12, body)];
  }
  if (element.localName === 'textarea') {
    if (disabled || style.resize === 'none') return [];
    return [markDrawing('grip', box.x + box.w - 11, box.y + box.h - 11, 10, 10, '<path d="M1.5 8.5L8 2M5 8.5L8 5.5" fill="none" stroke="#767676" stroke-width="1"/>')];
  }
  if (style.appearance === 'none') return [];
  if (element.localName === 'select' && !element.multiple) {
    const color = colorOf(style.color) ?? '#000000ff';
    return [markDrawing('arrow', box.x + box.w - 16, box.y + box.h / 2 - 4, 12, 8, `<path d="M2 2l4 4 4-4" fill="none" stroke="${color.slice(0, 7)}" stroke-width="1.5"/>`)];
  }
  const accent = colorOf(style.accentColor === 'auto' ? (dark ? 'rgb(153, 200, 255)' : 'rgb(0, 117, 255)') : style.accentColor);
  const part = (name, x, y, w, h, paint) => ({ kind: 'box', name, x, y, w, h, paint, kids: [] });
  if (element.localName === 'progress') {
    const y = box.y + box.h / 4;
    const bar = (name, w, paint) => part(name, box.x, y, w, box.h / 2, { ...paint, radius: Array(4).fill(box.h / 4) });
    const track = bar('track', box.w, { fill: dark ? '#3b3b3bff' : '#efefefff', border: { widths: [1, 1, 1, 1], colors: Array(4).fill('#b2b2b2ff') } });
    return element.position > 0 ? [track, bar('bar', box.w * element.position, { fill: accent })] : [track];
  }
  if (!['checkbox', 'radio'].includes(element.type)) return [];
  const radio = element.type === 'radio';
  const mixed = !radio && element.indeterminate;
  const on = element.checked || mixed;
  const round = radio ? box.w / 2 : 2;
  const mark = (inset, paint) => part(element.type, box.x + inset, box.y + inset, box.w - inset * 2, box.h - inset * 2, paint);
  // A disabled control is faded, whatever its accent colour is.
  const faded = dark ? '#85858580' : '#7676764d';
  // The light look paints a white base under its faded colours, so what the page shows through them is less than through them alone.
  const ground = dark ? '#3b3b3bff' : disabled ? '#f8f8f8ab' : '#ffffffff';
  const line = disabled ? faded : on ? accent : dark ? '#858585ff' : '#767676ff';
  const fill = !radio && on ? (disabled ? (dark ? faded : '#c4c4c4c6') : accent) : ground;
  const outer = mark(0, { fill, border: { widths: [1, 1, 1, 1], colors: Array(4).fill(!radio && on && disabled ? '#00000000' : line) }, radius: Array(4).fill(round) });
  if (!on) return [outer];
  if (radio) {
    const inset = box.w * 0.22;
    return [outer, mark(inset, { fill: disabled ? faded : accent, radius: Array(4).fill(box.w / 2 - inset) })];
  }
  const ink = dark && !disabled ? '#3b3b3b' : '#ffffff';
  const path = mixed ? `<path d="M${box.w * 0.2} ${box.h / 2}h${box.w * 0.6}" fill="none" stroke="${ink}" stroke-width="2"/>`
    : `<path d="M${box.w * 0.21} ${box.h * 0.54}l${box.w * 0.21} ${box.h * 0.21} ${box.w * 0.37} -${box.h * 0.46}" fill="none" stroke="${ink}" stroke-width="2"/>`;
  return [outer, markDrawing(mixed ? 'dash' : 'tick', box.x, box.y, box.w, box.h, path)];
}

// What a control of the browser's own must show, read from its state apart from the layers that are built for it, so that the
// comparison finds a text or a mark that the file lacks. Places are from the control's box.
export function controlExpected(element, box) {
  const style = getComputedStyle(element);
  const at = (what, x, y, w, h) => ({ what, x, y, w, h });
  if (element.type === 'date') {
    const right = box.w - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    const marks = element.matches(':disabled') || element.readOnly ? [] : [at('calendar icon', right - 15, box.h / 2 - 6, 11, 12)];
    return { text: dateShown(element), marks };
  }
  if (style.appearance === 'none' || !['checkbox', 'radio'].includes(element.type)) return null;
  const marks = [at(`${element.type} box`, 0, 0, box.w, box.h)];
  if (element.checked || (element.type === 'checkbox' && element.indeterminate)) marks.push(at(`${element.type} mark`, box.w * 0.15, box.h * 0.15, box.w * 0.7, box.h * 0.7));
  return { marks };
}

// The bullet or number of a list item that stands outside its box.
export function markerOf(element, box, missing) {
  const style = getComputedStyle(element);
  if (style.display !== 'list-item' || style.listStyleType === 'none') return [];
  // The triangle of a summary stands inside its box.
  if (style.listStyleType.startsWith('disclosure')) {
    const size = parseFloat(style.fontSize);
    const ink = (colorOf(style.color) ?? '#000000ff').slice(0, 7);
    const open = style.listStyleType === 'disclosure-open';
    const [w, h] = open ? [size * 0.68, size * 0.6] : [size * 0.55, size * 0.68];
    const line = parseFloat(style.lineHeight) || size * 1.15;
    const path = open ? `M0 0h${w}L${w / 2} ${h}z` : `M0 0L${w} ${h / 2} 0 ${h}z`;
    return [markDrawing('triangle', box.x + parseFloat(style.paddingLeft), box.y + parseFloat(style.paddingTop) + (line - h) / 2, w, h, `<path d="${path}" fill="${ink}"/>`)];
  }
  if (style.listStylePosition === 'inside') return [];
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
