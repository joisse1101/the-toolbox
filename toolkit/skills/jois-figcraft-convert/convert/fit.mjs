// How a text layer is sized (design D3). FigCraft measures text a little differently from the browser, so each line is first measured in
// FigCraft. The layer then gets a width at which FigCraft breaks the lines where the browser does, or, when no width does that, the
// browser's line breaks.

// How far off a width may be before the spacing of the letters makes it up, and how much of the line it may make up.
const NEAR_PX = 1;
const NEAR_SHARE = 0.06;

const nextWord = (line) => /^\s*\S+/.exec(line)?.[0].trimStart() ?? '';

export function textProps(style, align) {
  const props = {
    fontFamily: style.family,
    fontSize: style.size,
    fontWeight: style.weight,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    textAlign: align,
    fills: [style.color],
  };
  if (style.italic) props.fontStyle = style.weight >= 600 ? 'Bold Italic' : 'Italic';
  if (style.decoration) props.textDecoration = style.decoration;
  return props;
}

// -> the strings of a text node whose FigCraft width is needed: each line, and each line with the first word of the one after it.
export function probesOf(node) {
  const lines = node.lines.map((line) => line.text);
  const joined = lines.slice(0, -1).map((line, i) => `${line} ${nextWord(lines[i + 1])}`);
  return [...lines, ...joined];
}

export const probeKey = (node, text) => JSON.stringify([node.style.family, node.style.size, node.style.weight, node.style.italic, node.style.letterSpacing, text]);

// The script that measures: one text of its own width for each key.
export function probeScript(nodes) {
  const probes = new Map();
  for (const node of nodes) {
    for (const text of probesOf(node)) probes.set(probeKey(node, text), { type: 'text', text, props: { ...textProps(node.style, 'left'), textAutoResize: 'widthAndHeight' } });
  }
  return { keys: [...probes.keys()], commands: [...probes.values()].map((params) => ({ command: 'node.create', params: { ...params, select: false } })) };
}

// Where the left edge of a box of `width` goes, so that it keeps the anchor of the browser's text.
const leftOf = (node, width, anchorWidth) => {
  if (node.align === 'right') return node.x + node.w - width;
  if (node.align === 'center') return node.x + anchorWidth / 2 - width / 2;
  return node.x;
};

// -> { x, width, text, autoResize } of the layer, `widthOf(text)` giving the FigCraft width of a line in the node's style.
export function fitText(node, widthOf) {
  const lines = node.lines.map((line) => line.text);
  // A symbol keeps the box the browser gave it, whatever the width of its glyph in FigCraft.
  if (node.symbol) return { x: node.x, width: node.w, text: lines[0], autoResize: 'none' };
  const widest = Math.max(...lines.map(widthOf));
  if (lines.length > 1) {
    const atLeast = Math.ceil(widest);
    const joined = probesOf(node).slice(lines.length);
    const below = Math.min(...joined.map(widthOf));
    if (atLeast < below) {
      const room = node.align === 'left' ? Math.round(node.limit - node.x) : Math.ceil(node.w);
      const width = Math.max(atLeast, Math.min(room, Math.ceil(below) - 1));
      return { x: leftOf(node, width, node.w), width, text: lines.join(' '), autoResize: 'height' };
    }
  }
  const fitted = { x: leftOf(node, widest, node.w), width: widest, text: lines.join('\n'), autoResize: 'widthAndHeight' };
  // A long line that FigCraft draws a little wider or narrower than the browser gets the spacing that gives it the browser's width.
  const spare = lines.length === 1 ? node.w - widest : 0;
  if (Math.abs(spare) > NEAR_PX && Math.abs(spare) <= node.w * NEAR_SHARE && lines[0].length > 1) {
    return { ...fitted, x: node.x, width: node.w, letterSpacing: node.style.letterSpacing + spare / lines[0].length };
  }
  return fitted;
}
