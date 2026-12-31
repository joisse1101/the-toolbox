// The pages of the file: one for each canvas page, in the canvas's order, with the titles and notes that lie between the screens as text
// layers at their place. And what the report says of each page.

import path from 'node:path';
import { measure } from './batch.mjs';
import { textProps } from './fit.mjs';
import { readDocument, runScript } from './figcraft-run.mjs';

// A title is one bold line of 72 px that shrinks to fit its width; a note is a paragraph as wide as it is on the canvas.
const TITLE = { family: 'Inter', size: 72, weight: 700, color: '#1f1f1fff', lineHeight: 87, letterSpacing: 0 };
const NOTE = { family: 'Inter', size: 14, weight: 400, color: '#1f1f1fff', lineHeight: 20, letterSpacing: 0 };
const NOTE_WIDTH = 240;

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

async function noteCommands(cli, work, pages, ids) {
  const titles = pages.flatMap((p) => p.notes.filter((n) => n.title)).map((n) => ({ style: TITLE, lines: [{ text: oneLine(n.text) }] }));
  const widthOf = await measure(cli, work, titles);
  return pages.flatMap((page) =>
    page.notes.map((note) => {
      const place = { type: 'text', parent: ids[page.id], x: note.x, y: note.y, select: false };
      if (!note.title) return { ...place, width: note.width ?? NOTE_WIDTH, text: note.text, props: { ...textProps(NOTE, 'left'), textAutoResize: 'height' } };
      const text = oneLine(note.text);
      const wide = widthOf({ style: TITLE }, text);
      const size = note.maxWidth && wide > note.maxWidth ? Math.floor((TITLE.size * note.maxWidth) / wide) : TITLE.size;
      const style = { ...TITLE, size, lineHeight: Math.round((TITLE.lineHeight * size) / TITLE.size) };
      return { ...place, text, props: { ...textProps(style, 'left'), textAutoResize: 'widthAndHeight' } };
    }).map((params) => ({ command: 'node.create', params })));
}

// Makes the pages in a new file at `output`, after those named in `first`. -> { first: [ids], pages: { canvas id: page id },
// notes: { canvas id: [layer ids] } }
export async function makePages({ cli, work, first = [], pages, output }) {
  const names = [...first, ...pages.map((p) => p.name)];
  // The new document has an empty "Page 1", which the file does not need.
  const added = [...names.map((name) => ({ command: 'page.add', params: { name } })), { command: 'page.delete', params: { id: 1 } }];
  const results = await runScript({ cli, work, commands: added, output });
  const all = results.slice(0, names.length).map((result) => result.id);
  const ids = Object.fromEntries(pages.map((page, i) => [page.id, all[first.length + i]]));
  const commands = await noteCommands(cli, work, pages, ids);
  const made = commands.length ? await runScript({ cli, work, commands, input: output, output }) : [];
  let at = 0;
  const notes = Object.fromEntries(pages.map((page) => [page.id, page.notes.map(() => made[at++].id)]));
  return { first: all.slice(0, first.length), pages: ids, notes };
}

// -> for each canvas page the number of screens and notes in the export and in the finished file.
export async function countPages({ cli, work, file, layout, state }) {
  const output = path.join(work, 'final.json');
  await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: file, output });
  const { nodes } = readDocument(output);
  return layout.pages.map((page) => {
    const id = state.pages[page.id];
    const there = (layer) => nodes[layer]?.parent === id;
    const screens = layout.screens.filter((s) => s.page === page.id);
    return {
      name: page.name,
      screens: screens.length,
      screensInFile: screens.filter((s) => there(state.done.find((d) => d.path === s.path)?.frameId)).length,
      notes: page.notes.length,
      notesInFile: state.notes[page.id].filter(there).length,
    };
  });
}

export const pageLines = (pages) => [
  '', '## Pages', '',
  ...pages.map((p) => `- ${p.name}: ${p.screens} screens in the export, ${p.screensInFile} in the file; ${p.notes} notes in the export, ${p.notesInFile} in the file`),
];
