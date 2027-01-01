// How the borders and the outline of a box become layers: one stroke where FigCraft can draw it so, and thin boxes of their own where it
// cannot, for sides of different colours, a field set's gap behind its legend, a table's collapsed lines and an outline. Where the
// box is rounded, such a layer is a filled path that follows the corners; otherwise it is a straight bar.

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

// A corner radius up to this size looks square.
const SQUARE = 2;

// Whether the sides of a box's border that are drawn apart have to follow rounded corners. Dashes cannot be filled, and CSS leaves
// the corners of collapsed lines square.
export const roundedSides = ({ border, radius }) => Boolean(border) && !isStroke(border) && !border.collapsed
  && Boolean(radius?.some((r) => r > SQUARE)) && !border.widths.some((width, i) => width && dashesOf(border.styles?.[i], width));

// The radii of a box as CSS draws them: all are made smaller alike until two neighbours fit along their side.
function fitted(radius, w, h) {
  const [tl, tr, br, bl] = radius;
  const f = Math.min(1, ...[[w, tl + tr], [h, tr + br], [w, br + bl], [h, bl + tl]].map(([room, used]) => (used ? room / used : 1)));
  return radius.map((r) => r * f);
}

// One corner, seen as the top left one: `x` along the level side from the corner, `y` along the upright side. `upright` and `level`
// are the widths of those sides. The two share it along the line from the outer corner to the inner one, as the browser does.
// -> { outer, inner } arcs, each with its ellipse and the angle (0 on the upright side, 90 degrees on the level one) of that line.
function corner(r, upright, level) {
  const arc = (cx, cy, a, b) => {
    let [from, to] = [0, Math.PI / 2];
    for (let i = 0; i < 40; i += 1) {
      const t = (from + to) / 2;
      if ((cx - a * Math.cos(t)) * level - (cy - b * Math.sin(t)) * upright > 0) to = t;
      else from = t;
    }
    return { cx, cy, a, b, split: (from + to) / 2 };
  };
  const round = r > upright && r > level;
  return { outer: arc(r, r, r, r), inner: round ? arc(r, r, r - upright, r - level) : arc(upright, level, 0, 0) };
}

const point = ({ cx, cy, a, b }, t) => [cx - a * Math.cos(t), cy - b * Math.sin(t)];

// The cubic curve along an arc from angle `t1` to `t2`.
function curve(arc, t1, t2) {
  const k = (4 / 3) * Math.tan((t2 - t1) / 4);
  const [p1, p2] = [point(arc, t1), point(arc, t2)];
  const along = (t) => [arc.a * Math.sin(t), -arc.b * Math.cos(t)];
  const [d1, d2] = [along(t1), along(t2)];
  return [p1, [p1[0] + k * d1[0], p1[1] + k * d1[1]], [p2[0] - k * d2[0], p2[1] - k * d2[1]], p2];
}

// The two corners of each side, clockwise, and whether the side is the level one there. Corners go clockwise from the top left.
const ENDS = [[[0, true], [1, true]], [[1, false], [2, false]], [[2, true], [3, true]], [[3, false], [0, false]]];

// -> the outline of side `i` as a list of segments, each one point (a line to it) or a cubic curve. `notch` cuts the top side short.
function sideShapes(i, widths, radius, w, h, notch) {
  const [top, right, bottom, left] = widths;
  const corners = fitted(radius, w, h).map((r, k) => corner(r, [left, right, right, left][k], [top, top, bottom, bottom][k]));
  const place = (k) => ([x, y]) => [k === 1 || k === 2 ? w - x : x, k > 1 ? h - y : y];
  const part = ([k, level], name, outward) => {
    const arc = corners[k][name];
    const end = level ? Math.PI / 2 : 0;
    return curve(arc, outward ? arc.split : end, outward ? end : arc.split).map(place(k));
  };
  const [first, second] = ENDS[i];
  if (i === 0 && notch) {
    // The legend of a field set stands in a gap of its top side, which leaves two shapes.
    const half = (end, x) => [part(end, 'outer', true), [[x, 0]], [[x, top]], part(end, 'inner', false)];
    return [half(first, notch.from), half(second, notch.to)].filter((shape, side) => (side ? notch.to < w : notch.from > 0));
  }
  return [[part(first, 'outer', true), part(second, 'outer', false), part(second, 'inner', true), part(first, 'inner', false)]];
}

// -> { x, y, width, height, path }: the box that the shape covers and its path from the corner of that box.
function pathOf(segments) {
  const covered = [];
  let at = null;
  for (const segment of segments) {
    if (segment.length === 4) {
      for (let n = 0; n <= 32; n += 1) {
        const t = n / 32;
        const u = 1 - t;
        covered.push([0, 1].map((d) => u ** 3 * segment[0][d] + 3 * u * u * t * segment[1][d] + 3 * u * t * t * segment[2][d] + t ** 3 * segment[3][d]));
      }
    } else covered.push(segment[0]);
  }
  const [x, y] = [0, 1].map((d) => Math.min(...covered.map((p) => p[d])));
  const [width, height] = [0, 1].map((d) => Math.max(...covered.map((p) => p[d])) - [x, y][d]);
  const of = ([px, py]) => `${Math.round((px - x) * 1000) / 1000} ${Math.round((py - y) * 1000) / 1000}`;
  const path = segments.map((segment) => {
    const start = segment[0];
    const move = at ? (of(at) === of(start) ? '' : `L${of(start)} `) : `M${of(start)} `;
    at = segment.at(-1);
    return `${move}${segment.length === 4 ? `C${segment.slice(1).map(of).join(' ')}` : ''}`.trim();
  }).filter(Boolean).join(' ');
  return { x, y, width, height, path: `${path} Z` };
}

function roundedPieces({ border: { widths, colors, notch }, radius }, w, h) {
  const top = notch?.top ?? 0;
  const gap = notch ? { from: notch.from, to: notch.to } : null;
  return widths.flatMap((width, i) => (width ? sideShapes(i, widths, radius, w, h - top, gap).map((shape) => {
    const { x, y, ...placed } = pathOf(shape);
    return { type: 'vector', name: 'border', x, y: y + top, ...placed, side: i, props: { fills: [colors[i]], strokes: [], absolute: true } };
  }) : []));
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
  const apart = paint.border && !isStroke(paint.border);
  const sides = !apart ? [] : roundedSides(paint) ? roundedPieces(paint, w, h) : sidePieces(paint.border, w, h);
  return [...sides, ...(paint.outline ? [outlineBox(paint.outline, paint, w, h)] : [])];
}
