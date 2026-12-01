// Records where the design canvases live: the only thing the jois-story-design skill writes into designs.json, which is git-ignored
// because it holds the claude.ai links. Usage, one request as JSON on stdin, in one of three forms:
//   node <skill folder>/write-design-pointer.mjs <backlog name> [--check]
//   { "designSystem": { "title", "url" } }                               sets or replaces the design system
//   { "canvas": { "name", "title", "url", "pages"?: true } }              adds a canvas name (lowercase words joined by hyphens);
//                                                                         "pages": true makes it the canvas new scopes go to
//   { "scope": { type, epic, feature?, title? }, "canvas": "<name>" }     records a designed scope; the name must already be defined
// The file is { "designSystem", "canvases", "pages", "designs" } in that key order (openspec change extend-story-design-artifacts).
// A canvas name is unique in the data folder: a name another backlog's designs.json holds with a different link is refused (the same
// link under the same name is allowed, because a fresh clone records the links under the names the index already uses). The same name
// with another link in this backlog is refused, and so is a second canvas for one scope; both are named and nothing is written.
// The old request { scope, url } is no longer accepted, and entries of that shape already in the file are kept as they are.
// --check runs the same preparation and writes nothing. The write is atomic and the file is read again afterwards. The backlog folder
// must already exist. The data folder is the .plans folder in the current folder (see lib/skill-support/resolve-data-dir.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describeParseError, writeAtomic } from './lib/skill-support/write-atomic.mjs';
import { dataDirOrThrow } from './lib/skill-support/resolve-data-dir.mjs';
import { backlogDir } from './lib/storage/backlog-paths.mjs';
import { shown } from './lib/skill-support/paths.mjs';
import { ARTIFACT_LINK_PATTERN, CANVAS_NAME_PATTERN } from './lib/skill-support/design-index.mjs';

export const DESIGNS_FILE = 'designs.json';
const KEY_ORDER = ['designSystem', 'canvases', 'pages', 'designs'];
const FORMS = 'Send one JSON object: { "designSystem": { title, url } }, { "canvas": { name, title, url, pages? } } or { "scope", "canvas": "<name>" }.';
const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const linkProblem = (what) => `${what} must be a claude.ai artifact link: https://claude.ai/artifact/<id> or https://claude.ai/code/artifact/<id>, with no "#" fragment and nothing after the id.`;

// The scope fields each type holds, in order.
const SCOPE_FIELDS = { epic: ['epic'], feature: ['epic', 'feature'], story: ['epic', 'feature', 'title'] };

// -> { scope } or { error } naming the field at fault.
function checkScope(value) {
  if (!isRecord(value)) return { error: 'scope must be an object' };
  const fields = SCOPE_FIELDS[value.type];
  if (!fields) return { error: 'scope.type must be "epic", "feature" or "story"' };
  const scope = { type: value.type };
  for (const f of fields) {
    if (!isText(value[f])) return { error: `scope.${f} must be a non-empty string` };
    scope[f] = value[f];
  }
  const extra = Object.keys(value).filter((k) => k !== 'type' && !fields.includes(k));
  if (extra.length) return { error: `scope.${extra[0]} is not a field of a ${value.type} scope` };
  return { scope };
}

const sameScope = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const scopeText = (s) => (s.type === 'epic' ? `Epic: ${s.epic}` : s.type === 'feature' ? `Feature: ${s.epic} > ${s.feature}` : `Story: ${s.epic} > ${s.feature} > ${s.title}`);

// -> { ok: true, request: { form, ... } } or { ok: false, errors }.
function checkRequest(request) {
  const keys = Object.keys(request);
  const errors = [];
  if (keys.includes('scope') && keys.includes('url')) {
    return { ok: false, errors: ['{ "scope", "url" } is no longer accepted: the design skill writes canvas names only. Record the canvas first with { "canvas": { "name", "title", "url" } }, then send { "scope", "canvas": "<name>" }.'] };
  }
  if (keys.includes('designSystem')) {
    const extra = keys.filter((k) => k !== 'designSystem');
    if (extra.length) errors.push(`${extra.join(', ')} cannot be sent with "designSystem": send one request form per call.`);
    const ds = request.designSystem;
    if (!isRecord(ds)) errors.push('designSystem must be an object { "title", "url" }');
    else {
      const bad = Object.keys(ds).filter((k) => k !== 'title' && k !== 'url');
      if (bad.length) errors.push(`designSystem.${bad[0]} is not allowed: it holds only "title" and "url".`);
      if (!isText(ds.title)) errors.push('designSystem.title must be a non-empty string');
      if (!isText(ds.url) || !ARTIFACT_LINK_PATTERN.test(ds.url)) errors.push(linkProblem('designSystem.url'));
    }
    return errors.length ? { ok: false, errors } : { ok: true, request: { form: 'designSystem', value: { title: ds.title, url: ds.url } } };
  }
  if (isRecord(request.canvas)) {
    const extra = keys.filter((k) => k !== 'canvas');
    if (extra.length) errors.push(`${extra.join(', ')} cannot be sent with a canvas definition: send one request form per call.`);
    const c = request.canvas;
    const bad = Object.keys(c).filter((k) => !['name', 'title', 'url', 'pages'].includes(k));
    if (bad.length) errors.push(`canvas.${bad[0]} is not allowed: a canvas holds "name", "title", "url" and "pages".`);
    if (!isText(c.name) || !CANVAS_NAME_PATTERN.test(c.name)) errors.push('canvas.name must be lowercase words joined by hyphens, such as habits-pages');
    if (!isText(c.title)) errors.push('canvas.title must be a non-empty string');
    if (!isText(c.url) || !ARTIFACT_LINK_PATTERN.test(c.url)) errors.push(linkProblem('canvas.url'));
    if (c.pages !== undefined && typeof c.pages !== 'boolean') errors.push('canvas.pages must be true or false');
    return errors.length ? { ok: false, errors } : { ok: true, request: { form: 'canvas', name: c.name, title: c.title, url: c.url, pages: c.pages === true } };
  }
  if (keys.includes('scope') || keys.includes('canvas')) {
    const extra = keys.filter((k) => k !== 'scope' && k !== 'canvas');
    if (extra.length) errors.push(`${extra.join(', ')} ${extra.length === 1 ? 'is' : 'are'} not allowed: the entry holds only "scope" and "canvas", and no design content goes in the repo.`);
    const checked = checkScope(request.scope);
    if (checked.error) errors.push(checked.error);
    if (!isText(request.canvas) || !CANVAS_NAME_PATTERN.test(request.canvas)) errors.push('canvas must be a canvas name defined in designs.json, in lowercase words joined by hyphens (a link is not accepted).');
    return errors.length ? { ok: false, errors } : { ok: true, request: { form: 'scope', scope: checked.scope, canvas: request.canvas } };
  }
  return { ok: false, errors: [FORMS] };
}

// The canvases of every other backlog's designs.json in the data folder: name -> [{ backlog, url }]. A file that cannot be read adds nothing.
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
      if (!isRecord(ref) || typeof ref.url !== 'string') continue;
      if (!found.has(name)) found.set(name, []);
      found.get(name).push({ backlog: entry.name, url: ref.url });
    }
  }
  return found;
}

// Reads the request and designs.json. -> { ok: true, dir, file, expected (the object to write), action: 'add' | 'unchanged', label } or { ok: false, errors }.
function prepare({ dataDir, name, input }) {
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
  const checked = checkRequest(raw);
  if (!checked.ok) return checked;
  const req = checked.request;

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

  if (req.form === 'designSystem') {
    same = isRecord(current.designSystem) && current.designSystem.title === req.value.title && current.designSystem.url === req.value.url;
    next.designSystem = req.value;
    label = `the design system "${req.value.title}" -> ${req.value.url}`;
  } else if (req.form === 'canvas') {
    const held = canvases[req.name];
    if (isRecord(held) && held.url !== req.url) {
      return { ok: false, errors: [`The canvas name ${req.name} already points at ${held.url} in ${shown(dataDir, file)}. Refusing another link (${req.url}). Use a different name, or remove the entry by hand first.`] };
    }
    const elsewhere = (otherCanvases(dataDir, dir).get(req.name) ?? []).find((o) => o.url !== req.url);
    if (elsewhere) {
      return { ok: false, errors: [`The canvas name ${req.name} is already used by the backlog ${elsewhere.backlog} for ${elsewhere.url}. A canvas name must be unique in the data folder: choose another name for ${req.url}.`] };
    }
    same = isRecord(held) && held.title === req.title && (!req.pages || current.pages === req.name);
    canvases[req.name] = { title: req.title, url: req.url };
    next.canvases = canvases;
    if (req.pages) next.pages = req.name;
    label = `the canvas ${req.name} "${req.title}" -> ${req.url}${req.pages ? ' (pages canvas)' : ''}`;
  } else {
    const ref = canvases[req.canvas];
    if (!isRecord(ref)) {
      return { ok: false, errors: [`The canvas name ${req.canvas} is not defined in ${shown(dataDir, file)}. Record it first with { "canvas": { "name", "title", "url" } }.`] };
    }
    const held = current.designs.find((d) => isRecord(d) && sameScope(d.scope, req.scope));
    if (held) {
      const heldUrl = held.canvas !== undefined ? canvases[held.canvas]?.url : held.url;
      if (held.canvas === req.canvas || heldUrl === ref.url) same = true;
      else {
        return { ok: false, errors: [`${scopeText(req.scope)} already has a canvas: ${held.canvas ?? held.url}. Refusing a second one (${req.canvas}). Keep the existing canvas, or remove its entry from ${shown(dataDir, file)} by hand first.`] };
      }
    } else next.designs = [...current.designs, { scope: req.scope, canvas: req.canvas }];
    label = `${scopeText(req.scope)} -> ${req.canvas}`;
  }
  const ordered = {};
  for (const k of KEY_ORDER) if (next[k] !== undefined) ordered[k] = next[k];
  for (const k of Object.keys(next)) if (!KEY_ORDER.includes(k)) ordered[k] = next[k];
  return { ok: true, dir, file, expected: ordered, action: same ? 'unchanged' : 'add', label };
}

// Same input and problems as writeDesignPointer; no file is changed. -> { ok: true, changed: false, action, text } | { ok: false, errors }.
export function checkDesignPointer({ dataDir = dataDirOrThrow(), name, input }) {
  const p = prepare({ dataDir, name, input });
  if (!p.ok) return p;
  const would = p.action === 'unchanged' ? `${p.label} is already recorded; unchanged` : `would record ${p.label}`;
  return { ok: true, changed: false, action: p.action, text: `Check passed; nothing was written. ${would}.` };
}

// Records the request. -> { ok: true, changed, action, text } | { ok: false, errors }.
export function writeDesignPointer({ dataDir = dataDirOrThrow(), name, input }) {
  const p = prepare({ dataDir, name, input });
  if (!p.ok) return p;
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
    console.error('Usage: node write-design-pointer.mjs <backlog name> [--check]  (JSON request on stdin: designSystem, canvas or scope + canvas)');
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
