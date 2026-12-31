// How the borders and the outline of a box become layers: one stroke where FigCraft can draw it so, and thin boxes of their own where it
// cannot, for sides of different colours, a field set's gap behind its legend, a table's collapsed lines and an outline.

// The dash lengths that draw a border style, or none for a solid line.
export const dashesOf = (style, width) => (style === 'dashed' ? [width * 3, width * 3] : style === 'dotted' ? [width, width] : undefined);

const SIDES = ['Top', 'Right', 'Bottom', 'Left'];

const stroked = (color, weights, dashes) => {
  const props = { fills: [], strokes: [color], strokeAlign: 'inside', strokeWeight: Math.max(...weights) };
  SIDES.forEach((side, i) => (props[`stroke${side}Weight`] = weights[i]));
  if (dashes) props.dashes = dashes;
  return props;
};

// The used sides of a border: their colours and styles, each once.
const looks = ({ widths, colors, styles = [] }) => ({
  colors: [...new Set(colors.filter((color, i) => widths[i]))],
  styles: [...new Set(widths.map((width, i) => (width ? (styles[i] ?? 'solid') : null)).filter(Boolean))],
});

// Whether the border is the stroke of the box itself.
export const isStroke = (border) => {
  const { colors, styles } = looks(border);
  return colors.length === 1 && styles.length === 1 && !border.collapsed && !border.notch;
};

export function strokeProps(border) {
  const { widths } = border;
  const { colors, styles } = looks(border);
  const width = Math.max(...widths);
  const props = { strokes: colors, strokeAlign: 'inside', strokeWeight: width };
  if (new Set(widths).size > 1) SIDES.forEach((side, i) => (props[`stroke${side}Weight`] = widths[i]));
  const dashes = dashesOf(styles[0], width);
  if (dashes) props.dashes = dashes;
  return props;
}

// One side as a thin box from `from` to `to` along the box, `across` pixels from its top or left edge.
function piece(i, from, to, across, width, color, style) {
  const level = i % 2 === 0;
  const place = level ? { x: from, y: across, width: to - from, height: width } : { x: across, y: from, width, height: to - from };
  const dashes = dashesOf(style, width);
  const weights = [0, 0, 0, 0];
  weights[level ? 0 : 3] = width;
  return { type: 'rectangle', name: 'border', ...place, side: i, props: { ...(dashes ? stroked(color, weights, dashes) : { fills: [color] }), absolute: true } };
}

function sidePieces({ widths, colors, styles = [], collapsed, notch }, w, h) {
  const top = notch?.top ?? 0;
  return widths.flatMap((width, i) => {
    if (!width) return [];
    // A collapsed line lies on the edge of its cell, so that the two cells beside it draw the one line.
    const inward = collapsed ? width / 2 : 0;
    const across = [top - inward, w - width + inward, h - width + inward, 0 - inward][i];
    const [from, to] = i % 2 === 0 ? [0 - inward, w + inward] : [top - inward, h + inward];
    const make = (start, end) => piece(i, start, end, across, width, colors[i], styles[i]);
    return i === 0 && notch ? [make(from, notch.from), make(notch.to, to)].filter((p) => p.width > 0) : [make(from, to)];
  });
}

// An outline lies around its box, `offset` pixels away from it.
function outlineBox({ width, color, style, offset = 0 }, paint, w, h) {
  const out = width + offset;
  const props = { ...stroked(color, [width, width, width, width], dashesOf(style, width)), absolute: true };
  if (paint.radius) props.cornerRadius = paint.radius.map((r) => (r ? r + offset : 0));
  return { type: 'rectangle', name: 'outline', x: -out, y: -out, width: w + out * 2, height: h + out * 2, props };
}

// -> the layers that stand in the box, before its content, for what its own stroke cannot draw.
export function extraBoxes(paint, w, h) {
  if (!paint) return [];
  const sides = paint.border && !isStroke(paint.border) ? sidePieces(paint.border, w, h) : [];
  return [...sides, ...(paint.outline ? [outlineBox(paint.outline, paint, w, h)] : [])];
}
