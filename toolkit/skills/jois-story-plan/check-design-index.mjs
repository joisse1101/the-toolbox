// Checks the story index of a design against the backlog and changes no file. Usage, with nothing on stdin:
//   node <skill folder>/check-design-index.mjs <backlog name> [--json]
// It reads <data folder>/<backlog>/design-index.csv, designs.json and user-stories.csv itself, and matches by story ID and exact
// criterion text. It prints a canvases section (one line per Canvas value the rows use: name -> FigCraft file; name -> unresolved
// on this machine, when no designs.json defines it or the file is missing; or an old claude.ai canvas or link, marked as such;
// resolved with every designs.json of the data folder, see resolveCanvas, and a relative path against the current folder) after the
// stale findings (changed, missing and new stories) and the coverage findings (a criterion with no
// artboard; a failure criterion with no error artboard). A story is `new` only when it is in the scope of a designs.json entry, so a
// migrated story whose canvas designs.json does not list is checked for changed and missing only. A missing design-index.csv counts
// as no rows when designs.json exists; with neither file there is no design to check. A story marked No design (noDesign) is
// skipped by every check, rows or none, and listed in a `skipped` line (and the `skipped` key of --json) by Title.
// Exit codes, as read-diagrams.mjs has them: 0 when the check ran (findings or none, they are printed), 1 when it could not run
// (an unreadable file, no backlog, no design), 2 for a wrong command line. An unresolved canvas name is information, not a failure. The data folder is the .plans folder in the current
// folder (see lib/skill-support/resolve-data-dir.mjs). The jois-story-plan copy of this script is the same file.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadBacklog } from './lib/backlog/model.mjs';
import { IndexError, parseDesignIndexCsv } from './lib/design/design-index-csv.mjs';
import { buildDesignIndex, checkCoverage, compareIndex, parseDesigns, resolveCanvas, storiesInDesigns } from './lib/skill-support/design-index.mjs';
import { dataDirOrThrow } from './lib/skill-support/resolve-data-dir.mjs';
import { initialsOf } from './lib/skill-support/backlog-initials.mjs';
import { backlogDir, backlogFile } from './lib/storage/backlog-paths.mjs';
import { shown } from './lib/skill-support/paths.mjs';

const INDEX_FILE = 'design-index.csv';
const DESIGNS_FILE = 'designs.json';
const CONVERT = 'convert it with jois-figcraft-convert';
// The parsed designs.json of every backlog folder of the data folder, by folder name. A missing or unreadable file adds nothing.
function readAllDesigns(dataDir) {
  const byBacklog = new Map();
  for (const entry of fs.readdirSync(dataDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    try {
      byBacklog.set(entry.name, parseDesigns(fs.readFileSync(path.join(dataDir, entry.name, DESIGNS_FILE), 'utf8')));
    } catch {
      // no canvases for this backlog
    }
  }
  return byBacklog;
}

// What the canvases section says about one Canvas value, from resolveCanvas's answer. `root` is the project root, which a
// relative path starts at. -> { canvas, kind: 'file' | 'old' | 'link' | 'unresolved', file?, url? }; an unresolved canvas with
// a `file` is one whose file is missing.
export function canvasState(canvas, found, root) {
  if (found.kind === 'unresolved') return { canvas, kind: 'unresolved' };
  if (found.kind !== 'file') return { canvas, kind: found.kind, url: found.url };
  const exists = fs.statSync(path.resolve(root, found.file), { throwIfNoEntry: false })?.isFile();
  return { canvas, kind: exists ? 'file' : 'unresolved', file: found.file };
}

export function canvasLine(c) {
  if (c.kind === 'file') return `${c.canvas} -> ${c.file}`;
  if (c.kind === 'old') return `${c.canvas} -> ${c.url} (old canvas: ${CONVERT})`;
  if (c.kind === 'link') return `${c.canvas} -> ${c.url} (old link: ${CONVERT})`;
  return `${c.canvas} -> unresolved on this machine${c.file ? ` (the file is missing: ${c.file})` : ''}`;
}

// -> { ok: true, backlog, stale, coverage, canvases } or { ok: false, errors }. Reads only.
// canvases: one canvasState per distinct Canvas value of the rows, in row order.
export function checkDesignIndex({ dataDir = dataDirOrThrow(), root = path.dirname(dataDir), name }) {
  let dir;
  let csvPath;
  try {
    dir = backlogDir(dataDir, name);
    csvPath = backlogFile(dataDir, name, 'backlog');
  } catch (err) {
    return { ok: false, errors: [err.message] };
  }
  const backlog = path.basename(dir);
  if (!fs.existsSync(csvPath)) return { ok: false, errors: [`There is no backlog ${backlog}: ${shown(dataDir, csvPath)} was not found.`] };
  const indexPath = path.join(dir, INDEX_FILE);
  const designsPath = path.join(dir, DESIGNS_FILE);
  if (!fs.existsSync(indexPath) && !fs.existsSync(designsPath)) {
    return { ok: false, errors: [`There is no design for ${backlog}: neither ${shown(dataDir, indexPath)} nor ${shown(dataDir, designsPath)} exists. Run jois-story-design first.`] };
  }
  let rows = [];
  if (fs.existsSync(indexPath)) {
    try {
      rows = parseDesignIndexCsv(fs.readFileSync(indexPath, 'utf8'));
    } catch (err) {
      if (err instanceof IndexError) return { ok: false, errors: [`${shown(dataDir, indexPath)} cannot be read: ${err.message}`] };
      throw err;
    }
  }
  let designs = [];
  const designsByBacklog = readAllDesigns(dataDir);
  if (fs.existsSync(designsPath)) {
    try {
      const own = parseDesigns(fs.readFileSync(designsPath, 'utf8'));
      designs = own.designs;
      designsByBacklog.set(backlog, own);
    } catch (err) {
      return { ok: false, errors: [`${shown(dataDir, designsPath)} cannot be read: ${err.message}`] };
    }
  }
  const { stories } = loadBacklog(fs.readFileSync(csvPath, 'utf8'), { initials: initialsOf(dataDir, backlog) });
  const index = buildDesignIndex(rows);
  const canvases = [...new Set(rows.map((r) => r.canvas))].map((canvas) => canvasState(canvas, resolveCanvas(canvas, designsByBacklog, backlog), root));
  // A story marked No design is left out of every check above. It is listed so the caller can name it.
  const indexed = new Set(rows.map((r) => r.storyId));
  const skipped = [...new Set([...storiesInDesigns(stories, designs), ...stories.filter((s) => indexed.has(s.code))])]
    .filter((s) => s.noDesign)
    .map((s) => ({ storyId: s.code, title: s.title.trim() }));
  return { ok: true, backlog, stale: compareIndex(index, stories, designs), coverage: checkCoverage(index, stories), skipped, canvases };
}

export function formatCheck(r) {
  const lines = [];
  for (const c of r.stale.changed) {
    lines.push(`changed: ${c.storyId} "${c.title}" was reworded since the index was written`);
    if (c.oldTitle !== null) lines.push(`  title was "${c.oldTitle}"`);
    for (const t of c.removed) lines.push(`  old (in the index, not in the backlog): ${t}`);
    for (const t of c.added) lines.push(`  new (in the backlog, not in the index): ${t}`);
  }
  for (const s of r.stale.missing) lines.push(`missing: ${s.storyId} "${s.title}" is no longer in the backlog (deleted, split or moved)`);
  for (const s of r.stale.new) lines.push(`new: ${s.storyId} "${s.title}" is in the designed scope and has no rows in the index`);
  for (const p of r.coverage.noArtboard) lines.push(`no artboard: ${p.storyId} "${p.story}": ${p.criterion}`);
  for (const p of r.coverage.noErrorArtboard) lines.push(`no error artboard: ${p.storyId} "${p.story}": ${p.criterion}`);
  const count = lines.filter((l) => !l.startsWith('  ')).length;
  const summary = lines.length ? `${count} finding${count === 1 ? '' : 's'}:\n${lines.join('\n')}` : 'no findings: the index matches the backlog and every criterion has its artboards.';
  const skipped = (r.skipped ?? []).map((s) => `${s.storyId} "${s.title}"`);
  const skippedLine = skipped.length ? `\nskipped (marked No design, left out of every check): ${skipped.join(', ')}` : '';
  const canvases = r.canvases ?? [];
  if (canvases.length === 0) return `${summary}${skippedLine}`;
  const canvasLines = canvases.map(canvasLine);
  return `${summary}${skippedLine}\ncanvases:\n${canvasLines.map((l) => `  ${l}`).join('\n')}`;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const rest = args.filter((a) => a !== '--json');
  if (rest.length !== 1) {
    console.error('Usage: node check-design-index.mjs <backlog name> [--json]  (reads design-index.csv, designs.json and the backlog itself)');
    process.exit(2);
  }
  let result;
  try {
    result = checkDesignIndex({ dataDir: dataDirOrThrow(), name: rest[0] });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  if (!result.ok) {
    console.error(result.errors.join('\n'));
    process.exit(1);
  }
  console.log(json ? JSON.stringify(result, null, 2) : formatCheck(result));
}
