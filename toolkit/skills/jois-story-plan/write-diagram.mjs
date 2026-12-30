// Checks and writes one slice: <data folder>/<backlog>/slices/<slice>/ with the one document UC-<slice>.md (specification
// and Mermaid diagrams), tasks.md (the build tasks, required, carried in the JSON `files` beside the document) and source.json.
// Usage, the slice as JSON on stdin:
//   node <skill folder>/write-diagram.mjs <backlog name> [--check] [--repo]
// The JSON is { slice, scope, stories: [{ id, title }], files: [{ name, content }] }. Or the slice from a draft folder, and standard
// input is not read:
//   node <skill folder>/write-diagram.mjs <backlog name> --draft <folder> [--check] [--repo]
// The folder holds slice.json (the same keys without files), UC-<slice>.md and tasks.md, and must lie inside the current folder
// (real paths, see readDraft in read-diagrams.mjs). The writer reads the design itself: the backlog's
// design-index.csv and designs.json (see resolveDesign). An input that still carries the old `design` field is refused. --check runs the same preparation, the same
// structural checks (diagrams/checks.js) and Mermaid's own parser on every diagram as the write, and writes nothing; --repo says
// the skill read the repo, which lifts the limits of a slice without one. The stories come as { id, title } pairs and the story
// hashes are computed here, never taken from the caller. Without the Mermaid packages (see parse-mermaid.mjs) it refuses.
// A slice in slices/archived/ is moved back to slices/ before it is written, because it is open work again. A refused input
// and --check move nothing.
// A write also deletes each .html file (.dc.html included) directly in <slice>/designs/ whose stem (the name up to its first dot) no
// Design line of the written tasks.md names, and no other file there, so the user's own notes stay; every file whose stem is
// design-system is kept too (design-system.css and the canvas files copied beside it). A pack in a folder of designs/ (one with a pack.json) whose canvas no Design line names is removed through its record:
// the files the record lists and the record, never a file it does not list. A pack whose record cannot be read is left and named.
// --check deletes nothing.
// The data folder is the .plans folder in the current folder (see lib/skill-support/resolve-data-dir.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveStoryRef } from './lib/backlog/story-ref.mjs';
import { parseLimits } from './diagrams/limits.js';
import { buildSource, scopeStories, applyStoriesBlock } from './diagrams/source.js';
import { checkSlice, formatProblems } from './diagrams/checks.js';
import { checkTasks, carryTicks } from './diagrams/tasks.js';
import { readDependsOn } from './diagrams/document.js';
import { describeParseError, writeAtomic } from './lib/skill-support/write-atomic.mjs';
import { loadStories, slicePath, readSliceFolder, readDraft, readConventions, scopeText, designStems, canvasFolders, listSlices, SOURCE_FILE, DESIGNS_DIR } from './read-diagrams.mjs';
import { parseMermaid, mermaidMissing } from './parse-mermaid.mjs';
import { ARCHIVED_DIR, moveSlice } from './slice-folders.mjs';
import { RECORD_NAME, recordedFiles } from './canvas-export/record.mjs';
import { removePack } from './canvas-export/replace-pack.mjs';
import { dataDirOrThrow } from './lib/skill-support/resolve-data-dir.mjs';
import { backlogDir, listBacklogs, slicesDir } from './lib/storage/backlog-paths.mjs';
import { shown } from './lib/skill-support/paths.mjs';
import { parseDesignIndexCsv } from './lib/design/design-index-csv.mjs';
import { buildDesignIndex, compareIndex, parseDesignsText, storiesInDesigns } from './lib/skill-support/design-index.mjs';

import { GUIDELINES_DIR } from './lib/skill-support/paths.mjs';

const MAX_FILE_CHARS = 200000;
const TASKS_FILE = 'tasks.md';
const norm = (s) => String(s ?? '').trim().toLowerCase();
const sameScope = (a, b) => a.type === b.type && norm(a.epic) === norm(b.epic) && norm(a.feature) === norm(b.feature) && norm(a.title) === norm(b.title);

// The scope as the writer stores it: only the keys its type uses, trimmed.
function cleanScope(scope) {
  const type = scope?.type;
  if (!['epic', 'feature', 'story'].includes(type)) return { error: 'scope.type must be epic, feature or story.' };
  const trimmed = (k) => String(scope[k] ?? '').trim();
  const clean = { type, epic: trimmed('epic') };
  if (!clean.epic) return { error: 'scope.epic is required.' };
  if (type !== 'epic') {
    clean.feature = trimmed('feature');
    if (!clean.feature) return { error: `scope.feature is required for a ${type} scope.` };
  }
  if (type === 'story') {
    clean.title = trimmed('title');
    if (!clean.title) return { error: 'scope.title is required for a story scope.' };
  }
  return { scope: clean };
}

const DESIGN_SYSTEM = 'design-system'; // the stem of the stylesheet and canvas files every bundled copy links to; never pruned
const DESIGNS_FILE = 'designs.json';
const INDEX_FILE = 'design-index.csv';
const ARCHIVED_FILE = 'ARCHIVED.md'; // what marks a slice as built once archive removed its document

// Every slice of the data folder, for the check of the `Depends on:` line: `<backlog>/<slice>` -> the names on its line.
// An archived slice counts too; with its document gone it needs nothing.
function readSliceNeeds(dataDir) {
  const needs = new Map();
  for (const backlog of listBacklogs(dataDir)) {
    const root = slicesDir(dataDir, backlog);
    for (const slice of listSlices(root)) {
      const { dir, error } = slicePath(root, slice);
      // Two copies: the name is known, and its needs are left out because neither document is the one to read.
      if (error) {
        needs.set(`${backlog}/${slice}`, []);
        continue;
      }
      const document = path.join(dir, `UC-${slice}.md`);
      if (fs.existsSync(document)) needs.set(`${backlog}/${slice}`, readDependsOn(fs.readFileSync(document, 'utf8')) ?? []);
      else if (fs.existsSync(path.join(dir, ARCHIVED_FILE))) needs.set(`${backlog}/${slice}`, []);
    }
  }
  return needs;
}

// Reads one design file of the backlog and parses it. -> { value } | { error } (the error names the file). A missing file is
// { value: fallback }.
function readDesignFile({ dataDir, dir, file, parse, fallback }) {
  const target = path.join(dir, file);
  if (!fs.existsSync(target)) return { value: fallback };
  try {
    return { value: parse(fs.readFileSync(target, 'utf8')) };
  } catch (err) {
    return { error: `${shown(dataDir, target)} cannot be read: ${err.message}. Fix it first.` };
  }
}

// The design the slice is checked against, read from design-index.csv and designs.json of the backlog.
// -> { design: { rows, stories } | null } | { errors }. There is a design when the file holds rows for a story of the slice or when a
// designs.json entry covers the scope (its own, or the Epic or Feature that holds it). A covered story with no rows, and a story whose
// rows no longer match its criteria, are refused. A row's own Canvas is used, so a migrated row needs no designs.json entry.
// A story marked No design (noDesign) is left out whole: it needs no rows, its rows are ignored and never refused as stale, and it
// gets no Design line (a Design line on its task is refused, as no row backs it).
function resolveDesign({ dataDir, dir, inScope: allInScope }) {
  const inScope = allInScope.filter((s) => !s.noDesign);
  const rowsRead = readDesignFile({ dataDir, dir, file: INDEX_FILE, parse: parseDesignIndexCsv, fallback: [] });
  if (rowsRead.error) return { errors: [rowsRead.error] };
  const designsRead = readDesignFile({ dataDir, dir, file: DESIGNS_FILE, parse: parseDesignsText, fallback: [] });
  if (designsRead.error) return { errors: [designsRead.error] };
  const ids = new Set(inScope.map((s) => s.code));
  const rows = rowsRead.value.filter((r) => ids.has(r.storyId));
  const covered = new Set(storiesInDesigns(inScope, designsRead.value));
  if (rows.length === 0 && covered.size === 0) return { design: null };

  const withRows = new Set(rows.map((r) => r.storyId));
  const errors = inScope
    .filter((s) => covered.has(s) && !withRows.has(s.code))
    .map((s) => `The story "${s.title.trim()}" (${s.code}) is in a scope that ${DESIGNS_FILE} links to a canvas, and ${INDEX_FILE} has no row for it. Run jois-story-design for it.`);
  const stale = compareIndex(buildDesignIndex(rows), inScope, []);
  for (const c of stale.changed) {
    errors.push(`${INDEX_FILE} is out of date for "${c.title}" (${c.storyId}): its criteria or title changed since the rows were written. Use the update-index mode of jois-story-design.`);
  }
  if (errors.length) return { errors };
  return { design: { rows, stories: inScope.map((s) => ({ id: s.code, title: s.title.trim() })) } };
}

// Everything both tools need, or { ok: false, errors } naming every problem found.
//   input: { name, slice, scope, stories: [{ id, title }], files: [{ name, content }], repo?: {} (the skill read the repo) }
//   The old `design` field is refused: the writer reads design-index.csv itself, so a stale index cannot be sent.
async function prepare({ dataDir = dataDirOrThrow(), guidelinesDir = GUIDELINES_DIR, name, slice, scope: rawScope, stories: pairs, files: fileList, design: oldDesignField, issues: sentIssues, repo = null, now = () => new Date().toISOString() }) {
  const missing = mermaidMissing();
  if (missing) return { ok: false, errors: [missing] };
  if (oldDesignField !== undefined) {
    return { ok: false, errors: [`The input carries a design field, which is no longer read: the writer reads ${INDEX_FILE} and ${DESIGNS_FILE} of the backlog itself. Remove the field and send the slice again.`] };
  }
  if (sentIssues !== undefined || (Array.isArray(pairs) && pairs.some((p) => p && typeof p === 'object' && 'issues' in p))) {
    return { ok: false, errors: ['The input carries an issues key, which the writer does not take: it reads the source issues of each story from the Notes of the backlog itself. Remove the key and send the slice again.'] };
  }
  const loaded = loadStories({ dataDir, name });
  if (!loaded.ok) return loaded;
  const errors = [];
  const found = slicePath(loaded.dir, slice);
  if (!found) return { ok: false, errors: [`The slice name "${slice}" must be a lowercase slug (letters, digits and hyphens); nothing outside ${loaded.base}/slices can be written.`] };
  if (found.error) return { ok: false, errors: [found.error] };
  const sliceDir = found.dir;

  const cleaned = cleanScope(rawScope);
  if (cleaned.error) return { ok: false, errors: [cleaned.error] };
  const scope = cleaned.scope;
  const inScope = scopeStories(loaded.stories, scope);
  if (inScope.length === 0) errors.push(`No story of ${loaded.file} is in the scope ${scopeText(scope)}.`);

  // The stories named by the caller are the stories of the scope, each with its current Title.
  const given = Array.isArray(pairs) ? pairs : [];
  const listed = new Set();
  for (const pair of given) {
    const ref = resolveStoryRef(loaded.stories, { id: pair?.id, title: pair?.title }, { required: true, key: 'title', hint: 'the backlog file user-stories.csv' });
    if (!ref.ok) errors.push(ref.message);
    else if (!inScope.includes(ref.story)) errors.push(`"${ref.story.title.trim()}" is not in the scope ${scopeText(scope)}.`);
    else listed.add(ref.story);
  }
  for (const story of inScope) if (!listed.has(story)) errors.push(`The story "${story.title.trim()}" is in the scope but was not listed in stories.`);

  const files = {};
  for (const f of Array.isArray(fileList) ? fileList : []) {
    if (typeof f?.name !== 'string' || typeof f?.content !== 'string') errors.push('Every file needs a name and a content string.');
    else if (f.name in files) errors.push(`${f.name} is sent twice.`);
    else if (f.content.length > MAX_FILE_CHARS) errors.push(`${f.name} is longer than ${MAX_FILE_CHARS} characters.`);
    else files[f.name] = f.content.replace(/\r\n/g, '\n');
  }
  if (errors.length) return { ok: false, errors };

  const resolved = resolveDesign({ dataDir, dir: backlogDir(dataDir, name), inScope });
  if (resolved.errors) return { ok: false, errors: resolved.errors };

  const existing = fs.existsSync(sliceDir) ? readSliceFolder(sliceDir) : null;
  if (existing?.source?.scope && !sameScope(existing.source.scope, scope)) {
    return { ok: false, errors: [`The slice "${slice}" already exists for another scope (${scopeText(existing.source.scope)}); it is not overwritten. Choose another slice name.`] };
  }

  let limits;
  try {
    limits = parseLimits(readConventions({ guidelinesDir }));
  } catch (err) {
    return { ok: false, errors: [err.message] };
  }
  const specName = `UC-${slice}.md`;
  // tasks.md is checked by checkTasks against the document; checkSlice only knows the document.
  const { [TASKS_FILE]: tasksText, ...documentFiles } = files;
  const checked = checkSlice({ slice, files: documentFiles, stories: inScope, limits, repo, backlog: loaded.base, slices: readSliceNeeds(dataDir) });
  const taskProblems = [];
  if (tasksText === undefined) taskProblems.push({ file: TASKS_FILE, message: `is missing: a slice is written with its ${TASKS_FILE} (conventions, section 10)` });
  else if (specName in documentFiles) taskProblems.push(...checkTasks({ tasksText, document: documentFiles[specName], slice, design: resolved.design ?? undefined }));
  const parsed = await Promise.all(checked.diagrams.map(async (d) => ({ d, result: await parseMermaid(d.text) })));
  const parserProblems = parsed.filter(({ result }) => !result.ok).map(({ d, result }) => ({ file: specName, line: d.line + (result.line ?? 0), message: `${d.heading}: does not parse as Mermaid: ${result.message}` }));
  const all = [...checked.problems, ...taskProblems, ...parserProblems];
  if (all.length) return { ok: false, errors: formatProblems(all) };
  return { ok: true, loaded, sliceDir, slice, scope, inScope, files, existing, now };
}

const problemsText = (errors) => `Nothing was written. ${errors.length} problem${errors.length === 1 ? '' : 's'}:\n${errors.map((e) => `- ${e}`).join('\n')}`;

// -> { ok: true, text } | { ok: false, errors }. Writes nothing.
export async function checkDiagram(input) {
  const p = await prepare(input);
  if (!p.ok) return p;
  return { ok: true, text: `Check passed; nothing was written. The document of the slice "${p.slice}" (${scopeText(p.scope)}, ${p.inScope.length} stor${p.inScope.length === 1 ? 'y' : 'ies'}) meets the conventions, and every diagram parses as Mermaid.` };
}

// Deletes each screen copy (.html, .dc.html) directly in <slice>/designs/ whose stem (the name up to its first dot) no Design line of
// tasksText names, except the design-system ones. Nothing else is touched, and a missing designs/ folder is left missing. -> the names deleted.
function pruneDesigns(sliceDir, tasksText) {
  const dir = path.join(sliceDir, DESIGNS_DIR);
  if (!fs.existsSync(dir)) return [];
  const named = new Set(designStems(tasksText));
  const removed = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.html$/i.test(entry.name)) continue;
    const stem = entry.name.split('.')[0];
    if (stem === DESIGN_SYSTEM || named.has(stem)) continue;
    fs.rmSync(path.join(dir, entry.name));
    removed.push(entry.name);
  }
  return removed;
}

// Removes each pack of <slice>/designs/ whose canvas no Design line of tasksText names. -> { removed: [folder], unread: [folder] }
function prunePacks(sliceDir, tasksText, { dataDir, backlog }) {
  const dir = path.join(sliceDir, DESIGNS_DIR);
  const result = { removed: [], unread: [] };
  if (!fs.existsSync(dir)) return result;
  const named = [...canvasFolders({ tasksText, dataDir, backlog }).values()];
  // An old link that has no number may own any of the numbered folders, so they all stay.
  const unnumbered = named.includes(null);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || named.includes(entry.name) || (unnumbered && /^canvas-\d+$/.test(entry.name))) continue;
    const folder = path.join(dir, entry.name);
    if (!fs.existsSync(path.join(folder, RECORD_NAME))) continue;
    const record = recordedFiles(folder);
    if (record.error) result.unread.push(entry.name);
    else {
      removePack(folder, record.files);
      result.removed.push(entry.name);
    }
  }
  return result;
}

// Both prunings of designs/ -> { pruned: [file], removedPacks: [folder], note: the sentences about them }.
function pruneCopies(sliceDir, tasksText, where) {
  const pruned = pruneDesigns(sliceDir, tasksText);
  const { removed, unread } = prunePacks(sliceDir, tasksText, where);
  const folders = (names) => names.map((name) => `${DESIGNS_DIR}/${name}/`).join(', ');
  const note = [
    pruned.length ? ` Deleted the design copies no Design line names: ${pruned.join(', ')}.` : '',
    removed.length ? ` Removed the packed screens of a canvas no Design line names: ${folders(removed)}.` : '',
    unread.length ? ` Left as it is, because its ${RECORD_NAME} cannot be read: ${folders(unread)}.` : '',
  ].join('');
  return { pruned, removedPacks: removed, note };
}

const sameStories = (a, b) => JSON.stringify(a?.stories ?? null) === JSON.stringify(b?.stories ?? null) && JSON.stringify(a?.scope ?? null) === JSON.stringify(b?.scope ?? null);

// An archived slice goes back to slices/ -> { ok: true, sliceDir, note } | { ok: false, errors }.
function reopen(slicesRoot, sliceDir, slice) {
  if (path.dirname(sliceDir) !== path.join(slicesRoot, ARCHIVED_DIR)) return { ok: true, sliceDir, note: '' };
  const move = moveSlice(slicesRoot, slice, 'open');
  if (!move.ok) return move;
  return { ok: true, sliceDir: move.to, note: ` The slice was moved back from slices/${ARCHIVED_DIR}/${slice}/.` };
}

// Writes the slice. -> { ok: true, changed, written, leftover, slice, base, text } | { ok: false, errors, text }.
export async function writeDiagram(input) {
  const p = await prepare(input);
  if (!p.ok) return { ...p, text: problemsText(p.errors) };
  const { loaded, slice, scope, inScope, existing } = p;
  const dataDir = input.dataDir ?? dataDirOrThrow();
  const keepDrawnAt = existing?.source?.drawnAt;
  const source = buildSource(inScope, scope, keepDrawnAt ?? p.now());
  const files = { ...p.files };
  const specName = `UC-${slice}.md`;
  try {
    files[specName] = applyStoriesBlock(files[specName], source);
  } catch (err) {
    return { ok: false, errors: [err.message], text: problemsText([err.message]) };
  }
  // The skill sends every task unticked; the ticks of the folder's tasks.md stay where the criteria did not change.
  const carried = carryTicks({
    oldTasksText: (existing?.files[TASKS_FILE] ?? '').replace(/\r\n/g, '\n'),
    oldDocument: (existing?.files[specName] ?? '').replace(/\r\n/g, '\n'),
    newTasksText: files[TASKS_FILE],
    newDocument: files[specName],
  });
  files[TASKS_FILE] = carried.text;
  const sourceText = `${JSON.stringify(source, null, 2)}\n`;

  // Every check that can refuse the input is behind us, so the slice may move now.
  const reopened = reopen(loaded.dir, p.sliceDir, slice);
  if (!reopened.ok) return { ...reopened, text: problemsText(reopened.errors) };
  const { sliceDir, note: movedNote } = reopened;
  const failed = (errors) => {
    const all = movedNote ? [...errors, movedNote.trim()] : errors;
    return { ok: false, errors: all, text: problemsText(all) };
  };

  const unchanged = existing && sameStories(existing.source, source) && Object.entries(files).every(([f, text]) => existing.files[f]?.replace(/\r\n/g, '\n') === text);
  const leftover = existing ? Object.keys(existing.files).filter((f) => !(f in files)) : [];
  if (unchanged) {
    const { pruned, removedPacks, note: prunedNote } = pruneCopies(sliceDir, files[TASKS_FILE], { dataDir, backlog: loaded.base });
    return { ok: true, changed: false, written: [], leftover, pruned, removedPacks, slice, base: loaded.base, text: `Nothing changed: the slice "${slice}" already holds exactly these files.${prunedNote}${movedNote}` };
  }

  fs.mkdirSync(sliceDir, { recursive: true });
  const order = [...Object.keys(files).filter((f) => f !== specName), specName]; // source.json last, so a failure never leaves it pointing at newer files
  const failures = [];
  for (const f of order) {
    const err = writeAtomic(sliceDir, f, files[f]);
    if (err) failures.push(err);
  }
  if (!failures.length) {
    const err = writeAtomic(sliceDir, SOURCE_FILE, sourceText);
    if (err) failures.push(err);
  }
  if (failures.length) return failed(failures);

  // The read-back: the folder must hold exactly what was sent.
  const back = readSliceFolder(sliceDir);
  const missing = [...Object.keys(files).filter((f) => back.files[f] !== files[f]), ...(JSON.stringify(back.source) === JSON.stringify(source) ? [] : [SOURCE_FILE])];
  if (missing.length) {
    return failed([`The folder does not hold what was sent after the write: ${missing.join(', ')}.`]);
  }
  const written = [...Object.keys(files).filter((f) => existing?.files[f] !== files[f]), ...(sameStories(existing?.source, source) ? [] : [SOURCE_FILE])];
  const note = leftover.length ? ` Files in the folder that were not sent and were left as they are: ${leftover.join(', ')}.` : '';
  const { pruned, removedPacks, note: prunedNote } = pruneCopies(sliceDir, files[TASKS_FILE], { dataDir, backlog: loaded.base });
  const taskLines = [
    ...carried.reset.map((t) => `\nreset: task ${t.id} "${t.title}" was ticked and is unticked again because a criterion it names changed`),
    ...carried.dropped.map((t) => `\ndropped: task ${t.id} "${t.title}" was ticked and is no longer in ${TASKS_FILE}`),
  ].join('');
  return { ok: true, changed: true, written, leftover, reset: carried.reset, dropped: carried.dropped, pruned, removedPacks, slice, base: loaded.base, text: `Wrote the slice "${slice}" to ${loaded.base}/slices/${path.relative(loaded.dir, sliceDir).replace(/\\/g, '/')}/ (${written.join(', ')}); ${Object.keys(files).length} files and ${SOURCE_FILE}.${note}${prunedNote}${movedNote}${taskLines}` };
}

// The slice sent as JSON on standard input.
function readStdinSlice() {
  const raw = fs.readFileSync(0, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(describeParseError(err, raw, 'slice'));
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--draft');
  const draft = at === -1 ? undefined : args[at + 1];
  if (at !== -1) args.splice(at, 2);
  const flags = args.filter((a) => a.startsWith('--'));
  const names = args.filter((a) => !a.startsWith('--'));
  if (names.length !== 1 || flags.some((f) => f !== '--check' && f !== '--repo') || (at !== -1 && (!draft || draft.startsWith('--')))) {
    console.error('Usage: node write-diagram.mjs <backlog name> [--draft <folder>] [--check] [--repo]  (without --draft, slice JSON on stdin)');
    process.exit(2);
  }
  let result;
  try {
    const body = draft === undefined ? readStdinSlice() : readDraft(draft);
    const input = { dataDir: dataDirOrThrow(), name: names[0], slice: body.slice, scope: body.scope, stories: body.stories, files: body.files, design: body.design, issues: body.issues, repo: flags.includes('--repo') ? {} : null };
    result = await (flags.includes('--check') ? checkDiagram : writeDiagram)(input);
  } catch (err) {
    console.error(`Nothing was written. ${err.message}`);
    process.exit(1);
  }
  if (!result.ok) {
    console.error(`Nothing was written. ${result.errors.length} problem${result.errors.length === 1 ? '' : 's'}:`);
    for (const e of result.errors) console.error(`- ${e}`);
    process.exit(1);
  }
  console.log(result.text);
}
