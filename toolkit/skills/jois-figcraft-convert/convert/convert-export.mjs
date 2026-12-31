// The whole conversion: the design system first when one is given, then batch after batch into a working file beside the output, with a state file that lets a stopped run go on, then
// the links, the file and the report.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { findTool, TOOL } from '../../jois-story-plan/canvas-export/browser.mjs';
import { convertBatch } from './batch.mjs';
import { cacheKey, loadSystem, saveSystem } from './ds-cache.mjs';
import { countPages, makePages } from './canvas-pages.mjs';
import { convertDesignSystem, PAGE } from './ds-convert.mjs';
import { uncheckedSystem } from './ds-report.mjs';
import { openDesignSystem } from './ds-source.mjs';
import { layoutOf, openExport, Unusable, unpack } from './export-screens.mjs';
import { runScript } from './figcraft-run.mjs';
import { linkCommands } from './links.mjs';
import { withReader } from './read-screens.mjs';
import { reportText } from './report.mjs';
import { tidySystem } from './tidy.mjs';

export const EXIT = { good: 0, unusable: 1, usage: 2, poor: 3, notChecked: 4 };
export const BATCH = 9;
// Raised when what the converter builds changes, so that a stopped run of an older converter starts over.
const VERSION = 6;

export const reportFile = (out) => out.replace(/\.figcraft$/i, '') + '.report.md';

const readState = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

// -> the state of an earlier run of the same input, or that of a new one with a file that has its pages and notes.
async function startState({ cli, work, key, layout, system, say }) {
  const file = path.join(work, 'state.json');
  const earlier = readState(file);
  if (earlier?.key === key && fs.existsSync(path.join(work, `file-${earlier.turn}.figcraft`))) {
    say(`going on: ${earlier.done.length} of ${layout.screens.length} screens are already converted`);
    return earlier;
  }
  if (earlier) say('the input differs from that of the earlier run; starting over');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const made = await makePages({ cli, work, first: system ? [PAGE] : [], pages: layout.pages, output: path.join(work, 'file-0.figcraft') });
  return { key, turn: 0, dsPage: made.first[0], pages: made.pages, notes: made.notes, done: [] };
}

// A screen whose page the canvas does not list is not where it belongs, so it is not good.
const placed = (screen, found) => screen.unknownPage === undefined ? found
  : { ...found, result: 'poor', reasons: [`its page "${screen.unknownPage}" is not in the canvas's page list`, ...(found.reasons ?? [])] };

// A screen that cannot be converted must not take the rest of its batch with it.
async function convertEach(options, screens) {
  try {
    return [await convertBatch({ ...options, screens })];
  } catch (error) {
    if (screens.length > 1) return null;
    // A screen that FigCraft cannot link is still converted, as plain layers, and its uses say why.
    if (options.system && !options.plainOnly) return convertEach({ ...options, system: { ...options.system, catalog: structuredClone(options.before) }, plainOnly: 'FigCraft refused the instances of this screen' }, screens);
    return [{ done: [], failures: [{ path: screens[0].path, failed: error.message }], written: false }];
  }
}

async function addScreens({ state, screens, options, work, save }) {
  // The variants a batch adds are kept only when the batch is, so it works on a copy of the catalog.
  const system = state.system && { ...state.system, catalog: structuredClone(state.system.catalog), dsPage: state.dsPage };
  const input = path.join(work, `file-${state.turn}.figcraft`);
  const output = path.join(work, `file-${state.turn + 1}.figcraft`);
  const [result] = (await convertEach({ ...options, system, before: state.system?.catalog, input, output }, screens)) ?? [null];
  if (!result) {
    const failures = [];
    for (const screen of screens) failures.push(...(await addScreens({ state, screens: [screen], options, work, save })));
    return failures;
  }
  if (result.written) {
    state.turn += 1;
    state.done.push(...result.done);
    if (system) state.system.catalog = result.catalog;
    // The state names the new file before the old one goes, so that a run stopped at any point can go on.
    save();
    fs.rmSync(input, { force: true });
  }
  return result.failures;
}

// The uses of each main component on all the screens together.
function sumUsed(done) {
  const used = {};
  for (const screen of done) {
    for (const [id, [component, n]] of Object.entries(screen.of ?? {})) (used[id] ??= [component, 0])[1] += n;
  }
  return used;
}

// The uses that the end turned into plain layers are counted as such.
function countPlain(done, detached) {
  const reason = 'it holds other components and no second use shares its layout';
  for (const screen of done) {
    for (const id of detached) {
      const [component, n] = screen.of?.[id] ?? [];
      if (!n) continue;
      const entry = screen.uses[component];
      entry.instances -= n;
      entry.plain[reason] = (entry.plain[reason] ?? 0) + n;
    }
  }
}

async function finish({ cli, work, state, layout, out }) {
  const { commands, unlinked } = linkCommands(state.done);
  const input = path.join(work, `file-${state.turn}.figcraft`);
  const final = path.join(work, 'final.figcraft');
  const opening = layout.opening ? [{ command: 'page.setOpening', params: { id: state.pages[layout.opening] } }] : [];
  const results = await runScript({ cli, work, commands: [...commands, ...opening, { command: 'text.missingFonts', params: {} }], input, output: final });
  const tidied = state.system
    ? await tidySystem({ cli, work, catalog: state.system.catalog, pageId: state.dsPage, file: final, used: sumUsed(state.done) })
    : { removed: 0, detached: [] };
  countPlain(state.done, tidied.detached);
  fs.copyFileSync(final, out);
  const pages = layout.pages.length ? await countPages({ cli, work, file: out, layout, state }) : undefined;
  return { removed: tidied.removed, unlinked, pages, fonts: results.at(-1).families.map((f) => f.family) };
}

// The design system takes one turn of the working file, and a run that goes on after it keeps what it made.
async function addSystem({ state, system, runtime, pages, out, cli, work, save, say }) {
  if (!system || state.system) return;
  const input = path.join(work, `file-${state.turn}.figcraft`);
  const output = path.join(work, `file-${state.turn + 1}.figcraft`);
  const key = cacheKey({ system, before: pages, runtime });
  state.system = loadSystem(out, key, output);
  if (state.system) say('the design system is taken from an earlier run of the same input');
  else {
    state.system = await convertDesignSystem({ cli, work, system, runtime, pageId: state.dsPage, input, output, say });
    saveSystem(out, key, output, state.system);
  }
  state.turn += 1;
  save();
  fs.rmSync(input, { force: true });
}

function hashOf({ buffer, layout, system }) {
  const hash = crypto.createHash('sha256').update(buffer).update(JSON.stringify([VERSION, layout, system?.name ?? null]));
  for (const [name, content] of system?.files ?? []) hash.update(name).update(content());
  return hash.digest('hex');
}

// -> { code, screens, system, lines }. `say` gets the progress; `afterBatch` is called after each batch is saved.
export async function convertExport({ zip, designSystem, out, chosen = [], replace = false, cli, batch = BATCH, say = () => {}, afterBatch = () => {} }) {
  if (!/\.figcraft$/i.test(out)) throw new Unusable('the output file must end in .figcraft');
  if (fs.existsSync(out) && !replace) throw new Unusable(`${out} exists; add --replace to replace it`);
  const { buffer, entries } = zip ? openExport(zip) : { buffer: Buffer.alloc(0), entries: new Map() };
  const layout = zip ? layoutOf(entries, chosen) : { screens: [], pages: [] };
  const { screens } = layout;
  const system = designSystem ? openDesignSystem(designSystem) : null;
  const write = (parts) => {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(reportFile(out), reportText(parts));
    const results = [...parts.screens.map((s) => s.result), ...(parts.system ? [parts.system.result] : [])];
    const code = results.includes('poor') ? EXIT.poor : results.includes('not checked') ? EXIT.notChecked : EXIT.good;
    const lines = [...(parts.system ? [`design system: ${parts.system.result}`] : []), ...parts.screens.map((s) => `${s.name}: ${s.result}`), `report: ${reportFile(out)}`];
    return { code, screens: parts.screens, system: parts.system, lines };
  };
  const unchecked = (screen, reason) => ({ name: screen.name, result: 'not checked', reasons: [reason] });
  // The screens are read in the browser, so without it there is nothing to build from either.
  if (process.env.CANVAS_EXPORT_NO_BROWSER || !findTool()) {
    const reason = `${TOOL} was not found, so the screen could not be read; install it with: npm install -g @playwright/cli`;
    return write({ screens: screens.map((s) => placed(s, unchecked(s, reason))), system: system && uncheckedSystem(system, reason), written: false });
  }

  const work = `${path.resolve(out)}.work`;
  fs.mkdirSync(path.dirname(work), { recursive: true });
  const key = hashOf({ buffer, layout, system });
  const state = await startState({ cli, work, key, layout, system, say });
  const save = () => {
    const next = path.join(work, 'state.next.json');
    fs.writeFileSync(next, JSON.stringify(state));
    fs.renameSync(next, path.join(work, 'state.json'));
  };
  save();
  await addSystem({ state, system, runtime: entries, pages: [layout.pages, layout.notes], out, cli, work, save, say });
  const dir = path.join(work, 'export');
  unpack(entries, dir);
  const finished = new Set(state.done.map((s) => s.path));
  const waiting = screens.filter((s) => !finished.has(s.path));
  const failures = [];
  if (waiting.length) await withReader(dir, async (reader) => {
    for (let at = 0; at < waiting.length; at += batch) {
      const started = Date.now();
      const some = waiting.slice(at, at + batch);
      failures.push(...(await addScreens({ state, screens: some, options: { cli, work, reader, pages: state.pages }, work, save })));
      say(`converted ${finished.size + at + some.length} of ${screens.length} screens (${((Date.now() - started) / 1000 / some.length).toFixed(1)} s for each)`);
      await afterBatch(state);
    }
  });

  const written = state.done.length > 0 || Boolean(state.system);
  const found = written ? await finish({ cli, work, state, layout, out: path.resolve(out) }) : {};
  const variants = Object.values(state.system?.catalog.components ?? {}).reduce((n, c) => n + c.variants.length, 0);
  const result = write({
    added: Math.max(0, variants - (state.system?.made ?? 0) - (found.removed ?? 0)),
    screens: screens.map((screen) => placed(screen, state.done.find((d) => d.path === screen.path)
      ?? unchecked(screen, `not converted: ${failures.find((f) => f.path === screen.path)?.failed ?? 'unknown reason'}`))),
    system: state.system?.summary,
    written,
    ...found,
  });
  // A screen that was not converted is tried again by the next run.
  if (!failures.length) fs.rmSync(work, { recursive: true, force: true });
  return result;
}
