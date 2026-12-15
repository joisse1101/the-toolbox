// Records where the design system and the pages canvas live: the only thing the jois-design skill writes, into ./designs.json in the
// current folder (the project root). The file holds claude.ai links, so git must ignore it: inside a git repository the write is
// refused, and nothing is written, when git does not ignore the file or already tracks it. Usage, one request as JSON on stdin:
//   node <skill folder>/write-design-pointer.mjs [--check]
//   { "designSystem": { "title", "url" } }                      sets or replaces the design system
//   { "canvas": { "name", "title", "url", "pages"?: true } }    adds a canvas name (lowercase words joined by hyphens);
//                                                                "pages": true makes it the pages canvas
// The file is { "designSystem", "canvases", "pages" } in that key order, the format of a backlog's designs.json without designed
// scopes; the scope form is refused. --check runs the same checks and writes nothing. The write is atomic and the file is read again.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describeParseError, writeAtomic } from './lib/skill-support/write-atomic.mjs';
import { checkIgnored } from './lib/skill-support/git-ignore-guard.mjs';
import { DESIGNS_KEY_ORDER as KEY_ORDER, FORMS_WITHOUT_SCOPE, checkPointerRequest, isRecord } from './lib/skill-support/design-pointer.mjs';

export const DESIGNS_FILE = 'designs.json';
const SCOPE_REFUSED = 'The root designs.json holds no designed scopes: send { "designSystem": ... } or { "canvas": ... } only.';

// Why git must not see the file, or null when the write may go ahead.
function guardProblem(file) {
  const status = checkIgnored(file);
  if (status === 'tracked') return `git tracks ${DESIGNS_FILE}, so ignoring it would not help. Run \`git rm --cached ${DESIGNS_FILE}\` yourself, then try again.`;
  if (status === 'not-ignored') return `git does not ignore ${DESIGNS_FILE}, and it holds claude.ai links. Add the line /${DESIGNS_FILE} to .gitignore (node ensure-ignored.mjs ${DESIGNS_FILE} does it), then try again.`;
  return null;
}

// -> { ok: true, file, expected, action: 'add' | 'unchanged', label } or { ok: false, errors }.
function prepare({ dir, input }) {
  let raw;
  try {
    raw = JSON.parse(input);
  } catch (err) {
    return { ok: false, errors: [describeParseError(err, input, 'design pointer')] };
  }
  if (!isRecord(raw)) return { ok: false, errors: [FORMS_WITHOUT_SCOPE] };
  if (Object.hasOwn(raw, 'scope')) return { ok: false, errors: [SCOPE_REFUSED] };
  const checked = checkPointerRequest(raw, { allowScope: false });
  if (!checked.ok) return checked;
  const req = checked.request;

  const file = path.join(dir, DESIGNS_FILE);
  let current = {};
  if (fs.existsSync(file)) {
    try {
      current = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      return { ok: false, errors: [`${DESIGNS_FILE} is not valid JSON: ${err.message}. Fix or remove it first.`] };
    }
    if (!isRecord(current)) return { ok: false, errors: [`${DESIGNS_FILE} must hold a JSON object. Fix or remove it first.`] };
    if (current.canvases !== undefined && !isRecord(current.canvases)) return { ok: false, errors: [`${DESIGNS_FILE} holds "canvases" that is not an object. Fix or remove it first.`] };
  }
  const next = { ...current };
  let label;
  let same;
  if (req.form === 'designSystem') {
    same = isRecord(current.designSystem) && current.designSystem.title === req.value.title && current.designSystem.url === req.value.url;
    next.designSystem = req.value;
    label = `the design system "${req.value.title}" -> ${req.value.url}`;
  } else {
    const canvases = { ...(isRecord(current.canvases) ? current.canvases : {}) };
    const held = canvases[req.name];
    if (isRecord(held) && held.url !== req.url) {
      return { ok: false, errors: [`The canvas name ${req.name} already points at ${held.url} in ${DESIGNS_FILE}. Refusing another link (${req.url}). Use a different name, or remove the entry by hand first.`] };
    }
    same = isRecord(held) && held.title === req.title && (!req.pages || current.pages === req.name);
    canvases[req.name] = { title: req.title, url: req.url };
    next.canvases = canvases;
    if (req.pages) next.pages = req.name;
    label = `the canvas ${req.name} "${req.title}" -> ${req.url}${req.pages ? ' (pages canvas)' : ''}`;
  }
  const ordered = {};
  for (const k of KEY_ORDER) if (next[k] !== undefined) ordered[k] = next[k];
  for (const k of Object.keys(next)) if (!KEY_ORDER.includes(k)) ordered[k] = next[k];
  return { ok: true, file, expected: ordered, action: same ? 'unchanged' : 'add', label };
}

// Same input and problems as writeDesignPointer; no file is changed. -> { ok: true, changed: false, action, text } | { ok: false, errors }.
export function checkDesignPointer({ dir = process.cwd(), input }) {
  const p = prepare({ dir, input });
  if (!p.ok) return p;
  const problem = guardProblem(p.file);
  if (problem) return { ok: false, errors: [problem] };
  const would = p.action === 'unchanged' ? `${p.label} is already recorded; unchanged` : `would record ${p.label}`;
  return { ok: true, changed: false, action: p.action, text: `Check passed; nothing was written. ${would}.` };
}

// Records the request. -> { ok: true, changed, action, text } | { ok: false, errors }.
export function writeDesignPointer({ dir = process.cwd(), input }) {
  const p = prepare({ dir, input });
  if (!p.ok) return p;
  const problem = guardProblem(p.file);
  if (problem) return { ok: false, errors: [problem] };
  if (p.action === 'unchanged') return { ok: true, changed: false, action: 'unchanged', text: `Unchanged: ${p.label} is already recorded in ${DESIGNS_FILE}.` };
  const failure = writeAtomic(dir, DESIGNS_FILE, `${JSON.stringify(p.expected, null, 2)}\n`);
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
  const check = process.argv[2] === '--check';
  if (process.argv.length !== (check ? 3 : 2)) {
    console.error('Usage: node write-design-pointer.mjs [--check]  (JSON request on stdin: designSystem or canvas)');
    process.exit(2);
  }
  const result = (check ? checkDesignPointer : writeDesignPointer)({ input: fs.readFileSync(0, 'utf8') });
  if (!result.ok) {
    console.error(`Nothing was written. ${result.errors.length} problem${result.errors.length === 1 ? '' : 's'}:`);
    for (const e of result.errors) console.error(`- ${e}`);
    process.exit(1);
  }
  console.log(result.text);
}
