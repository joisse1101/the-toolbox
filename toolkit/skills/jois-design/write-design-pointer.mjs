// Records where the pages canvas lives: the only thing the jois-design skill writes, into ./designs.json in the current folder
// (the project root). The file can hold private links and full paths with the user's name, so git must ignore it: inside a git
// repository the write is refused, and nothing is written, when git does not ignore the file or already tracks it.
// Usage, one request as JSON on stdin:
//   node <skill folder>/write-design-pointer.mjs [--check]
//   { "canvas": { "name", "title", "file", "pages"?: true, "designSystem"?: true|false } }
// "name" is lowercase words joined by hyphens and "file" an existing .figcraft file, recorded from the project root when it is
// inside it and as a full path otherwise. "pages": true makes it the pages canvas; "designSystem" says whether the file holds
// the design system. A name may go from an old claude.ai link to a file, never from one file to another.
// The file is { "canvases", "pages" } in that key order (an old "designSystem" is kept and ignored), the format of a backlog's
// designs.json without designed scopes; the scope form is refused. --check runs the same checks and writes nothing. The write
// is atomic and the file is read again.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describeParseError, writeAtomic } from './lib/skill-support/write-atomic.mjs';
import { checkIgnored } from './lib/skill-support/git-ignore-guard.mjs';
import { DESIGNS_KEY_ORDER as KEY_ORDER, FORMS_WITHOUT_SCOPE, checkPointerRequest, isRecord, nextCanvas } from './lib/skill-support/design-pointer.mjs';

export const DESIGNS_FILE = 'designs.json';
const SCOPE_REFUSED = 'The root designs.json holds no designed scopes: send { "canvas": ... } only.';

// Why git must not see the file, or null when the write may go ahead.
function guardProblem(file) {
  const status = checkIgnored(file);
  if (status === 'tracked') return `git tracks ${DESIGNS_FILE}, so ignoring it would not help. Run \`git rm --cached ${DESIGNS_FILE}\` yourself, then try again.`;
  if (status === 'not-ignored') return `git does not ignore ${DESIGNS_FILE}, and it can hold private links and full paths with your name. Add the line /${DESIGNS_FILE} to .gitignore (node ensure-ignored.mjs ${DESIGNS_FILE} does it), then try again.`;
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
  if (!fs.statSync(path.resolve(dir, req.file), { throwIfNoEntry: false })?.isFile()) return { ok: false, errors: [`canvas.file: there is no file ${req.file}. Save the FigCraft file first.`] };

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
  const canvases = { ...(isRecord(current.canvases) ? current.canvases : {}) };
  const made = nextCanvas(canvases[req.name], req, path.resolve(dir));
  if (!made.ok) {
    return { ok: false, errors: [`The canvas name ${req.name} already points at ${made.heldFile} in ${DESIGNS_FILE}. Refusing another file (${req.file}). Use a different name, or remove the entry by hand first.`] };
  }
  const same = made.isUnchanged && (!req.pages || current.pages === req.name);
  canvases[req.name] = made.entry;
  const next = { ...current, canvases };
  if (req.pages) next.pages = req.name;
  const label = `the canvas ${req.name} "${made.entry.title}" -> ${made.entry.file}${req.pages ? ' (pages canvas)' : ''}`;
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
    console.error('Usage: node write-design-pointer.mjs [--check]  (JSON request on stdin: canvas)');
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
