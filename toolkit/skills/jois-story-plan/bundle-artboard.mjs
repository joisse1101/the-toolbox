#!/usr/bin/env node
// Makes saved artboards open on their own. A board saved from a canvas loads a support script and a stylesheet from paths that exist
// only on the canvas host, leaves its {{prop}} holes unfilled and links to its sibling boards as <stem>.dc.html. Usage:
//   node <skill folder>/bundle-artboard.mjs <board.dc.html>... --css <stylesheet> --out <folder>
// For each board it writes <out>/<stem>.html: the support script and the text/x-dc script are dropped, the <x-dc> and <helmet> tags are
// dropped with their contents kept, the stylesheet link points at ./design-system.css, each {{prop}} hole is filled with the default of
// that prop (keys starting with $ are not props) and each href="<stem>.dc.html" becomes href="<stem>.html". The stylesheet is copied once
// to <out>/design-system.css. Per board it prints the holes it could not fill and whether scripted behaviour was dropped (a script that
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
// Exit codes: 0 done with no leftover (notes allowed), 1 a file could not be read or written, 2 wrong usage, 3 done (files written)
// but at least one leftover.
//   node <skill folder>/bundle-artboard.mjs --scan-only <folder>
// scans every .html file under the folder, at any depth, in place with the same rules, writes nothing and exits 0 (no leftover), 1
// (folder unreadable or no .html file in it) or 3 (leftovers).

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const CSS_NAME = 'design-system.css';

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

// Whether one reference is something the folder `root` can serve on its own; `dir` is the folder of the file that holds it.
function isLocalReference(value, dir, root) {
  if (value === '' || value.startsWith('#') || /^data:/i.test(value)) return true;
  if (URL_SCHEME.test(value) || value.startsWith('/')) return false;
  if (SIBLING_BOARD.test(value)) return true;
  const bare = value.replace(/[?#].*$/, '');
  let decoded = bare;
  try {
    decoded = decodeURIComponent(bare);
  } catch {
    // A stray % is not an escape; look the file up under its literal name.
  }
  const target = path.resolve(dir, decoded);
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

// The references of one HTML text that the folder `root` cannot serve, `dir` being the folder of the file.
// -> { leftovers: [reference], notes: [reference] }, each reference once and in one list only.
export function sortReferences(html, dir, root = dir) {
  const fileDir = path.resolve(dir);
  const rootDir = path.resolve(root);
  const found = { leftover: new Set(), note: new Set() };
  for (const { value, followed } of referencesIn(html)) {
    const kind = kindOf(value, followed, fileDir, rootDir);
    if (kind) found[kind].add(value);
  }
  for (const loose of html.match(/[^\s"'<>(]*(?:claude\.ai|_blob\/)[^\s"'<>)]*/gi) ?? []) found.leftover.add(cleanRef(loose));
  return { leftovers: [...found.leftover], notes: [...found.note].filter((v) => !found.leftover.has(v)) };
}

// Scans the HTML files `files` (paths relative to `folder`) in place. -> { hits: [{ file, reference }], notes: [{ file, reference }] }
export function scanFiles(folder, files) {
  const hits = [];
  const notes = [];
  for (const file of files) {
    const full = path.join(folder, file);
    const html = fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n');
    const found = sortReferences(html, path.dirname(full), folder);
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
export function bundleBoard(raw) {
  let html = raw.replace(/\r\n/g, '\n');
  const blobs = blobHashes(html);
  const scripts = otherScripts(html);
  const defaults = propDefaults(html);
  const script = html.match(SCRIPT);
  const scripted = script ? hasLogic(script[1]) : false;
  html = html
    .replace(/<script\b([^>]*)>\s*<\/script>\n?/gi, (tag, attrs) => (isSupportScript(attrs) ? '' : tag))
    .replace(/<link\b([^>]*)>/gi, (tag, attrs) => (attrValue(attrs, 'href')?.startsWith('/_blob/') ? `<link rel="stylesheet" href="./${CSS_NAME}">` : tag))
    .replace(new RegExp(SCRIPT.source, 'gi'), '')
    .replace(/<\/?(?:x-dc|helmet)>\n?/gi, '')
    .replace(/\{\{\s*([\w$]+)\s*\}\}/g, (hole, key) => (Object.hasOwn(defaults, key) ? String(defaults[key]) : hole))
    .replace(/href=(["'])([\w.-]+?)\.dc\.html\1/g, 'href=$1$2.html$1');
  const unfilled = [...new Set([...html.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]))];
  return { html, unfilled, scripted, blobs, scripts };
}

// Bundles the boards into `out`, then scans the written files.
// -> { ok: true, boards: [{ file, stem, unfilled, scripted, blobs, scripts }], leftovers: [{ file, reference }], notes: [{ file, reference }], text }
//  | { ok: false, errors }.
export function bundleArtboards({ boards, css, out }) {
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
      bundled.push({ file, stem, ...bundleBoard(fs.readFileSync(file, 'utf8')) });
    } catch (err) {
      errors.push(`${file} cannot be read: ${err.message}`);
    }
  }
  if (errors.length) return { ok: false, errors };
  try {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, CSS_NAME), cssText);
    for (const b of bundled) fs.writeFileSync(path.join(outDir, `${b.stem}.html`), b.html);
  } catch (err) {
    return { ok: false, errors: [`Could not write to ${out}: ${err.message}`] };
  }
  const lines = [];
  for (const b of bundled) {
    lines.push(`${b.stem}.html: ${b.unfilled.length ? `unfilled holes: ${b.unfilled.join(', ')}` : 'no unfilled holes'}; ${b.scripted ? 'scripted behaviour dropped' : 'no scripted behaviour'}`);
    if (b.blobs.length > 1) lines.push(`${b.stem}.html: /_blob/ links: ${b.blobs.join(', ')}`);
    if (b.scripts.length) lines.push(`${b.stem}.html: script tags: ${b.scripts.join(', ')}`);
  }
  lines.push(`wrote ${bundled.length} board${bundled.length === 1 ? '' : 's'} and ${CSS_NAME} to ${out}`);
  // Two distinct hashes cannot be told apart once both links point at the one stylesheet, so each is a leftover here.
  const blobHits = bundled.flatMap((b) => (b.blobs.length > 1 ? b.blobs.map((hash) => ({ file: `${b.stem}.html`, reference: `/_blob/${hash}` })) : []));
  let leftovers;
  let notes;
  try {
    const found = scanFiles(outDir, bundled.map((b) => `${b.stem}.html`));
    leftovers = dedupeHits([...blobHits, ...found.hits]);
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
  let bad = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--css') css = args[++i];
    else if (args[i] === '--out') out = args[++i];
    else if (args[i] === '--scan-only') scanOnly = args[++i];
    else if (args[i].startsWith('--')) bad = true;
    else boards.push(args[i]);
  }
  const bundleUsage = !bad && !scanOnly && css && out && boards.length > 0;
  const scanUsage = !bad && scanOnly && !css && !out && boards.length === 0;
  if (!bundleUsage && !scanUsage) {
    console.error('Usage: node bundle-artboard.mjs <board.dc.html>... --css <stylesheet> --out <folder>\n       node bundle-artboard.mjs --scan-only <folder>\nExit codes: 0 no leftover (notes allowed), 1 a file could not be read or written, 2 wrong usage, 3 done but a leftover is left: a claude.ai or /_blob/ reference, or a file the page loads that is not in the folder');
    process.exit(2);
  }
  const result = scanUsage ? scanFolder(scanOnly) : bundleArtboards({ boards, css, out });
  if (!result.ok) {
    for (const e of result.errors) console.error(e);
    process.exit(1);
  }
  console.log(result.text);
  if ((result.leftovers ?? result.hits).length > 0) process.exitCode = 3;
}
