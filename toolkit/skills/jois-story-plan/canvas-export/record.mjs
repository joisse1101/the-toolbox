// pack.json, the record a pack keeps of its screens and files. It holds no time and no zip name, so that packing twice gives no
// difference in git, and no link or machine path, because it is committed.

import fs from 'node:fs';
import path from 'node:path';
import { isSafePath } from './zip.mjs';

export const RECORD_NAME = 'pack.json';

const LINK = /\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)]*|(?<![\w-])(?:[\w-]+\.)*claude\.ai\/[^\s"'<>)]*/gi;
const MACHINE_PATH = /\b[a-z]:[\\/][^\s"'<>)]*|(?<![\w.}/-])\/(?:Users|home|tmp|private|var)\/[^\s"'<>)]*/gi;

// A check words its problems from what a browser said, which can name addresses and folders.
export const scrub = (sentence) => String(sentence).replace(LINK, '<link>').replace(MACHINE_PATH, '<path>');

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// The text of the record for the screens [{ screen, path, result, problems, reason }] and the paths of the pack.
export function recordText(screens, files) {
  const listed = [...screens]
    .sort((a, b) => byText(a.path, b.path))
    .map(({ screen, path: screenPath, result, problems = [], reason }) => ({
      screen,
      path: screenPath,
      result,
      ...(result === 'incomplete' ? { problems: problems.map(scrub).sort(byText) } : {}),
      ...(result === 'not checked' && reason ? { reason: scrub(reason) } : {}),
    }));
  return `${JSON.stringify({ screens: listed, files: [...files].sort(byText) }, null, 2)}\n`;
}

// The files the record in `folder` lists: { files: [path] }, an empty list when there is no record, or { error } when it cannot be read.
export function recordedFiles(folder) {
  const file = path.join(folder, RECORD_NAME);
  if (!fs.existsSync(file)) return { files: [] };
  try {
    const { files } = JSON.parse(fs.readFileSync(file, 'utf8'));
    // A path that leaves the folder is never removed, whoever wrote it into the record.
    if (Array.isArray(files)) return { files: files.filter((name) => typeof name === 'string' && isSafePath(name)) };
  } catch {
    // Reported below.
  }
  return { error: `${file} is not a record this script wrote; fix or delete it, so that the older files of the pack are known` };
}
