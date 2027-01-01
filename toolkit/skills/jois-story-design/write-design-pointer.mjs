// Records where the design canvases live: the only thing the jois-story-design skill writes into designs.json, which is git-ignored
// because it can hold private links and full paths with the user's name. Inside a git repository the write is refused, and nothing
// is written, when git does not ignore the file or already tracks it (node ensure-ignored.mjs <path> adds the line).
// Usage, one request as JSON on stdin, in one of two forms:
//   node <skill folder>/write-design-pointer.mjs <backlog name> [--check]
//   { "canvas": { "name", "title", "file", "pages"?: true, "designSystem"?: true|false } }
//       adds a canvas name (lowercase words joined by hyphens) for an existing .figcraft file, recorded from the project root
//       (the current folder) when it is inside it and as a full path otherwise. "pages": true makes it the canvas new scopes go
//       to; "designSystem" says whether the file holds the design system
//   { "scope": { type, epic, feature?, title? }, "canvas": "<name>" }     records a designed scope; the name must already hold a file
// The file is { "canvases", "pages", "designs" } in that key order; an old "designSystem" is kept and ignored.
// A canvas name may go from an old claude.ai link to a file, never from one file to another. It is unique in the data folder: a
// name another backlog's designs.json maps to a different file is refused (the same file under the same name is allowed, because a
// fresh clone records the files under the names the index already uses), and one it still maps to a link is allowed only when this
// backlog held that same link. A second canvas for one scope is refused, except that it replaces an old { scope, url } entry.
// Every refusal names what is held and writes nothing.
// --check runs the same preparation and writes nothing. The write is atomic and the file is read again afterwards. The backlog folder
// must already exist. The data folder is the .plans folder in the current folder (see lib/skill-support/resolve-data-dir.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describeParseError, writeAtomic } from './lib/skill-support/write-atomic.mjs';
import { dataDirOrThrow } from './lib/skill-support/resolve-data-dir.mjs';
import { backlogDir } from './lib/storage/backlog-paths.mjs';
import { shown } from './lib/skill-support/paths.mjs';
import { checkIgnored } from './lib/skill-support/git-ignore-guard.mjs';
import { DESIGNS_KEY_ORDER as KEY_ORDER, FORMS_WITH_SCOPE, checkPointerRequest, isRecord, isSameFile, nextCanvas } from './lib/skill-support/design-pointer.mjs';

export const DESIGNS_FILE = 'designs.json';
const FORMS = FORMS_WITH_SCOPE;

// Why git must not see the file, or null when the write may go ahead (also outside a git repository).
function guardProblem(file) {
  const status = checkIgnored(file);
  const shownPath = path.relative(process.cwd(), file).split(path.sep).join('/');
  if (status === 'tracked') return `git tracks ${shownPath}, so ignoring it would not help. Run \`git rm --cached ${shownPath}\` yourself, then try again.`;
  if (status === 'not-ignored') return `git does not ignore ${shownPath}, and it can hold private links and full paths with your name. Add its line to .gitignore (node ensure-ignored.mjs ${shownPath} does it), then try again.`;
  return null;
}

const sameScope = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const scopeText = (s) => (s.type === 'epic' ? `Epic: ${s.epic}` : s.type === 'feature' ? `Feature: ${s.epic} > ${s.feature}` : `Story: ${s.epic} > ${s.feature} > ${s.title}`);

// The canvases of every other backlog's designs.json in the data folder: name -> [{ backlog, file?, url? }]. A file that cannot be read adds nothing.
function otherCanvases(dataDir, ownDir) {
  const found = new Map();
  for (const entry of fs.readdirSync(dataDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(dataDir, entry.name);
    if (path.resolve(dir) === path.resolve(ownDir)) continue;
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(path.join(dir, DESIGNS_FILE), 'utf8'));
    } catch {
      continue;
    }
    if (!isRecord(parsed) || !isRecord(parsed.canvases)) continue;
    for (const [name, ref] of Object.entries(parsed.canvases)) {
      if (!isRecord(ref) || (typeof ref.file !== 'string' && typeof ref.url !== 'string')) continue;
      if (!found.has(name)) found.set(name, []);
      found.get(name).push({ backlog: entry.name, file: ref.file, url: ref.url });
    }
  }
  return found;
}

// The first other backlog that maps the name to something else than the file asked for, or undefined. A backlog that still
// holds a link does not clash when this backlog held that same link (it is converting first), or already holds the file.
function clashingBacklog(others, held, file, root) {
  const isHeldHere = typeof held?.file === 'string' && isSameFile(held.file, file, root);
  return others.find((other) => {
    if (typeof other.file === 'string') return !isSameFile(other.file, file, root);
    return !isHeldHere && held?.url !== other.url;
  });
}

// Reads the request and designs.json. -> { ok: true, dir, file, expected (the object to write), action: 'add' | 'unchanged', label } or { ok: false, errors }.
function prepare({ dataDir, root, name, input }) {
  let dir;
  try {
    dir = backlogDir(dataDir, name);
  } catch (err) {
    return { ok: false, errors: [err.message] };
  }
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return { ok: false, errors: [`There is no backlog ${path.basename(dir)}: ${shown(dataDir, dir)} was not found.`] };
  let raw;
  try {
    raw = JSON.parse(input);
  } catch (err) {
    return { ok: false, errors: [describeParseError(err, input, 'design pointer')] };
  }
  if (!isRecord(raw)) return { ok: false, errors: [FORMS] };
  const checked = checkPointerRequest(raw);
  if (!checked.ok) return checked;
  const req = checked.request;
  if (req.form === 'canvas' && !fs.statSync(path.resolve(root, req.file), { throwIfNoEntry: false })?.isFile()) {
    return { ok: false, errors: [`canvas.file: there is no file ${req.file}. Save the FigCraft file first.`] };
  }

  const file = path.join(dir, DESIGNS_FILE);
  let current = { designs: [] };
  if (fs.existsSync(file)) {
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      return { ok: false, errors: [`${shown(dataDir, file)} is not valid JSON: ${err.message}. Fix or remove it first.`] };
    }
    if (!isRecord(parsed) || !Array.isArray(parsed.designs)) return { ok: false, errors: [`${shown(dataDir, file)} must hold { "designs": [ ... ] }. Fix or remove it first.`] };
    if (parsed.canvases !== undefined && !isRecord(parsed.canvases)) return { ok: false, errors: [`${shown(dataDir, file)} holds "canvases" that is not an object. Fix or remove it first.`] };
    current = parsed;
  }
  const next = { ...current };
  const canvases = { ...(isRecord(current.canvases) ? current.canvases : {}) };
  let label;
  let same = false;

  if (req.form === 'canvas') {
    const held = canvases[req.name];
    const made = nextCanvas(held, req, root);
    if (!made.ok) {
      return { ok: false, errors: [`The canvas name ${req.name} already points at ${made.heldFile} in ${shown(dataDir, file)}. Refusing another file (${req.file}). Use a different name, or remove the entry by hand first.`] };
    }
    const clash = clashingBacklog(otherCanvases(dataDir, dir).get(req.name) ?? [], held, req.file, root);
    if (clash) {
      return { ok: false, errors: [`The canvas name ${req.name} is already used by the backlog ${clash.backlog} for ${clash.file ?? clash.url}, so the backlog ${path.basename(dir)} cannot use it for ${made.entry.file}. A canvas name must be unique in the data folder: choose another name.`] };
    }
    same = made.isUnchanged && (!req.pages || current.pages === req.name);
    canvases[req.name] = made.entry;
    next.canvases = canvases;
    if (req.pages) next.pages = req.name;
    label = `the canvas ${req.name} "${made.entry.title}" -> ${made.entry.file}${req.pages ? ' (pages canvas)' : ''}`;
  } else {
    const ref = canvases[req.canvas];
    if (!isRecord(ref)) {
      return { ok: false, errors: [`The canvas name ${req.canvas} is not defined in ${shown(dataDir, file)}. Record it first with { "canvas": { "name", "title", "file" } }.`] };
    }
    if (typeof ref.file !== 'string') {
      return { ok: false, errors: [`The canvas ${req.canvas} is still a claude.ai canvas in ${shown(dataDir, file)}. Convert it with jois-figcraft-convert and record its file first.`] };
    }
    const held = current.designs.find((d) => isRecord(d) && sameScope(d.scope, req.scope));
    const entry = { scope: req.scope, canvas: req.canvas };
    if (!held) next.designs = [...current.designs, entry];
    // An entry from before canvas names holds its link itself; the converted canvas takes its place.
    else if (held.canvas === undefined) next.designs = current.designs.map((d) => (d === held ? entry : d));
    else {
      const heldFile = canvases[held.canvas]?.file;
      same = held.canvas === req.canvas || (typeof heldFile === 'string' && isSameFile(heldFile, ref.file, root));
      if (!same) {
        return { ok: false, errors: [`${scopeText(req.scope)} already has a canvas: ${held.canvas}. Refusing a second one (${req.canvas}). Keep the existing canvas, or remove its entry from ${shown(dataDir, file)} by hand first.`] };
      }
    }
    label = `${scopeText(req.scope)} -> ${req.canvas}`;
  }
  const ordered = {};
  for (const k of KEY_ORDER) if (next[k] !== undefined) ordered[k] = next[k];
  for (const k of Object.keys(next)) if (!KEY_ORDER.includes(k)) ordered[k] = next[k];
  return { ok: true, dir, file, expected: ordered, action: same ? 'unchanged' : 'add', label };
}

// Same input and problems as writeDesignPointer; no file is changed. -> { ok: true, changed: false, action, text } | { ok: false, errors }.
export function checkDesignPointer({ dataDir = dataDirOrThrow(), root = path.dirname(dataDir), name, input }) {
  const p = prepare({ dataDir, root, name, input });
  if (!p.ok) return p;
  const problem = guardProblem(p.file);
  if (problem) return { ok: false, errors: [problem] };
  const would = p.action === 'unchanged' ? `${p.label} is already recorded; unchanged` : `would record ${p.label}`;
  return { ok: true, changed: false, action: p.action, text: `Check passed; nothing was written. ${would}.` };
}

// Records the request. -> { ok: true, changed, action, text } | { ok: false, errors }.
export function writeDesignPointer({ dataDir = dataDirOrThrow(), root = path.dirname(dataDir), name, input }) {
  const p = prepare({ dataDir, root, name, input });
  if (!p.ok) return p;
  const problem = guardProblem(p.file);
  if (problem) return { ok: false, errors: [problem] };
  if (p.action === 'unchanged') return { ok: true, changed: false, action: 'unchanged', text: `Unchanged: ${p.label} is already recorded in ${DESIGNS_FILE}.` };
  const failure = writeAtomic(p.dir, DESIGNS_FILE, `${JSON.stringify(p.expected, null, 2)}\n`);
  if (failure) return { ok: false, errors: [failure] };
  let back;
  try {
    back = JSON.parse(fs.readFileSync(p.file, 'utf8'));
  } catch {
    back = null;
  }
  if (JSON.stringify(back) !== JSON.stringify(p.expected)) return { ok: false, errors: [`${DESIGNS_FILE} does not hold the entry after the write. Check the file before you go on.`] };
  return { ok: true, changed: true, action: 'add', text: `Wrote ${DESIGNS_FILE}: recorded ${p.label}. Read back: the file holds exactly that content.` };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const check = process.argv[3] === '--check';
  if (process.argv.length !== (check ? 4 : 3)) {
    console.error('Usage: node write-design-pointer.mjs <backlog name> [--check]  (JSON request on stdin: canvas or scope + canvas)');
    process.exit(2);
  }
  let result;
  try {
    result = (check ? checkDesignPointer : writeDesignPointer)({ dataDir: dataDirOrThrow(), name: process.argv[2], input: fs.readFileSync(0, 'utf8') });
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
