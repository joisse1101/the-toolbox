// The whole conversion: batch after batch into a working file beside the output, with a state file that lets a stopped run go on, then
// the links, the file and the report.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { findTool, TOOL } from '../../jois-story-plan/canvas-export/browser.mjs';
import { convertBatch } from './batch.mjs';
import { openExport, screensOf, Unusable, unpack } from './export-screens.mjs';
import { runScript } from './figcraft-run.mjs';
import { linkCommands } from './links.mjs';
import { withReader } from './read-screens.mjs';
import { reportText } from './report.mjs';

export const EXIT = { good: 0, unusable: 1, usage: 2, poor: 3, notChecked: 4 };
export const BATCH = 9;
// Raised when what the converter builds changes, so that a stopped run of an older converter starts over.
const VERSION = 1;

export const reportFile = (out) => out.replace(/\.figcraft$/i, '') + '.report.md';

const readState = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

// -> the state of an earlier run of the same input, or that of a new one with an empty file that has its pages.
async function startState({ cli, work, key, screens, say }) {
  const file = path.join(work, 'state.json');
  const earlier = readState(file);
  if (earlier?.key === key && fs.existsSync(path.join(work, `file-${earlier.turn}.figcraft`))) {
    say(`going on: ${earlier.done.length} of ${screens.length} screens are already converted`);
    return earlier;
  }
  if (earlier) say('the export or the chosen screens differ from those of the earlier run; starting over');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const names = [...new Set(screens.map((s) => s.page))];
  // The new document has an empty "Page 1", which the file does not need.
  const commands = [...names.map((name) => ({ command: 'page.add', params: { name } })), { command: 'page.delete', params: { id: 1 } }];
  const results = await runScript({ cli, work, commands, output: path.join(work, 'file-0.figcraft') });
  return { key, turn: 0, pages: Object.fromEntries(names.map((name, i) => [name, results[i].id])), done: [] };
}

// A screen that cannot be converted must not take the rest of its batch with it.
async function convertEach(options, screens) {
  try {
    return [await convertBatch({ ...options, screens })];
  } catch (error) {
    if (screens.length === 1) return [{ done: [], failures: [{ path: screens[0].path, failed: error.message }], written: false }];
    return null;
  }
}

async function addScreens({ state, screens, options, work, save }) {
  const input = path.join(work, `file-${state.turn}.figcraft`);
  const output = path.join(work, `file-${state.turn + 1}.figcraft`);
  const [result] = (await convertEach({ ...options, input, output }, screens)) ?? [null];
  if (!result) {
    const failures = [];
    for (const screen of screens) failures.push(...(await addScreens({ state, screens: [screen], options, work, save })));
    return failures;
  }
  if (result.written) {
    state.turn += 1;
    state.done.push(...result.done);
    // The state names the new file before the old one goes, so that a run stopped at any point can go on.
    save();
    fs.rmSync(input, { force: true });
  }
  return result.failures;
}

async function finish({ cli, work, state, out }) {
  const { commands, unlinked } = linkCommands(state.done);
  const input = path.join(work, `file-${state.turn}.figcraft`);
  const final = path.join(work, 'final.figcraft');
  const results = await runScript({ cli, work, commands: [...commands, { command: 'text.missingFonts', params: {} }], input, output: final });
  fs.copyFileSync(final, out);
  return { unlinked, fonts: results.at(-1).families.map((f) => f.family) };
}

// -> { code, screens, lines }. `say` gets the progress; `afterBatch` is called after each batch is saved.
export async function convertExport({ zip, out, chosen = [], replace = false, cli, batch = BATCH, say = () => {}, afterBatch = () => {} }) {
  if (!/\.figcraft$/i.test(out)) throw new Unusable('the output file must end in .figcraft');
  if (fs.existsSync(out) && !replace) throw new Unusable(`${out} exists; add --replace to replace it`);
  const { buffer, entries } = openExport(zip);
  const screens = screensOf(entries, chosen);
  const write = (parts) => {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(reportFile(out), reportText(parts));
    const results = parts.screens.map((s) => s.result);
    const code = results.includes('poor') ? EXIT.poor : results.includes('not checked') ? EXIT.notChecked : EXIT.good;
    return { code, screens: parts.screens, lines: [...parts.screens.map((s) => `${s.name}: ${s.result}`), `report: ${reportFile(out)}`] };
  };
  const unchecked = (screen, reason) => ({ name: screen.name, result: 'not checked', reasons: [reason] });
  // The screens are read in the browser, so without it there is nothing to build from either.
  if (process.env.CANVAS_EXPORT_NO_BROWSER || !findTool()) {
    const reason = `${TOOL} was not found, so the screen could not be read; install it with: npm install -g @playwright/cli`;
    return write({ screens: screens.map((s) => unchecked(s, reason)), written: false });
  }

  const work = `${path.resolve(out)}.work`;
  fs.mkdirSync(path.dirname(work), { recursive: true });
  const key = crypto.createHash('sha256').update(buffer).update(JSON.stringify([VERSION, screens])).digest('hex');
  const state = await startState({ cli, work, key, screens, say });
  const save = () => {
    const next = path.join(work, 'state.next.json');
    fs.writeFileSync(next, JSON.stringify(state));
    fs.renameSync(next, path.join(work, 'state.json'));
  };
  save();
  const dir = path.join(work, 'export');
  unpack(entries, dir);
  const finished = new Set(state.done.map((s) => s.path));
  const waiting = screens.filter((s) => !finished.has(s.path));
  const failures = [];
  await withReader(dir, async (reader) => {
    for (let at = 0; at < waiting.length; at += batch) {
      const started = Date.now();
      const some = waiting.slice(at, at + batch);
      failures.push(...(await addScreens({ state, screens: some, options: { cli, work, reader, pages: state.pages }, work, save })));
      say(`converted ${finished.size + at + some.length} of ${screens.length} screens (${((Date.now() - started) / 1000 / some.length).toFixed(1)} s for each)`);
      await afterBatch(state);
    }
  });

  const found = state.done.length ? await finish({ cli, work, state, out: path.resolve(out) }) : {};
  const result = write({
    screens: screens.map((screen) => state.done.find((d) => d.path === screen.path)
      ?? unchecked(screen, `not converted: ${failures.find((f) => f.path === screen.path)?.failed ?? 'unknown reason'}`)),
    written: state.done.length > 0,
    ...found,
  });
  // A screen that was not converted is tried again by the next run.
  if (!failures.length) fs.rmSync(work, { recursive: true, force: true });
  return result;
}
