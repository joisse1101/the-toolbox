// Reads a saved reply of mcp__claude-artifacts__list_files. The reply is text: a notice, then one JSON object, then perhaps more text.
// Nothing of the reply is ever quoted in a message, because it can hold a link.

import fs from 'node:fs';

const PREFIX = 'project/';

// The offset just past the brace that closes the one at `start`, or -1. Braces inside strings do not count.
function closingBrace(text, start) {
  let depth = 0;
  let inString = false;
  for (let at = start; at < text.length; at++) {
    const char = text[at];
    if (inString) {
      if (char === '\\') at++;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return at + 1;
  }
  return -1;
}

// The notice can hold braces of its own, so each "{" is tried until one starts an object of the right shape.
function findList(text) {
  for (let start = text.indexOf('{'); start >= 0; start = text.indexOf('{', start + 1)) {
    const end = closingBrace(text, start);
    if (end < 0) continue;
    try {
      const value = JSON.parse(text.slice(start, end));
      if (typeof value.version === 'string' && value.version && Array.isArray(value.files)) return value;
    } catch {
      // Not the object; the next "{" may be.
    }
  }
  return null;
}

// -> { version, files: Map<path as the export has it, sha256 or null> } | { reason }. A file without a fingerprint is kept, so that
// "listed without one" is told apart from "not listed".
export function readList(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    return { reason: `${file} cannot be read: ${err.code ?? 'unknown error'}` };
  }
  const list = findList(text);
  if (!list) return { reason: `${file} holds no list_files reply with a version and files` };
  const files = new Map();
  for (const entry of list.files) {
    // Files of the canvas type are not part of the project.
    if (!entry || entry.of_type || typeof entry.path !== 'string' || !entry.path.startsWith(PREFIX)) continue;
    files.set(entry.path.slice(PREFIX.length), typeof entry.sha256 === 'string' && entry.sha256 ? entry.sha256 : null);
  }
  if (files.size === 0) return { reason: `${file} lists no file of the canvas` };
  return { version: list.version, files };
}
