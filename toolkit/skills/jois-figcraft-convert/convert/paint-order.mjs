// The order the browser paints in, and how the layers are made to follow it: where two drawn things overlap, the one the browser
// paints on top has to be the upper layer. A node's `key` is its place in the CSS painting order, as pairs of a band (the z-index;
// -0.5 for what is not positioned) and a place in the document, one pair for each stacking context around it. These functions run
// both in the page script and in Node, so they use nothing but each other.

export function compareKeys(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}

// -> the key of an element, and the keys that what it holds starts from. `context.flex` says that it is an item of a row or grid.
export function keysOf(style, context) {
  context.counter ??= { n: 0 };
  context.counter.n += 1;
  const ctx = context.ctx ?? [];
  const group = context.group ?? [];
  const positioned = style.position !== 'static';
  const auto = style.zIndex === 'auto';
  const forms = (!auto && (positioned || context.flex)) || style.position === 'fixed' || style.position === 'sticky' || Number(style.opacity) < 1
    || (style.transform ?? 'none') !== 'none' || (style.filter ?? 'none') !== 'none' || style.isolation === 'isolate';
  const key = forms || positioned
    ? [...ctx, auto ? 0 : Number(style.zIndex), context.counter.n]
    : [...group, -0.5, context.counter.n];
  return { key, ctx: forms ? key : ctx, group: forms || positioned ? key : group };
}

// -> the rectangles that a node itself paints, without what it holds.
export function inkOf(node) {
  if (node.kind === 'text') {
    const pitch = node.style.lineHeight;
    // The letters take the middle of their line, so that two lines set close do not count as overlapping.
    return node.lines.map((line, i) => ({ x: line.x, y: node.y + i * pitch + pitch * 0.15, w: line.w, h: pitch * 0.7 }));
  }
  if (node.kind !== 'box') return [node];
  const paint = node.paint;
  if (!paint) return [];
  if (paint.fill || paint.gradient || paint.image) return [node];
  const edge = paint.border ? Math.max(...paint.border.widths) : paint.outline?.width;
  if (!edge) return [];
  const { x, y, w, h } = node;
  return [{ x, y, w, h: edge }, { x, y: y + h - edge, w, h: edge }, { x, y, w: edge, h }, { x: x + w - edge, y, w: edge, h }];
}

export function cut(rect, clip) {
  if (!clip) return rect;
  const x = Math.max(rect.x, clip.x);
  const y = Math.max(rect.y, clip.y);
  return { x, y, w: Math.min(rect.x + rect.w, clip.x + clip.w) - x, h: Math.min(rect.y + rect.h, clip.y + clip.h) - y };
}

export function overlaps(a, b) {
  return Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
}

// -> what is painted under `root`, in the order of the layers: { rect, path }, `path` the nodes from the one under the root.
export function paintedIn(root) {
  const found = [];
  const visit = (node, path, clip) => {
    const here = [...path, node];
    if (node.key) {
      for (const ink of inkOf(node)) {
        const rect = cut(ink, clip);
        if (rect.w > 0 && rect.h > 0) found.push({ rect, path: here });
      }
    }
    const inner = node.clip ? cut(node, clip) : clip;
    for (const kid of node.kids ?? []) visit(kid, here, inner);
  };
  for (const kid of root.kids) visit(kid, [], null);
  return found;
}

// -> the first two painted things whose layers are the other way round than the browser paints them, or null.
export function wrongPair(painted) {
  for (let i = 0; i < painted.length; i += 1) {
    const a = painted[i];
    const first = a.path.at(-1);
    for (let j = i + 1; j < painted.length; j += 1) {
      const b = painted[j];
      const second = b.path.at(-1);
      if (first !== second && overlaps(a.rect, b.rect) && compareKeys(first.key, second.key) > 0) return [a, b];
    }
  }
  return null;
}

// Moves the nodes of a tree until its layers overlap as the browser paints them, each staying at its place. A node is reordered among
// its neighbours, or taken out of its wrapper to the nearest box where the order is right. A use of a component moves as a whole, and
// so does a box that clips what is moved. -> the nodes of the top.
export function inPaintOrder(nodes) {
  const root = { kids: nodes };
  for (let round = 0; round < 500; round += 1) {
    const pair = wrongPair(paintedIn(root));
    if (!pair) break;
    const [over, under] = pair;
    let depth = 0;
    while (depth < over.path.length && over.path[depth] === under.path[depth]) depth += 1;
    const parentOf = (path, at) => (at ? path[at - 1] : root);
    // One holds the other: what is painted beneath the box around it goes before that box.
    const inside = depth === over.path.length;
    const path = inside ? under.path : over.path;
    const top = inside ? over.path.length - 1 : depth;
    let at = path.length - 1;
    const mount = path.findIndex((node, i) => i >= top && node.mount);
    if (mount >= 0) at = mount;
    const out = (a, b) => a.x < b.x - 1 || a.y < b.y - 1 || a.x + a.w > b.x + b.w + 1 || a.y + a.h > b.y + b.h + 1;
    const clipper = path.findIndex((node, i) => i >= top && i < at && node.clip && out(path[at], node));
    if (clipper >= 0) at = clipper;
    const moved = path[at];
    const from = parentOf(path, at);
    const to = inside ? parentOf(over.path, over.path.length - 1) : parentOf(over.path, depth);
    const beside = inside ? over.path.at(-1) : under.path[depth];
    // Nothing is left to try where the box that would have to move is the one it has to move past.
    if (moved === beside) break;
    for (const node of path.slice(0, at)) if (node.opacity !== undefined && !to.kids.includes(node) && !over.path.slice(0, depth).includes(node)) moved.opacity = node.opacity * (moved.opacity ?? 1);
    from.kids.splice(from.kids.indexOf(moved), 1);
    to.kids.splice(to.kids.indexOf(beside) + (inside ? 0 : 1), 0, moved);
    moved.absolute = true;
  }
  return root.kids;
}
