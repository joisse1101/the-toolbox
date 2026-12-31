// Converts a design system into the page `Design system` of the working file (design D10): the tokens first, then the READMEs as
// documents and each component's examples beside its README. Screens come after it, so that what they use is already there.

import fs from 'node:fs';
import path from 'node:path';
import { placeComponent } from './ds-components.mjs';
import { readPreviews } from './ds-read.mjs';
import { summarize } from './ds-report.mjs';
import { familyList, familyListsOf, planTokens, tokenCommands } from './ds-tokens.mjs';
import { readDocument, runScript } from './figcraft-run.mjs';

export const PAGE = 'Design system';
const DOCUMENT_WIDTH = 600;
const BETWEEN = 100;

// -> the documents to make: the system's own README, and that of each component that has one.
export const documentsOf = (system) => [
  ...(system.readme === null ? [] : [{ name: system.name, markdown: system.readme, system: true }]),
  ...system.components.filter((c) => c.readme !== null).map((c) => ({ name: c.name, markdown: c.readme })),
];

// The file is read from `input`, which stays as it is, and saved to `output`. -> { tokens: { name: { id, value } },
// styles: { name: id }, catalog: { component: { id, variants } }, summary }. `runtime` may hold React for the previews.
export async function convertDesignSystem({ cli, work, system, runtime, pageId, input, output, say = () => {} }) {
  const started = Date.now();
  const colours = planTokens(system.tokens).variables.filter((v) => v.type === 'color').map((v) => v.token);
  const lists = familyListsOf(system.tokens);
  const { previews, fonts, drawn: shown } = await readPreviews({ system, runtime, work, colours, families: lists.map((list) => String(list)) });
  const families = new Map(lists.map((list, i) => [String(list), fonts?.[i]]));
  const plan = planTokens(system.tokens, (list) => families.get(String(list)) ?? familyList(list)[0], shown);

  const current = path.join(work, 'system.figcraft');
  const { commands, ids } = tokenCommands(plan, system.name);
  const tokenResults = await runScript({ cli, work, commands, input, output: current });
  const made = ids(tokenResults);
  const tokens = Object.fromEntries(plan.variables.filter((v) => v.type === 'color').map((v) => [v.token, { id: made.variables[v.name], value: v.resolved }]));

  const documents = documentsOf(system);
  const placed = documents.length
    ? await runScript({ cli, work, commands: documents.map((d, i) => ({ command: 'node.create', params: { type: 'document', name: d.name, markdown: d.markdown, parent: pageId, x: d.system ? -1400 : -700, y: i * BETWEEN, width: DOCUMENT_WIDTH, select: false } })), input: current, output: current })
    : [];
  const read = path.join(work, 'system.json');
  await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: current, output: read });
  const heights = new Map(documents.map((d, i) => [d.system ? null : d.name, { id: placed[i].id, height: readDocument(read).nodes[placed[i].id].height }]));

  const catalog = {};
  const results = [];
  const moves = [];
  let top = 0;
  for (const { name } of system.components) {
    const preview = previews[name];
    const document = heights.get(name);
    let height = 0;
    if (preview.error) results.push({ name, result: 'not converted', reasons: [preview.error] });
    else {
      // A component that cannot be built must leave the file as it was.
      const next = path.join(work, 'component.figcraft');
      try {
        const built = await placeComponent({ cli, work, component: name, preview, tokens, pageId, top, input: current, output: next });
        fs.copyFileSync(next, current);
        catalog[name] = built.entry;
        height = built.height;
        results.push({ name, result: built.result, reasons: built.reasons, notes: built.notes, bound: built.bound, whole: preview.whole });
      } catch (error) {
        results.push({ name, result: 'not converted', reasons: [error.message] });
      }
    }
    if (document) moves.push({ command: 'node.set', params: { ids: [document.id], y: top } });
    top += Math.max(height, document?.height ?? 0) + BETWEEN;
    say(`design system: ${results.length} of ${system.components.length} components`);
  }
  await runScript({ cli, work, commands: moves, input: current, output });

  const final = path.join(work, 'system.json');
  await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: output, output: final });
  const summary = summarize({
    system, plan, results, documents, doc: readDocument(final), pageId,
    missingFonts: Object.values(previews).flatMap((p) => p.missing ?? []),
    dropped: Object.entries(previews).flatMap(([name, p]) => (p.dropped ?? []).map((item) => `${name}: ${item}`)),
    seconds: Math.round((Date.now() - started) / 1000),
  });
  return { tokens, styles: made.styles, catalog, summary };
}
