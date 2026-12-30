// The files a screen or a stylesheet loads. References are taken only from tags and CSS: the text of a <script> holds lines such as
// `src = all[from]` that look like references and are not.

import path from 'node:path';

// A comment, a whole script or style element, or any other start tag. A ">" inside a quoted value does not end a tag.
const MARKUP = /<!--[\s\S]*?-->|<(script|style)(?=[\s/>])((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)<\/\1\s*>|<([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
const ATTR = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi;
const CSS_IMPORT = /@import\s+(?:"([^"]*)"|'([^']*)')/gi;
// The URL of one srcset candidate: it ends at the first space outside a {{ }} hole.
const SRCSET_URL = /^(?:\{\{.*?\}\}|\S)*/;
const URL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const HOLE = /\{\{/;

const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/gi, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function attributes(text) {
  const found = new Map();
  for (const [, name, double, single, bare] of text.matchAll(ATTR)) {
    const key = name.toLowerCase();
    if (!found.has(key)) found.set(key, decode(double ?? single ?? bare ?? '').trim());
  }
  return found;
}

export function cssReferences(css) {
  const text = css.replace(CSS_COMMENT, '');
  return [...[...text.matchAll(CSS_URL)].map((m) => m[1] ?? m[2] ?? m[3]), ...[...text.matchAll(CSS_IMPORT)].map((m) => m[1] ?? m[2])].map((value) => value.trim());
}

// What one start tag loads. The href of a link to read, such as <a>, is left out, so that a link to another screen is not followed.
function tagReferences(tag, attrs) {
  const found = [];
  if (attrs.has('src')) found.push(attrs.get('src'));
  if (tag === 'link' && /\bstylesheet\b/i.test(attrs.get('rel') ?? '') && attrs.has('href')) found.push(attrs.get('href'));
  // A data: URI holds commas, so such a list cannot be split into its candidates.
  const srcset = attrs.get('srcset');
  if (srcset && !/data:/i.test(srcset)) found.push(...srcset.split(',').map((part) => part.trim().match(SRCSET_URL)[0]));
  if (attrs.has('style')) found.push(...cssReferences(attrs.get('style')));
  return found;
}

// -> { references: [value], imports: [names of the screens that <dc-import> mounts] }
export function htmlReferences(html) {
  const references = [];
  const imports = [];
  for (const [, rawName, rawAttrs, body, tagName, tagAttrs] of html.matchAll(MARKUP)) {
    const tag = (rawName ?? tagName)?.toLowerCase();
    if (!tag) continue;
    const attrs = attributes(rawAttrs ?? tagAttrs);
    references.push(...tagReferences(tag, attrs));
    if (tag === 'style') references.push(...cssReferences(body));
    if (tag === 'dc-import' && attrs.get('name') && !HOLE.test(attrs.get('name'))) imports.push(attrs.get('name'));
  }
  return { references, imports };
}

// The path in the export that a reference of the file `from` names: { path } or { outside: true }, or null when it names no file of
// the export (an anchor, a web address, data:, mailto: or a value the runtime fills in).
export function resolveReference(from, value) {
  if (value === '' || value.startsWith('#') || value.startsWith('//') || URL_SCHEME.test(value) || HOLE.test(value)) return null;
  let bare = value.replace(/[?#].*$/, '');
  try {
    bare = decodeURIComponent(bare);
  } catch {
    // A stray % is not an escape; the file is looked up under its literal name.
  }
  if (bare === '') return null;
  // A path that starts with "/" is served from the top of the folder.
  const target = bare.startsWith('/') ? path.posix.normalize(bare.replace(/^\/+/, '')) : path.posix.join(path.posix.dirname(from), bare);
  if (target === '..' || target.startsWith('../')) return { outside: true };
  return { path: target };
}
