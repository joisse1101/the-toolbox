// Puts built screens into a FigCraft file: the pictures first, then one node.create for each screen, then, in a second run, the
// drawings, which FigCraft can only make at the top of a page and move from there.

import { allRecords, assignIds, imageHash } from './build.mjs';
import { runScript } from './figcraft-run.mjs';

// The bytes of each picture, added to the file once: a placed and deleted layer leaves its picture behind for fills to name.
function pictureCommands(builds) {
  const pictures = new Map();
  for (const { record } of builds) {
    for (const { node } of allRecords(record)) {
      const data = node.kind === 'image' ? node.data : node.paint?.image?.data;
      if (data) pictures.set(imageHash(data), data);
    }
  }
  return [...pictures.values()].flatMap((data) => [{ command: 'image.place', params: { data, x: 0, y: 0 } }, { command: 'edit.delete', params: {} }]);
}

function drawingCommands({ record, parent, index, x, y, page }) {
  const { node } = record;
  // Inside an automatic layout the place comes from the layout, unless the drawing stands outside its flow.
  const place = parent.node.flow && parent.laid && !node.absolute ? {} : { x, y };
  return [
    // A drawing is imported onto the current page and selected there, which the next two commands rely on.
    { command: 'page.select', params: { id: page } },
    { command: 'file.import', params: { data: Buffer.from(node.markup).toString('base64'), name: 'drawing.svg' } },
    { command: 'node.reparent', params: { parent: parent.id, index } },
    { command: 'node.set', params: { name: node.name, ...(node.absolute ? { absolute: true } : {}), ...place } },
  ];
}

// `builds` is [{ build, page }], `page` the id of the page its frame goes on. The file is read from `input` when given and saved to
// `output`. After it, every record of every build holds the id of its layer.
export async function placeScreens({ cli, work, builds, input, output }) {
  const first = pictureCommands(builds.map(({ build }) => build));
  const skipped = first.length;
  for (const { build, page } of builds) first.push({ command: 'node.create', params: { ...build.params, parent: page, select: false } });
  const made = await runScript({ cli, work, commands: first, input, output });
  builds.forEach(({ build }, i) => assignIds(build.record, made[skipped + i]));

  const drawings = builds.flatMap(({ build, page }) => {
    for (const record of build.auto) record.laid = true;
    return build.drawings.map((drawing) => ({ ...drawing, page }));
  });
  if (!drawings.length) return;
  const results = await runScript({ cli, work, commands: drawings.flatMap(drawingCommands), input: output, output });
  drawings.forEach(({ record }, i) => (record.id = results[i * 4 + 1].id));
}
