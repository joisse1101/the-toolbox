// GENERATED. Do not edit this copy.
// The request checks and path rules of the design pointer writers (jois-story-design and jois-design). No file is read.
// Forms: { canvas: { name, title, file, pages?, designSystem? } } and, unless turned off, { scope, canvas: "<name>" }.

import path from 'node:path';
import { CANVAS_NAME_PATTERN, FIGCRAFT_FILE_PATTERN } from './design-index.mjs';
                                                   

// The keys of designs.json in the order they are written. `designSystem` is no longer written; an old value keeps its place.
export const DESIGNS_KEY_ORDER = ['designSystem', 'canvases', 'pages', 'designs'];

const CANVAS_FORM = '{ "canvas": { name, title, file, pages?, designSystem? } }';
export const FORMS_WITH_SCOPE = `Send one JSON object: ${CANVAS_FORM} or { "scope", "canvas": "<name>" }.`;
export const FORMS_WITHOUT_SCOPE = `Send one JSON object: ${CANVAS_FORM}.`;

const CANVAS_FIELDS = ['name', 'title', 'file', 'pages', 'designSystem'];
const NO_DESIGN_SYSTEM_FORM = 'A "designSystem" request is no longer accepted: the design system is the page `Design system` of the FigCraft file. Send "designSystem": true inside "canvas" when the file holds that page.';
const NO_CANVAS_LINK = 'canvas.url is not accepted: a canvas is a FigCraft file. Convert a claude.ai canvas with jois-figcraft-convert, then send its "file".';

export const isRecord = (v         )                               => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v         )              => typeof v === 'string' && v.trim() !== '';

                              
               
                          
 

                                
                 
               
                
               
                 
                         
 

                                                                                                   

                                                                                                   

// The scope fields each type holds, in order.
const SCOPE_FIELDS                           = { epic: ['epic'], feature: ['epic', 'feature'], story: ['epic', 'feature', 'title'] };

function checkScope(value         )                                             {
  if (!isRecord(value)) return { error: 'scope must be an object' };
  const type = value.type;
  const fields = typeof type === 'string' && Object.hasOwn(SCOPE_FIELDS, type) ? SCOPE_FIELDS[type] : undefined;
  if (!fields || typeof type !== 'string') return { error: 'scope.type must be "epic", "feature" or "story"' };
  const scope              = { type };
  for (const f of fields) {
    const v = value[f];
    if (!isText(v)) return { error: `scope.${f} must be a non-empty string` };
    scope[f] = v;
  }
  const extra = Object.keys(value).filter((k) => k !== 'type' && !fields.includes(k));
  if (extra.length) return { error: `scope.${extra[0]} is not a field of a ${type} scope` };
  return { scope };
}

// The path designs.json records for a FigCraft file: from the project root, with forward slashes, when the file is inside
// it, so that it holds on another machine; else the full path. `root` is an absolute path.
export function recordedPath(given        , root        )         {
  const full = path.resolve(root, given);
  const fromRoot = path.relative(root, full);
  const isInside = fromRoot !== '' && fromRoot !== '..' && !fromRoot.startsWith(`..${path.sep}`) && !path.isAbsolute(fromRoot);
  return isInside ? fromRoot.split(path.sep).join('/') : full;
}

// Whether two recorded or given paths name the same place (path.relative ignores case on Windows).
export function isSameFile(a        , b        , root        )          {
  return path.relative(path.resolve(root, a), path.resolve(root, b)) === '';
}

// The entry a canvas request makes of the one held under its name: a name may go from a link to a file, never from one file
// to another. A later request that does not say `designSystem` keeps what the file's entry already says.
export function nextCanvas(
  held         ,
  request               ,
  root        ,
)                                                                                         {
  const before = isRecord(held) ? held : {};
  const heldFile = typeof before.file === 'string' ? before.file : undefined;
  if (heldFile !== undefined && !isSameFile(heldFile, request.file, root)) return { ok: false, heldFile };
  const file = recordedPath(request.file, root);
  const heldDesignSystem = heldFile !== undefined && typeof before.designSystem === 'boolean' ? before.designSystem : undefined;
  const designSystem = request.designSystem ?? heldDesignSystem;
  const entry            = designSystem === undefined ? { title: request.title, file } : { title: request.title, file, designSystem };
  const isUnchanged = before.title === entry.title && heldFile === file && before.designSystem === designSystem;
  return { ok: true, entry, isUnchanged };
}

function checkCanvas(value                         , extraKeys          )               {
  const errors           = [];
  if (extraKeys.length) errors.push(`${extraKeys.join(', ')} cannot be sent with a canvas definition: send one request form per call.`);
  const { name, title, file, pages, designSystem } = value;
  if (value.url !== undefined) errors.push(NO_CANVAS_LINK);
  const bad = Object.keys(value).filter((k) => k !== 'url' && !CANVAS_FIELDS.includes(k));
  if (bad.length) errors.push(`canvas.${bad[0]} is not allowed: a canvas holds "name", "title", "file", "pages" and "designSystem".`);
  if (!isText(name) || !CANVAS_NAME_PATTERN.test(name)) errors.push('canvas.name must be lowercase words joined by hyphens, such as habits-pages');
  if (!isText(title)) errors.push('canvas.title must be a non-empty string');
  if (!isText(file) || !FIGCRAFT_FILE_PATTERN.test(file)) errors.push('canvas.file must be the path of a FigCraft file, ending in .figcraft');
  if (pages !== undefined && typeof pages !== 'boolean') errors.push('canvas.pages must be true or false');
  if (designSystem !== undefined && typeof designSystem !== 'boolean') errors.push('canvas.designSystem must be true or false');
  if (errors.length || !isText(name) || !isText(title) || !isText(file)) return { ok: false, errors };
  const request                = { form: 'canvas', name, title, file, pages: pages === true };
  if (typeof designSystem === 'boolean') request.designSystem = designSystem;
  return { ok: true, request };
}

// Checks one parsed request. `allowScope: false` turns the scope form off, for a writer with no scopes (the root designs.json).
export function checkPointerRequest(request                         , { allowScope = true }                           = {})               {
  const keys = Object.keys(request);
  if (allowScope && keys.includes('scope') && keys.includes('url')) {
    return { ok: false, errors: ['{ "scope", "url" } is no longer accepted: the design skill writes canvas names only. Record the canvas first with { "canvas": { "name", "title", "file" } }, then send { "scope", "canvas": "<name>" }.'] };
  }
  if (keys.includes('designSystem')) return { ok: false, errors: [NO_DESIGN_SYSTEM_FORM] };
  if (isRecord(request.canvas)) return checkCanvas(request.canvas, keys.filter((k) => k !== 'canvas'));
  if (allowScope && (keys.includes('scope') || keys.includes('canvas'))) {
    const errors           = [];
    const extra = keys.filter((k) => k !== 'scope' && k !== 'canvas');
    if (extra.length) errors.push(`${extra.join(', ')} ${extra.length === 1 ? 'is' : 'are'} not allowed: the entry holds only "scope" and "canvas", and no design content goes in the repo.`);
    const checked = checkScope(request.scope);
    if ('error' in checked) errors.push(checked.error);
    const canvas = request.canvas;
    if (!isText(canvas) || !CANVAS_NAME_PATTERN.test(canvas)) errors.push('canvas must be a canvas name defined in designs.json, in lowercase words joined by hyphens (a link is not accepted).');
    if (errors.length || 'error' in checked || !isText(canvas)) return { ok: false, errors };
    return { ok: true, request: { form: 'scope', scope: checked.scope, canvas } };
  }
  return { ok: false, errors: [allowScope ? FORMS_WITH_SCOPE : FORMS_WITHOUT_SCOPE] };
}
