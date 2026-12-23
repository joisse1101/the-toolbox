// Prints the open comments of one report of the current folder as JSON. Usage: node <skill folder>/read-comments.mjs <report name>
// The name is one argument, with or without `.md`. The script writes nothing.
// Exit codes: 0 printed (the list may be empty); 1 the name is refused, the report or the comments file is missing, or the
// comments file cannot be read; 2 wrong command line.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { COMMENTS_FILE, commentedText } from './lib/docs/comments.mjs';
import { readComments } from './lib/skill-support/comments-file.mjs';

const REPORT_EXTENSION = /\.md$/i;
// With the name `..` these are the only names that could reach outside the folder.
const PATH_SEPARATOR = /[\\/]/;

// Whether the folder entry `name` is a file inside the folder; a link that is broken or leads outside is not one.
function isFileInside(folder, name) {
  try {
    const real = fs.realpathSync.native(path.join(folder, name));
    const rel = path.relative(fs.realpathSync.native(folder), real);
    const isOutside = rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
    return !isOutside && fs.statSync(real).isFile();
  } catch {
    return false;
  }
}

// -> { report: <the file's name in the folder> } or { errors: [...] } saying what is missing.
export function findReport(folder, name) {
  if (name === '..' || PATH_SEPARATOR.test(name)) return { errors: [`"${name}" is refused: a report name cannot hold a path.`] };
  const stem = name.replace(REPORT_EXTENSION, '');
  const reports = fs.readdirSync(folder).filter((file) => REPORT_EXTENSION.test(file) && isFileInside(folder, file));
  const report = reports.find((file) => file === name) ?? reports.find((file) => file.replace(REPORT_EXTENSION, '') === stem);
  const errors = [];
  if (report === undefined) errors.push(`There is no report ${stem}.md in ${folder}.`);
  if (!fs.lstatSync(path.join(folder, COMMENTS_FILE), { throwIfNoEntry: false })) errors.push(`There is no comments file ${COMMENTS_FILE} in ${folder}.`);
  return errors.length ? { errors } : { report };
}

// Whether Claude's own question is the last entry, so that the comment waits for the user.
function waitsForUser(comment) {
  const last = comment.replies.at(-1);
  return last?.author === 'claude' && last.question === true;
}

// -> { ok: true, report, comments } or { ok: false, errors }.
export function readOpenComments(folder, name) {
  const found = findReport(folder, name);
  if (found.errors) return { ok: false, errors: found.errors };
  const read = readComments(folder);
  if (!read.ok) return { ok: false, errors: [read.refusal.message] };
  const comments = read.comments
    .filter((comment) => comment.report === found.report && comment.status === 'open')
    .sort((a, b) => a.number - b.number)
    .map((comment) => ({
      number: comment.number,
      id: comment.id,
      revision: comment.revision,
      waits: waitsForUser(comment),
      heading: comment.heading,
      before: comment.before,
      quote: comment.quote,
      after: comment.after,
      current: commentedText(comment),
      text: comment.text,
      replies: comment.replies,
    }));
  return { ok: true, report: found.report, comments };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !args[0].trim()) {
    console.error('Usage: node read-comments.mjs <report name>  (one quoted argument)');
    process.exit(2);
  }
  let result;
  try {
    result = readOpenComments(process.cwd(), args[0].trim());
  } catch (err) {
    result = { ok: false, errors: [err.message] };
  }
  if (!result.ok) {
    for (const error of result.errors) console.error(error);
    process.exit(1);
  }
  console.log(JSON.stringify({ report: result.report, comments: result.comments }, null, 2));
}
