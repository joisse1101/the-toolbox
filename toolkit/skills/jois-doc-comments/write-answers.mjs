// Stores Claude's answers to the comments of one report of the current folder. Usage:
//   node <skill folder>/write-answers.mjs <report name>      (a JSON array of answers on standard input)
// An answer is { id, revision, reply, question?: true, after?: string }. `after` is the new commented text, as a reader
// sees it, and '' when it was removed. Every answer is checked first, and one wrong answer means none is written.
// Exit codes: 0 done (an answer to a deleted comment is dropped, which is not an error); 1 nothing was written: the name
// is refused, the report or the comments file is missing or unreadable, an answer is wrong, or the write failed;
// 2 wrong command line.

import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { recordAnswer, refuse } from './lib/docs/comments.mjs';
import { updateComments } from './lib/skill-support/comments-file.mjs';
import { describeParseError } from './lib/skill-support/write-atomic.mjs';
import { findReport } from './read-comments.mjs';

const KEYS = ['id', 'revision', 'reply', 'question', 'after'];

// What is wrong with one answer on its own, as a list of messages.
function shapeProblems(answer) {
  if (typeof answer !== 'object' || answer === null || Array.isArray(answer)) return ['is not an object'];
  const problems = Object.keys(answer).filter((key) => !KEYS.includes(key)).map((key) => `has the unknown field "${key}"`);
  if (typeof answer.id !== 'string' || !answer.id) problems.push('needs an "id"');
  if (!Number.isInteger(answer.revision) || answer.revision < 1) problems.push('needs a "revision", a whole number from 1');
  if (typeof answer.reply !== 'string' || !answer.reply.trim()) problems.push('needs a "reply" that is not blank');
  if (answer.question !== undefined && answer.question !== true) problems.push('has a "question" that is not true');
  if (answer.after !== undefined && typeof answer.after !== 'string') problems.push('has an "after" that is not text');
  if (answer.question !== undefined && answer.after !== undefined) problems.push('has both "question" and "after": a question changes no text');
  return problems;
}

// -> { ok: true, answers } or { ok: false, errors }.
function parseAnswers(input) {
  let answers;
  try {
    answers = JSON.parse(input);
  } catch (err) {
    return { ok: false, errors: [describeParseError(err, input, 'answers')] };
  }
  if (!Array.isArray(answers)) return { ok: false, errors: ['The answers on stdin are not a list.'] };
  const errors = [];
  const seen = new Set();
  answers.forEach((answer, i) => {
    for (const problem of shapeProblems(answer)) errors.push(`Answer ${i + 1} ${problem}.`);
    if (typeof answer?.id !== 'string') return;
    if (seen.has(answer.id)) errors.push(`Answer ${i + 1} repeats the id ${answer.id}.`);
    seen.add(answer.id);
  });
  return errors.length ? { ok: false, errors } : { ok: true, answers };
}

// What happened to one answer, given the comment as it was before the write.
function outcome(comment, answer) {
  const isChanged = comment.revision !== answer.revision;
  if (answer.question) {
    const note = isChanged ? ' The user changed the comment during the run.' : '';
    return `question stored, status stays ${comment.status}.${note}`;
  }
  if (isChanged && comment.status === 'open') return 'answer stored, kept open because the user changed it.';
  if (comment.status !== 'open') return `answer stored, status stays ${comment.status}.`;
  return 'addressed.';
}

// Applies every answer in one read-and-write step. -> { ok: true, lines } or { ok: false, errors }.
export function writeAnswers(folder, name, input) {
  const found = findReport(folder, name);
  if (found.errors) return { ok: false, errors: found.errors };
  const parsed = parseAnswers(input);
  if (!parsed.ok) return parsed;

  const lines = [];
  const at = new Date().toISOString();
  const result = updateComments(folder, (comments) => {
    const byId = new Map(comments.map((comment) => [comment.id, comment]));
    const foreign = parsed.answers.filter((answer) => byId.has(answer.id) && byId.get(answer.id).report !== found.report);
    if (foreign.length) return refuse('not-found', foreign.map((answer) => `The comment ${answer.id} belongs to another report.`).join(' '));

    let next = comments;
    for (const { id, revision, reply, question, after } of parsed.answers) {
      const comment = byId.get(id);
      if (!comment) {
        lines.push(`Comment id ${id}: dropped, it was deleted.`);
        continue;
      }
      const answer = { replyId: randomUUID(), revision, text: reply, question, after };
      next = recordAnswer(next, id, answer, at).comments;
      lines.push(`Comment ${comment.number}: ${outcome(comment, { revision, question })}`);
    }
    return { ok: true, comments: next };
  });
  if (!result.ok) return { ok: false, errors: [result.refusal.message] };
  return { ok: true, lines };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !args[0].trim()) {
    console.error('Usage: node write-answers.mjs <report name>  (one quoted argument; answers as a JSON list on stdin)');
    process.exit(2);
  }
  let result;
  try {
    result = writeAnswers(process.cwd(), args[0].trim(), fs.readFileSync(0, 'utf8'));
  } catch (err) {
    result = { ok: false, errors: [err.message] };
  }
  if (!result.ok) {
    console.error('Nothing was written.');
    for (const error of result.errors) console.error(`- ${error}`);
    process.exit(1);
  }
  for (const line of result.lines) console.log(line);
  if (!result.lines.length) console.log('No answers to store.');
}
