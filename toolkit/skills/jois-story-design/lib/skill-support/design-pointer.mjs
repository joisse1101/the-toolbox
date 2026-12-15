// GENERATED. Do not edit this copy.
// The request checks of the design pointer writers (jois-story-design and jois-design). Pure: no file is read.
// Forms: { designSystem: { title, url } }, { canvas: { name, title, url, pages? } } and, unless turned off, { scope, canvas: "<name>" }.

import { ARTIFACT_LINK_PATTERN, CANVAS_NAME_PATTERN } from './design-index.mjs';

// The keys of designs.json in the order they are written.
export const DESIGNS_KEY_ORDER = ['designSystem', 'canvases', 'pages', 'designs'];

export const FORMS_WITH_SCOPE = 'Send one JSON object: { "designSystem": { title, url } }, { "canvas": { name, title, url, pages? } } or { "scope", "canvas": "<name>" }.';
export const FORMS_WITHOUT_SCOPE = 'Send one JSON object: { "designSystem": { title, url } } or { "canvas": { name, title, url, pages? } }.';

export const isRecord = (v         )                               => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v         )              => typeof v === 'string' && v.trim() !== '';
const linkProblem = (what        )         => `${what} must be a claude.ai artifact link: https://claude.ai/artifact/<id> or https://claude.ai/code/artifact/<id>, with no "#" fragment and nothing after the id.`;

                              
               
                          
 

                            
                                                                   
                                                                                
                                                          

                                                                                                   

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

// Checks one parsed request. `allowScope: false` turns the scope form off, for a writer with no scopes (the root designs.json).
export function checkPointerRequest(request                         , { allowScope = true }                           = {})               {
  const forms = allowScope ? FORMS_WITH_SCOPE : FORMS_WITHOUT_SCOPE;
  const keys = Object.keys(request);
  const errors           = [];
  if (allowScope && keys.includes('scope') && keys.includes('url')) {
    return { ok: false, errors: ['{ "scope", "url" } is no longer accepted: the design skill writes canvas names only. Record the canvas first with { "canvas": { "name", "title", "url" } }, then send { "scope", "canvas": "<name>" }.'] };
  }
  if (keys.includes('designSystem')) {
    const extra = keys.filter((k) => k !== 'designSystem');
    if (extra.length) errors.push(`${extra.join(', ')} cannot be sent with "designSystem": send one request form per call.`);
    const ds = request.designSystem;
    if (!isRecord(ds)) return { ok: false, errors: [...errors, 'designSystem must be an object { "title", "url" }'] };
    const bad = Object.keys(ds).filter((k) => k !== 'title' && k !== 'url');
    if (bad.length) errors.push(`designSystem.${bad[0]} is not allowed: it holds only "title" and "url".`);
    if (!isText(ds.title)) errors.push('designSystem.title must be a non-empty string');
    if (!isText(ds.url) || !ARTIFACT_LINK_PATTERN.test(ds.url)) errors.push(linkProblem('designSystem.url'));
    if (errors.length || !isText(ds.title) || !isText(ds.url)) return { ok: false, errors };
    return { ok: true, request: { form: 'designSystem', value: { title: ds.title, url: ds.url } } };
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
    if (errors.length || !isText(c.name) || !isText(c.title) || !isText(c.url)) return { ok: false, errors };
    return { ok: true, request: { form: 'canvas', name: c.name, title: c.title, url: c.url, pages: c.pages === true } };
  }
  if (allowScope && (keys.includes('scope') || keys.includes('canvas'))) {
    const extra = keys.filter((k) => k !== 'scope' && k !== 'canvas');
    if (extra.length) errors.push(`${extra.join(', ')} ${extra.length === 1 ? 'is' : 'are'} not allowed: the entry holds only "scope" and "canvas", and no design content goes in the repo.`);
    const checked = checkScope(request.scope);
    if ('error' in checked) errors.push(checked.error);
    const canvas = request.canvas;
    if (!isText(canvas) || !CANVAS_NAME_PATTERN.test(canvas)) errors.push('canvas must be a canvas name defined in designs.json, in lowercase words joined by hyphens (a link is not accepted).');
    if (errors.length || 'error' in checked || !isText(canvas)) return { ok: false, errors };
    return { ok: true, request: { form: 'scope', scope: checked.scope, canvas } };
  }
  return { ok: false, errors: [forms] };
}
