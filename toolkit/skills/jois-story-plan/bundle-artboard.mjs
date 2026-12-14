#!/usr/bin/env node
// Makes saved artboards open on their own. A board saved from a canvas loads a support script and a stylesheet from paths that exist
// only on the canvas host, leaves its {{prop}} holes unfilled and links to its sibling boards as <stem>.dc.html. Usage:
//   node <skill folder>/bundle-artboard.mjs <board.dc.html>... --css <stylesheet> --out <folder>
// For each board it writes <out>/<stem>.html: the support script and the text/x-dc script are dropped, the <x-dc> and <helmet> tags are
// dropped with their contents kept, the stylesheet link points at ./design-system.css, each {{prop}} hole is filled with the default of
// that prop (keys starting with $ are not props) and each href="<stem>.dc.html" becomes href="<stem>.html". The stylesheet is copied once
// to <out>/design-system.css. Per board it prints the holes it could not fill and whether scripted behaviour was dropped (a script that
// does more than return props). It fetches nothing and writes nothing outside --out. Exit codes: 0 done, 1 a file could not be read or
// written, 2 wrong usage.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const CSS_NAME = 'design-system.css';

const decodeAttr = (s) => s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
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

// Bundles one board. -> { html, unfilled: [names], scripted: boolean }
export function bundleBoard(raw) {
  let html = raw.replace(/\r\n/g, '\n');
  const defaults = propDefaults(html);
  const script = html.match(SCRIPT);
  const scripted = script ? hasLogic(script[1]) : false;
  html = html
    .replace(/<script\b[^>]*\bsrc=["'][^"']*support\.js["'][^>]*>\s*<\/script>\n?/gi, '')
    .replace(/<link\b[^>]*\bhref=["']\/_blob\/[^"']*["'][^>]*>/gi, `<link rel="stylesheet" href="./${CSS_NAME}">`)
    .replace(new RegExp(SCRIPT.source, 'gi'), '')
    .replace(/<\/?(?:x-dc|helmet)>\n?/gi, '')
    .replace(/\{\{\s*([\w$]+)\s*\}\}/g, (hole, key) => (Object.hasOwn(defaults, key) ? String(defaults[key]) : hole))
    .replace(/href="([\w.-]+?)\.dc\.html"/g, 'href="$1.html"');
  const unfilled = [...new Set([...html.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]))];
  return { html, unfilled, scripted };
}

// Bundles the boards into `out`. -> { ok: true, boards: [{ file, stem, unfilled, scripted }], text } | { ok: false, errors }.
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
  const lines = bundled.map((b) => `${b.stem}.html: ${b.unfilled.length ? `unfilled holes: ${b.unfilled.join(', ')}` : 'no unfilled holes'}; ${b.scripted ? 'scripted behaviour dropped' : 'no scripted behaviour'}`);
  lines.push(`wrote ${bundled.length} board${bundled.length === 1 ? '' : 's'} and ${CSS_NAME} to ${out}`);
  return { ok: true, boards: bundled.map(({ file, stem, unfilled, scripted }) => ({ file, stem, unfilled, scripted })), text: lines.join('\n') };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const boards = [];
  let css;
  let out;
  let bad = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--css') css = args[++i];
    else if (args[i] === '--out') out = args[++i];
    else if (args[i].startsWith('--')) bad = true;
    else boards.push(args[i]);
  }
  if (bad || !css || !out || boards.length === 0) {
    console.error('Usage: node bundle-artboard.mjs <board.dc.html>... --css <stylesheet> --out <folder>');
    process.exit(2);
  }
  const result = bundleArtboards({ boards, css, out });
  if (!result.ok) {
    for (const e of result.errors) console.error(e);
    process.exit(1);
  }
  console.log(result.text);
}
