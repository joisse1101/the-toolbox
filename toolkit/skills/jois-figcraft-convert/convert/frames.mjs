// Puts built screens into a FigCraft file: the pictures first, then one node.create for each screen, then, in a second run, the
// instances of components and the drawings, which FigCraft can only make at the top of a page and move from there.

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

// -> the commands that put frames back in the order they were first placed in, after some of them were built anew. `frames` are
// [{ id, page }] in order. They go with the next run on the file, because a run of their own would load and save it once more.
export const reorderCommands = (frames) => frames.map(({ id, page }) => ({ command: 'node.reparent', params: { ids: [id], parent: page } }));

// Inside an automatic layout the place comes from the layout, unless the layer stands outside its flow.
const placeOf = ({ record, parent, x, y }) => (parent.layout && !record.node.absolute ? {} : { x, y });

function instanceCommands(insert) {
  const { record: { node }, parent, index, page } = insert;
  const { id, size, props } = node.use;
  return [
    { command: 'page.select', params: { id: page } },
    // The new instance is selected, which the next commands rely on.
    { command: 'instance.create', params: { component: id, parent: parent.id } },
    { command: 'node.reparent', params: { parent: parent.id, index } },
    { command: 'node.set', params: { name: node.name, ...(node.absolute ? { absolute: true } : {}), ...placeOf(insert), ...size } },
    ...(Object.keys(props).length ? [{ command: 'instance.setProperties', params: { properties: props } }] : []),
  ];
}

function drawingCommands(insert) {
  const { record: { node }, parent, index, page } = insert;
  const place = placeOf(insert);
  return [
    // A drawing is imported onto the current page and selected there, which the next two commands rely on.
    { command: 'page.select', params: { id: page } },
    { command: 'file.import', params: { data: Buffer.from(node.markup).toString('base64'), name: 'drawing.svg' } },
    { command: 'node.reparent', params: { parent: parent.id, index } },
    { command: 'node.set', params: { name: node.name, ...(node.absolute ? { absolute: true } : {}), ...place } },
  ];
}

// Frames that an earlier run placed and that are built anew go first, so that the file holds each only once.
const removals = (frames) => frames.flatMap(({ page, id }) => [{ command: 'page.select', params: { id: page } }, { command: 'edit.delete', params: { ids: [id] } }]);

// `builds` is [{ build, page }], `page` the id of the page its frame goes on. The file is read from `input` when given and saved to
// `output`, without the frames of `remove`, [{ page, id }]. After it, every record of every build holds the id of its layer.
export async function placeScreens({ cli, work, builds, input, output, remove = [] }) {
  const first = [...pictureCommands(builds.map(({ build }) => build)), ...removals(remove)];
  const skipped = first.length;
  for (const { build, page } of builds) first.push({ command: 'node.create', params: { ...build.params, parent: page, select: false } });
  const made = await runScript({ cli, work, commands: first, input, output });
  builds.forEach(({ build }, i) => assignIds(build.record, made[skipped + i]));

  const inserts = builds.flatMap(({ build, page }) => build.inserts.map((insert) => ({ ...insert, page })));
  if (!inserts.length) return;
  const commands = [];
  const at = inserts.map((insert) => {
    const start = commands.length;
    commands.push(...(insert.record.instance ? instanceCommands(insert) : drawingCommands(insert)));
    return start + 1;
  });
  const results = await runScript({ cli, work, commands, input: output, output });
  inserts.forEach(({ record }, i) => (record.id = results[at[i]].id));
}
