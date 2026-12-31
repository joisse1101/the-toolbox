// Whether a row or column of the drawn tree can be an automatic layout in FigCraft (design D4), and with which settings. Whether the
// result really stays in place is checked after the file is built.

const SAME = 1;
const same = (values) => values.every((value) => Math.abs(value - values[0]) <= SAME);

const ALONG = { horizontal: ['x', 'w', 3, 1], vertical: ['y', 'h', 0, 2] };
const ACROSS = { horizontal: ['y', 'h', 0, 2], vertical: ['x', 'w', 3, 1] };

// The boxes of the items as FigCraft will size them: a text takes the width it has there, not the one in the browser.
const directionOf = (dir, items) => {
  if (dir === 'row') return 'horizontal';
  if (dir === 'column') return 'vertical';
  if (same(items.map((i) => i.y + i.h / 2))) return 'horizontal';
  return same(items.map((i) => i.x)) ? 'vertical' : null;
};

// The layout of a box of a main component: that of its row or column, or of the one line of text it holds, sized by its content where
// the box is only as large as that and its padding. `found` is the layout of its own flex row or column, when it has one.
export function componentLayout(node, items, found) {
  const only = node.kids.length === 1 && node.kids[0].kind === 'text' && node.kids[0].lines.length === 1;
  let layout = found;
  if (!layout && only) {
    const [item] = items;
    const [left, right] = [item.x - node.x, node.x + node.w - item.x - item.w];
    const [top, bottom] = [item.y - node.y, node.y + node.h - item.y - item.h];
    if (Math.min(left, right, top, bottom) < -SAME) return null;
    const centred = Math.abs(left - right) <= SAME;
    layout = {
      layout: 'horizontal', gap: 0, padding: [top, right, bottom, left].map((v) => Math.max(0, v)),
      mainAlign: centred ? 'center' : 'min', crossAlign: 'min', sizingH: 'fixed', sizingV: 'fixed',
    };
  }
  if (!layout && !node.flow && node.kids.length > 1) layout = autoLayout(node, { dir: 'grid', justify: 'normal', padding: [0, 0, 0, 0] }, items);
  if (!layout) return null;
  // Only as large as its content: the style's own padding and borders around what it holds.
  const pad = node.pad ?? [0, 0, 0, 0];
  const across = layout.layout === 'horizontal';
  const total = (size) => items.reduce((sum, item) => sum + item[size], 0) + layout.gap * (items.length - 1);
  const most = (size) => Math.max(...items.map((item) => item[size]));
  const [w, h] = [across ? total('w') : most('w'), across ? most('h') : total('h')];
  const hugW = Math.abs(node.w - w - pad[1] - pad[3]) <= 2;
  const hugH = Math.abs(node.h - h - pad[0] - pad[2]) <= 2;
  node.hugW = hugW;
  node.hugH = hugH;
  return {
    ...layout,
    ...(hugW || hugH ? { padding: [hugH ? pad[0] : layout.padding[0], hugW ? pad[1] : layout.padding[1], hugH ? pad[2] : layout.padding[2], hugW ? pad[3] : layout.padding[3]] } : {}),
    sizingH: hugW ? 'hug' : 'fixed',
    sizingV: hugH ? 'hug' : 'fixed',
  };
}

// -> the node.set keys of the layout, or null when the items must keep fixed positions. `items` are the boxes of the items in order.
export function autoLayout(box, flow, items) {
  if (items.length < 2) return null;
  const direction = directionOf(flow.dir, items);
  if (!direction) return null;
  const [at, size, before, after] = ALONG[direction];
  const [crossAt, crossSize, crossBefore, crossAfter] = ACROSS[direction];
  const gaps = items.slice(1).map((item, i) => item[at] - items[i][at] - items[i][size]);
  if (!same(gaps) || gaps.some((gap) => gap < -SAME)) return null;

  const padding = [...flow.padding];
  const first = items[0][at] - box[at];
  const last = box[at] + box[size] - items.at(-1)[at] - items.at(-1)[size];
  let mainAlign = 'min';
  if (flow.justify === 'space-between') [mainAlign, padding[before], padding[after]] = ['spaceBetween', first, last];
  else if (flow.justify === 'center') [mainAlign, padding[before], padding[after]] = ['center', first - Math.min(first, last), last - Math.min(first, last)];
  else if (/end|right/.test(flow.justify)) [mainAlign, padding[after]] = ['max', last];
  else padding[before] = first;

  const starts = items.map((item) => item[crossAt] - box[crossAt]);
  const ends = items.map((item) => box[crossAt] + box[crossSize] - item[crossAt] - item[crossSize]);
  let crossAlign;
  if (same(starts)) [crossAlign, padding[crossBefore]] = ['min', starts[0]];
  else if (same(items.map((item) => item[crossAt] + item[crossSize] / 2))) {
    crossAlign = 'center';
    const middle = items[0][crossAt] + items[0][crossSize] / 2 - box[crossAt];
    [padding[crossBefore], padding[crossAfter]] = [Math.max(0, 2 * middle - box[crossSize]), Math.max(0, box[crossSize] - 2 * middle)];
  } else if (same(ends)) [crossAlign, padding[crossAfter]] = ['max', ends[0]];
  else return null;

  return {
    layout: direction,
    gap: mainAlign === 'spaceBetween' ? 0 : gaps.reduce((a, b) => a + b, 0) / gaps.length,
    padding: padding.map((value) => Math.max(0, value)),
    mainAlign,
    crossAlign,
    sizingH: 'fixed',
    sizingV: 'fixed',
  };
}
