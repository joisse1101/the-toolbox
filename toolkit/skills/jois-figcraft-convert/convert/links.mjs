// The links between screens, as FigCraft prototype links (a click on the layer opens the other frame).

import path from 'node:path';

// -> the screen path a link of `from` names, or null for one that does not name a screen, such as a web address or "#top".
export function targetOf(link, from) {
  if (/^[a-z][a-z0-9+.-]*:|^#|^\/\//i.test(link)) return null;
  let name = link.split(/[?#]/)[0];
  try {
    name = decodeURIComponent(name);
  } catch {
    return null;
  }
  return /\.dc\.html$/i.test(name) ? path.posix.join(path.posix.dirname(from), name) : null;
}

// `done` is [{ path, name, frameId, links: [{ id, link }] }]. -> { commands, unlinked: ['<screen> to <link>'] }
export function linkCommands(done) {
  const frames = new Map(done.map((screen) => [screen.path, screen.frameId]));
  const commands = [];
  const unlinked = [];
  for (const screen of done) {
    for (const { id, link } of screen.links) {
      const target = targetOf(link, screen.path);
      if (!target) continue;
      if (frames.has(target)) commands.push({ command: 'proto.interaction.add', params: { id, dest: frames.get(target) } });
      else unlinked.push(`${screen.name} to ${link}`);
    }
  }
  return { commands, unlinked };
}
