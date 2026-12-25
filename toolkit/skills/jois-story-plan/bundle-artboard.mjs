#!/usr/bin/env node
// Makes saved artboards open on their own. A board saved from a canvas loads a support script and a stylesheet from paths that exist
// only on the canvas host, leaves its {{prop}} holes unfilled and links to its sibling boards as <stem>.dc.html. Usage:
//   node <skill folder>/bundle-artboard.mjs <board.dc.html>... --css <stylesheet> --out <folder> [--files <folder>] [--canvas <name>]
// --canvas names the canvas the boards come from, so that two canvases can share one <out>: the stylesheet is then written as
// design-system.<name>.css and each canvas file as design-system.<name>.<path with - for />, wherever this text says design-system.css
// or design-system.<path>. A name is lowercase words of letters and digits joined by single hyphens.
// For each board it writes <out>/<stem>.html: the support script and the text/x-dc script are dropped, the <x-dc> and <helmet> tags are
// dropped with their contents kept, the stylesheet link points at ./design-system.css, each {{prop}} hole is filled with the default of
// that prop (keys starting with $ are not props) and each href="<stem>.dc.html" becomes href="<stem>.html". The stylesheet is copied once
// to <out>/design-system.css.
// A stylesheet or image the board loads by a relative path (a stylesheet link, <img src>, srcset, url(...), @import) is a canvas file,
// looked for at that path from the board's own folder, or with --files only from that folder, for every board. It is copied once, as
// bytes, to <out>/design-system.<path with - for />, and the reference is rewritten to the copy. A path that leaves the folder it is
// looked for in is never read, a script is never copied, and two paths that
// give one name, or a path that gives the stylesheet's own name, are an input error. Each copied stylesheet is scanned like the boards, from <out>; references inside it are not
// followed. A canvas file that is not saved is printed once over all boards as "missing canvas file: project/<path>". For a board that
// loads a script of the canvas, "<stem>.html: components not shown: <names>" names the components of its <x-import> tags.
// Per board it prints the holes it could not fill and whether scripted behaviour was dropped (a script that
// does more than return props). It also prints, per board, a line "/_blob/ links: <hash>, <hash>" when the board holds more than one
// distinct /_blob/ reference of any kind (they cannot be mapped to one file), and a line "script tags: <src>, ..." for every script tag other than the
// support script and the text/x-dc script ("inline script" when it has no src). After writing, it scans each bundled file for a
// reference that the folder cannot serve. It reads src, href, srcset, url(...) and @import values, in any quoting style, and sorts each
// into a leftover or a note. The href of an <a> or <area> tag is followed by the reader; every other reference is loaded by the page.
// The first rule that matches wins:
//   a claude.ai address or a _blob/ path                                                       leftover
//   empty, a same-page # anchor, a data: URI, a file inside the folder or a sibling <stem>.html   nothing
//   a value that holds an unfilled {{...}} hole                                                note
//   an http:, https: or // address                                                             note
//   anything else (mailto:, /settings, a missing file, a path that climbs out of the folder)   note when followed, leftover when loaded
// A board with two distinct /_blob/ hashes is a leftover for each hash. A leftover is printed as "<file>: <reference>" and a note as
// "note: <file>: <reference>" (a reference over 80 characters is cut with an ellipsis); a reference that is both in one file is printed
// as a leftover only. It fetches nothing and writes nothing outside --out.
// Exit codes: 0 done with no leftover (notes allowed), 1 a file could not be read or written or two canvas files give one name, 2 wrong usage, 3 done (files written)
// but at least one leftover.
//   node <skill folder>/bundle-artboard.mjs --scan-only <folder>
// scans every .html file under the folder, at any depth, in place with the same rules, writes nothing and exits 0 (no leftover), 1
// (folder unreadable or no .html file in it) or 3 (leftovers).

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const CSS_NAME = 'design-system.css';
const COPY_PREFIX = 'design-system.'; // what the name of every copied canvas file starts with
const CANVAS_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/; // it becomes part of a file name
// The file name of the stylesheet, with or without a canvas name.
const sheetName = (canvasName) => (canvasName === undefined ? CSS_NAME : `${COPY_PREFIX}${canvasName}.css`);

const decodeAttr = (s) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/gi, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const stemOf = (file) => path.basename(file).replace(/(\.dc)?\.html?$/i, '');
const SCRIPT = /<script\b[^>]*\btype=["']text\/x-dc["'][^>]*>([\s\S]*?)<\/script>\s*/i;

// The default of every prop that has one, read from the data-props attribute of the script. Keys starting with $ are not props.
function propDefaults(html) {
  const m = html.match(/data-props='([^']*)'/) ?? html.match(/data-props="([^"]*)"/);
  if (!m) return {};
  let props;
  try {
    props = JSON.parse(decodeAttr(m[1]));
  } catch {
    return {};
  }
  const out = {};
  for (const [key, def] of Object.entries(props ?? {})) {
    if (!key.startsWith('$') && def && typeof def === 'object' && 'default' in def) out[key] = def.default;
  }
  return out;
}

// Whether the script of the board does more than renderVals returning props: another method, a handler or state.
function hasLogic(scriptText) {
  let rest = scriptText;
  const head = scriptText.match(/\brenderVals\s*\(\s*\)\s*\{/);
  if (head) {
    let depth = 1;
    let end = head.index + head[0].length;
    for (; end < scriptText.length && depth > 0; end++) {
      if (scriptText[end] === '{') depth++;
      else if (scriptText[end] === '}') depth--;
    }
    rest = scriptText.slice(0, head.index) + scriptText.slice(end);
  }
  const afterClass = rest.replace(/class\s+\w+\s+extends\s+\w+\s*\{/, '');
  return /\b(?!if\b|for\b|while\b|switch\b|catch\b)[A-Za-z_$][\w$]*\s*\([^)]*\)\s*\{/.test(afterClass) || /\bsetState\b|\bthis\.state\b|addEventListener|=>/.test(afterClass);
}

// One pattern for a src or href attribute in every quoting style, with optional spaces around "=". Groups: 1 name, 2/3/4 value.
const ATTR = /\b(src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
const SRCSET = /\bsrcset\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi;
const CSS_IMPORT = /@import\s+(?:"([^"]*)"|'([^']*)')/gi;
const SIBLING_BOARD = /^(?:\.\/)?[\w.-]+\.html?(?:[?#].*)?$/i;
const URL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
// A whole <a> or <area> start tag; a ">" inside a quoted value does not end it.
const LINK_TAG = /<(?:a|area)(?=[\s/>])(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
// The URL of one srcset candidate: it ends at the first space outside a {{ }} hole.
const SRCSET_URL = /^(?:\{\{.*?\}\}|\S)*/;
const CLAUDE_ONLY = /claude\.ai|_blob\//i;
const HOLE = /\{\{[^}]*\}\}/;
const PUBLIC_ADDRESS = /^(?:https?:|\/\/)/i;
const MAX_SHOWN = 80;

// A reference as written in markup: entities decoded, then whitespace and surrounding quotes removed.
const cleanRef = (raw) => decodeAttr(raw).trim().replace(/^["']+|["']+$/g, '');
const shown = (reference) => (reference.length > MAX_SHOWN ? `${reference.slice(0, MAX_SHOWN - 1)}…` : reference);
const hitLine = (h) => `${h.file}: ${shown(h.reference)}`;
const noteLine = (n) => `note: ${hitLine(n)}`;

// The value of the src or href attribute `name` in the attribute text of one tag, or undefined.
function attrValue(attrs, name) {
  for (const m of attrs.matchAll(ATTR)) {
    if (m[1].toLowerCase() === name) return cleanRef(m[2] ?? m[3] ?? m[4]);
  }
  return undefined;
}

const isSupportScript = (attrs) => /support\.js$/i.test((attrValue(attrs, 'src') ?? '').replace(/[?#].*$/, ''));

// The distinct /_blob/ hashes a board links, in order of appearance.
function blobHashes(html) {
  return [...new Set([...html.matchAll(/\/_blob\/([\w.-]+)/g)].map((m) => m[1]))];
}

// The src of every script tag other than the support script and the text/x-dc script; an inline script is named "inline script".
function otherScripts(html) {
  const found = [];
  for (const [, attrs] of html.matchAll(/<script\b([^>]*)>/gi)) {
    if (/\btype\s*=\s*["']?text\/x-dc/i.test(attrs) || isSupportScript(attrs)) continue;
    found.push(attrValue(attrs, 'src') ?? 'inline script');
  }
  return found;
}

// The file path a relative reference names: without its query and hash, escapes decoded.
function decodedPath(value) {
  const bare = value.replace(/[?#].*$/, '');
  try {
    return decodeURIComponent(bare);
  } catch {
    // A stray % is not an escape; look the file up under its literal name.
    return bare;
  }
}

// Whether one reference is something the folder `root` can serve on its own; `dir` is the folder of the file that holds it.
function isLocalReference(value, dir, root) {
  if (value === '' || value.startsWith('#') || /^data:/i.test(value)) return true;
  if (URL_SCHEME.test(value) || value.startsWith('/')) return false;
  if (SIBLING_BOARD.test(value)) return true;
  const target = path.resolve(dir, decodedPath(value));
  const inside = target === root || target.startsWith(root + path.sep);
  return inside && fs.existsSync(target) && fs.statSync(target).isFile();
}

// 'leftover', 'note' or null (nothing to report) for one reference; `followed` is true for the href of a link the reader follows.
function kindOf(value, followed, dir, root) {
  if (CLAUDE_ONLY.test(value)) return 'leftover';
  if (isLocalReference(value, dir, root)) return null;
  if (HOLE.test(value) || PUBLIC_ADDRESS.test(value)) return 'note';
  return followed ? 'note' : 'leftover';
}

// Every src, href, url(...), srcset and @import reference of one HTML text, cleaned. -> [{ value, followed }]
function referencesIn(html) {
  const followed = [];
  // The href of each link tag is taken out here, so that what is left holds only what the page loads.
  const rest = html.replace(LINK_TAG, (tag) =>
    tag.replace(ATTR, (attr, name, double, single, bare) => {
      if (name.toLowerCase() !== 'href') return attr;
      followed.push(double ?? single ?? bare);
      return '';
    }),
  );
  const loaded = [
    ...[...rest.matchAll(ATTR)].map((m) => m[2] ?? m[3] ?? m[4]),
    ...[...rest.matchAll(CSS_URL)].map((m) => m[1] ?? m[2] ?? m[3]),
    ...[...rest.matchAll(CSS_IMPORT)].map((m) => m[1] ?? m[2]),
    ...[...rest.matchAll(SRCSET)].flatMap((m) => (m[1] ?? m[2] ?? m[3]).split(',').map((part) => part.trim().match(SRCSET_URL)[0])),
  ];
  return [...followed.map((raw) => ({ value: cleanRef(raw), followed: true })), ...loaded.map((raw) => ({ value: cleanRef(raw), followed: false }))];
}

// The url(...) and @import references of one stylesheet, which has no tags or attributes.
function referencesInCss(css) {
  const raws = [...[...css.matchAll(CSS_URL)].map((m) => m[1] ?? m[2] ?? m[3]), ...[...css.matchAll(CSS_IMPORT)].map((m) => m[1] ?? m[2])];
  return raws.map((raw) => ({ value: cleanRef(raw), followed: false }));
}

// The references of one HTML text that the folder `root` cannot serve, `dir` being the folder of the file.
// -> { leftovers: [reference], notes: [reference] }, each reference once and in one list only.
export function sortReferences(html, dir, root = dir, references = referencesIn(html)) {
  const fileDir = path.resolve(dir);
  const rootDir = path.resolve(root);
  const found = { leftover: new Set(), note: new Set() };
  for (const { value, followed } of references) {
    const kind = kindOf(value, followed, fileDir, rootDir);
    if (kind) found[kind].add(value);
  }
  for (const loose of html.match(/[^\s"'<>(]*(?:claude\.ai|_blob\/)[^\s"'<>)]*/gi) ?? []) found.leftover.add(cleanRef(loose));
  return { leftovers: [...found.leftover], notes: [...found.note].filter((v) => !found.leftover.has(v)) };
}

// Scans the HTML files `files` (paths relative to `folder`) in place; the files named in `stylesheets` are read as CSS. -> { hits: [{ file, reference }], notes: [{ file, reference }] }
export function scanFiles(folder, files, stylesheets = new Set()) {
  const hits = [];
  const notes = [];
  for (const file of files) {
    const full = path.join(folder, file);
    const html = fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n');
    const found = sortReferences(html, path.dirname(full), folder, stylesheets.has(file) ? referencesInCss(html) : undefined);
    for (const reference of found.leftovers) hits.push({ file, reference });
    for (const reference of found.notes) notes.push({ file, reference });
  }
  return { hits, notes };
}

function dedupeHits(hits) {
  const seen = new Set();
  return hits.filter((h) => {
    const key = `${h.file}\0${h.reference}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Every .html file under `folder`, at any depth, as paths relative to it.
function htmlFilesUnder(folder) {
  return fs
    .readdirSync(folder, { recursive: true })
    .filter((name) => /\.html?$/i.test(name) && fs.statSync(path.join(folder, name)).isFile())
    .map((name) => name.split(path.sep).join('/'))
    .sort();
}

// Scans a folder in place and writes nothing. -> { ok: true, hits, notes, text } | { ok: false, errors }.
export function scanFolder(folder) {
  let files;
  let found;
  try {
    files = htmlFilesUnder(folder);
    if (files.length === 0) return { ok: false, errors: [`no html files in ${folder}`] };
    found = scanFiles(folder, files);
  } catch (err) {
    return { ok: false, errors: [`${folder} cannot be scanned: ${err.message}`] };
  }
  const { hits, notes } = found;
  const lines = [...hits.map(hitLine), ...notes.map(noteLine)];
  lines.push(`scanned ${files.length} html file${files.length === 1 ? '' : 's'} in ${folder}: ${hits.length} leftover reference${hits.length === 1 ? '' : 's'}, ${notes.length} note${notes.length === 1 ? '' : 's'}`);
  return { ok: true, hits, notes, text: lines.join('\n') };
}

// Bundles one board. -> { html, unfilled: [names], scripted: boolean, blobs: [hashes], scripts: [src] }
export function bundleBoard(raw, canvasName) {
  let html = raw.replace(/\r\n/g, '\n');
  const blobs = blobHashes(html);
  const scripts = otherScripts(html);
  const defaults = propDefaults(html);
  const script = html.match(SCRIPT);
  const scripted = script ? hasLogic(script[1]) : false;
  html = html
    .replace(/<script\b([^>]*)>\s*<\/script>\n?/gi, (tag, attrs) => (isSupportScript(attrs) ? '' : tag))
    .replace(/<link\b([^>]*)>/gi, (tag, attrs) => (attrValue(attrs, 'href')?.startsWith('/_blob/') ? `<link rel="stylesheet" href="./${sheetName(canvasName)}">` : tag))
    .replace(new RegExp(SCRIPT.source, 'gi'), '')
    .replace(/<\/?(?:x-dc|helmet)>\n?/gi, '')
    .replace(/\{\{\s*([\w$]+)\s*\}\}/g, (hole, key) => (Object.hasOwn(defaults, key) ? String(defaults[key]) : hole))
    .replace(/href=(["'])([\w.-]+?)\.dc\.html\1/g, 'href=$1$2.html$1');
  const unfilled = [...new Set([...html.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]))];
  return { html, unfilled, scripted, blobs, scripts };
}

// The canvas file a loaded reference names, seen from the folder `dir` of the canvas files: { rel, target, hash }, or null when it names none
// (a web or claude.ai address, data:, a {{hole}}, a root-relative path, a page, the stylesheet `sheet` the board already links, or a path that leaves the folder).
function canvasFile(value, dir, sheet) {
  if (/^[#/]/.test(value) || URL_SCHEME.test(value) || CLAUDE_ONLY.test(value) || HOLE.test(value)) return null;
  const target = path.resolve(dir, decodedPath(value));
  const rel = path.relative(dir, target).split(path.sep).join('/');
  if (rel === '' || rel === '..' || rel.startsWith('../') || path.isAbsolute(rel)) return null;
  if (rel === sheet || /\.html?$/i.test(rel)) return null;
  return { rel, target, hash: value.match(/#.*$/)?.[0] ?? '' };
}

const copyName = (rel, canvasName) => `${COPY_PREFIX}${canvasName === undefined ? '' : `${canvasName}.`}${rel.replaceAll('/', '-')}`;
const encodeName = (name) => encodeURIComponent(name).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// Records the canvas file one reference names in `canvas` and returns the reference to the copy, or null when it stays as it is.
function copyReference(raw, dir, isSheet, canvas) {
  const sheet = sheetName(canvas.name);
  const file = canvasFile(cleanRef(raw), dir, sheet);
  if (!file) return null;
  if (!fs.existsSync(file.target) || !fs.statSync(file.target).isFile()) {
    canvas.missing.add(file.rel);
    return null;
  }
  const name = copyName(file.rel, canvas.name);
  const copy = canvas.copies.get(name);
  // Without regard to case: some file systems would write both names to one file.
  if (name.toLowerCase() === sheet) {
    canvas.errors.add(`The design system stylesheet and ${file.rel} would both be written as ${sheet}; rename ${file.rel} on the canvas.`);
  } else if (!copy) {
    try {
      canvas.copies.set(name, { rel: file.rel, bytes: fs.readFileSync(file.target), stylesheet: isSheet || /\.css$/i.test(file.rel) });
    } catch (err) {
      canvas.errors.add(`${file.target} cannot be read: ${err.message}`);
    }
  } else if (copy.rel !== file.rel) {
    canvas.errors.add(`${copy.rel} and ${file.rel} would both be copied as ${name}; rename one of them on the canvas.`);
  }
  return `./${encodeName(name)}${file.hash}`;
}

// The quoting written inside a value, such as the &quot; of url(&quot;a.png&quot;).
const OPENING = /^(?:\s|["']|&quot;|&apos;|&#0?39;|&#x27;)*/i;
const CLOSING = /(?:\s|["']|&quot;|&apos;|&#0?39;|&#x27;)*$/i;

// `match` with the reference `raw` inside it replaced by the path of its copy, when it names a saved canvas file.
function relink(match, raw, dir, isSheet, canvas) {
  const to = copyReference(raw, dir, isSheet, canvas);
  if (to === null) return match;
  const at = match.lastIndexOf(raw);
  return match.slice(0, at) + raw.match(OPENING)[0] + to + raw.match(CLOSING)[0] + match.slice(at + raw.length);
}

// A start tag of one of these names, and its own src or href (not data-src and the like).
const STYLESHEET_OR_IMG = /<(?:link|img)(?=[\s/>])(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
const OWN_ATTR = /(?<![\w:-])(src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
const OWN_SRCSET = /(?<![\w:-])srcset\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;

function relinkTag(tag, dir, canvas) {
  const isLink = /^<link/i.test(tag);
  if (isLink && !/\brel\s*=\s*["']?[^"'>]*\bstylesheet\b/i.test(tag)) return tag;
  const wanted = isLink ? 'href' : 'src';
  return tag.replace(OWN_ATTR, (attr, name, double, single, bare) => (name.toLowerCase() === wanted ? relink(attr, double ?? single ?? bare, dir, isLink, canvas) : attr));
}

function relinkSrcset(attr, value, dir, canvas) {
  // A data: URI holds commas, so such a list cannot be split into its candidates.
  if (/data:/i.test(value)) return attr;
  const parts = value.split(',').map((part) => {
    const url = part.trimStart().match(SRCSET_URL)[0];
    return url ? relink(part, url, dir, false, canvas) : part;
  });
  return attr.replace(value, () => parts.join(','));
}

// The board with each saved canvas file it loads pointed at its copy; what a <script> holds is left alone.
function linkCanvasFiles(html, dir, canvas) {
  const relinked = (part) =>
    part
      .replace(STYLESHEET_OR_IMG, (tag) => relinkTag(tag, dir, canvas))
      .replace(OWN_SRCSET, (attr, double, single, bare) => relinkSrcset(attr, double ?? single ?? bare, dir, canvas))
      .replace(CSS_URL, (match, double, single, bare) => relink(match, double ?? single ?? bare, dir, false, canvas))
      .replace(CSS_IMPORT, (match, double, single) => relink(match, double ?? single, dir, true, canvas));
  // The odd parts of the split are the script elements.
  return html
    .split(/(<script\b[\s\S]*?<\/script\s*>)/i)
    .map((part, i) => (i % 2 ? part : relinked(part)))
    .join('');
}

// The names of the components the <x-import> tags of a board ask the canvas's scripts for, each once.
function componentNames(html) {
  const names = [...html.matchAll(/<x-import\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)].map((m) => m[0].match(/\bcomponent-from-global-scope\s*=\s*["']?([^"'\s>]+)/i)?.[1]);
  return [...new Set(names.filter(Boolean))];
}

// Bundles the boards into `out`, then scans the written files.
// -> { ok: true, boards: [{ file, stem, unfilled, scripted, blobs, scripts }], leftovers: [{ file, reference }], notes: [{ file, reference }], text }
//  | { ok: false, errors }.
export function bundleArtboards({ boards, css, out, files, canvasName }) {
  if (canvasName !== undefined && !CANVAS_NAME.test(canvasName)) return { ok: false, errors: [`${canvasName} is not a canvas name: use lowercase words joined by hyphens.`] };
  const sheet = sheetName(canvasName);
  const errors = [];
  const outDir = path.resolve(out);
  const inputs = boards.map((file) => ({ file, stem: stemOf(file) }));
  const seen = new Set();
  for (const { file, stem } of inputs) {
    if (seen.has(stem)) errors.push(`${file}: another board already has the name ${stem}.html.`);
    seen.add(stem);
    if (path.resolve(file) === path.join(outDir, `${stem}.html`)) errors.push(`${file}: the output would overwrite the board itself; choose another --out folder.`);
  }
  let cssText;
  try {
    cssText = fs.readFileSync(css, 'utf8');
  } catch (err) {
    errors.push(`${css} cannot be read: ${err.message}`);
  }
  const bundled = [];
  for (const { file, stem } of inputs) {
    try {
      bundled.push({ file, stem, ...bundleBoard(fs.readFileSync(file, 'utf8'), canvasName) });
    } catch (err) {
      errors.push(`${file} cannot be read: ${err.message}`);
    }
  }
  if (errors.length) return { ok: false, errors };
  const canvas = { name: canvasName, copies: new Map(), missing: new Set(), errors: new Set() };
  for (const b of bundled) {
    const dir = files ? path.resolve(files) : path.dirname(path.resolve(b.file));
    b.html = linkCanvasFiles(b.html, dir, canvas);
    b.canvasScripts = b.scripts.filter((src) => src !== 'inline script' && canvasFile(src, dir, sheet));
    b.components = b.canvasScripts.length ? componentNames(b.html) : [];
  }
  if (canvas.errors.size) return { ok: false, errors: [...canvas.errors] };
  try {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, sheet), cssText);
    for (const [name, copy] of canvas.copies) fs.writeFileSync(path.join(outDir, name), copy.bytes);
    for (const b of bundled) fs.writeFileSync(path.join(outDir, `${b.stem}.html`), b.html);
  } catch (err) {
    return { ok: false, errors: [`Could not write to ${out}: ${err.message}`] };
  }
  const lines = [];
  for (const b of bundled) {
    lines.push(`${b.stem}.html: ${b.unfilled.length ? `unfilled holes: ${b.unfilled.join(', ')}` : 'no unfilled holes'}; ${b.scripted ? 'scripted behaviour dropped' : 'no scripted behaviour'}`);
    if (b.blobs.length > 1) lines.push(`${b.stem}.html: /_blob/ links: ${b.blobs.join(', ')}`);
    if (b.scripts.length) lines.push(`${b.stem}.html: script tags: ${b.scripts.join(', ')}`);
    if (b.components.length) lines.push(`${b.stem}.html: components not shown: ${b.components.join(', ')}`);
  }
  lines.push(...[...canvas.missing].map((rel) => `missing canvas file: project/${rel}`));
  lines.push(`wrote ${bundled.length} board${bundled.length === 1 ? '' : 's'} and ${sheet} to ${out}`);
  // Two distinct hashes cannot be told apart once both links point at the one stylesheet, so each is a leftover here.
  const blobHits = bundled.flatMap((b) => (b.blobs.length > 1 ? b.blobs.map((hash) => ({ file: `${b.stem}.html`, reference: `/_blob/${hash}` })) : []));
  // A script of the canvas is never copied, so it stays a leftover whatever --out happens to hold.
  const scriptHits = bundled.flatMap((b) => b.canvasScripts.map((src) => ({ file: `${b.stem}.html`, reference: src })));
  const stylesheets = new Set([...canvas.copies].filter(([, copy]) => copy.stylesheet).map(([name]) => name));
  let leftovers;
  let notes;
  try {
    const found = scanFiles(outDir, [...bundled.map((b) => `${b.stem}.html`), ...stylesheets], stylesheets);
    leftovers = dedupeHits([...blobHits, ...scriptHits, ...found.hits]);
    notes = found.notes;
  } catch (err) {
    return { ok: false, errors: [`Could not scan ${out}: ${err.message}`] };
  }
  lines.push(...leftovers.map(hitLine), ...notes.map(noteLine));
  const summaries = bundled.map(({ file, stem, unfilled, scripted, blobs, scripts }) => ({ file, stem, unfilled, scripted, blobs, scripts }));
  return { ok: true, boards: summaries, leftovers, notes, text: lines.join('\n') };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const boards = [];
  let css;
  let out;
  let scanOnly;
  let files;
  let canvasName;
  let bad = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--css') css = args[++i];
    else if (args[i] === '--out') out = args[++i];
    else if (args[i] === '--scan-only') scanOnly = args[++i];
    else if (args[i] === '--files') {
      files = args[++i];
      // Without a folder the script would look beside the boards again.
      if (!files) bad = true;
    } else if (args[i] === '--canvas') {
      canvasName = args[++i];
      if (canvasName === undefined || !CANVAS_NAME.test(canvasName)) bad = true;
    } else if (args[i].startsWith('--')) bad = true;
    else boards.push(args[i]);
  }
  const bundleUsage = !bad && !scanOnly && css && out && boards.length > 0;
  const scanUsage = !bad && scanOnly && !css && !out && !files && canvasName === undefined && boards.length === 0;
  if (!bundleUsage && !scanUsage) {
    console.error('Usage: node bundle-artboard.mjs <board.dc.html>... --css <stylesheet> --out <folder> [--files <folder>] [--canvas <name>]\n       node bundle-artboard.mjs --scan-only <folder>\nExit codes: 0 no leftover (notes allowed), 1 a file could not be read or written, 2 wrong usage, 3 done but a leftover is left: a claude.ai or /_blob/ reference, or a file the page loads that is not in the folder');
    process.exit(2);
  }
  const result = scanUsage ? scanFolder(scanOnly) : bundleArtboards({ boards, css, out, files, canvasName });
  if (!result.ok) {
    for (const e of result.errors) console.error(e);
    process.exit(1);
  }
  console.log(result.text);
  if ((result.leftovers ?? result.hits).length > 0) process.exitCode = 3;
}
