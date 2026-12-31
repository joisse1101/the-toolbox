// How much of the screens is linked to the design system: the uses of each component, the instances placed and why the rest stayed
// plain layers, and the values bound to tokens, with the plain ones that equal a token.

const add = (into, key, n = 1) => (into[key] = (into[key] ?? 0) + n);

// -> { component: { uses, instances, plain: { reason: count } } } of the drawn tree of a screen, after its instances are placed.
export function usesOf(nodes, found = {}, seen = new Set()) {
  for (const node of nodes) {
    const { mount } = node;
    // A component that draws several elements is one use.
    if (mount && !(mount.id !== undefined && seen.has(mount.id))) {
      if (mount.id !== undefined) seen.add(mount.id);
      const entry = (found[mount.component ?? '(fits more than one)'] ??= { uses: 0, instances: 0, plain: {} });
      entry.uses += 1;
      if (node.use) entry.instances += 1;
      else add(entry.plain, mount.reason ?? 'no component could be made for it');
    }
    usesOf(node.kids ?? [], found, seen);
  }
  return found;
}

// -> { id of a main component: [its component, how many uses of the tree are instances of it] }
export function variantsUsed(nodes, found = {}) {
  for (const { use, kids } of nodes) {
    if (use) (found[use.id] ??= [use.component, 0])[1] += 1;
    variantsUsed(kids ?? [], found);
  }
  return found;
}

// -> the links of the layers of a frame. A link inside an instance goes to the instance, whose layers belong to its component.
export function linkedLinks(record) {
  const inside = (at) => (at.node.link ? at.node.link : at.children.map(inside).find(Boolean));
  const visit = (at) => {
    if (at.instance) {
      const link = inside(at);
      return link ? [{ id: at.id, link }] : [];
    }
    return [...(at.node.link ? [{ id: at.id, link: at.node.link }] : []), ...at.children.flatMap(visit)];
  };
  return visit(record);
}

// `screens` are the screens of the report with their `uses`, `bound`, `plain` and `equal`; `added` the variants made for them.
export function linkLines(screens, added) {
  const uses = {};
  const equal = {};
  let [bound, plain] = [0, 0];
  for (const screen of screens) {
    for (const [name, entry] of Object.entries(screen.uses ?? {})) {
      const total = (uses[name] ??= { uses: 0, instances: 0, plain: {} });
      total.uses += entry.uses;
      total.instances += entry.instances;
      for (const [reason, n] of Object.entries(entry.plain)) add(total.plain, reason, n);
    }
    for (const [key, n] of Object.entries(screen.equal ?? {})) add(equal, key, n);
    bound += screen.bound ?? 0;
    plain += screen.plain ?? 0;
  }
  const lines = ['', '## Components on the screens', ''];
  for (const [name, { uses: n, instances, plain: reasons }] of Object.entries(uses).sort()) {
    const why = Object.entries(reasons).map(([reason, count]) => `${count} because ${reason}`);
    lines.push(`- ${name}: ${n} uses, ${instances} instances, ${n - instances} plain${why.length ? ` (${why.join('; ')})` : ''}`);
  }
  if (!Object.keys(uses).length) lines.push('No screen uses a component.');
  lines.push(`Variants added for the screens: ${added}`);
  lines.push('', '## Tokens on the screens', '', `Values bound to a token: ${bound}`, `Plain values: ${plain}`);
  const listed = Object.entries(equal).sort(([, a], [, b]) => b - a);
  if (listed.length) lines.push('', 'Plain values that equal a token:', ...listed.map(([key, n]) => `- ${key}: ${n}`));
  return lines;
}
