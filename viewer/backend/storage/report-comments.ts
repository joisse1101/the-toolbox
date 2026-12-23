// The comment requests of the Document editor: each checks its body, then reads or changes the comments file of the linked
// folder. Before a write it makes sure git ignores the file, so this is where the viewer may change the folder's .gitignore.
// The rules of what may happen to a comment are in shared/docs/comments.ts.

import { randomUUID } from 'node:crypto';
import path from 'node:path';

import { HttpError } from '#shared/storage/file-name.ts';
import {
  COMMENTS_FILE, addComment, addReply, deleteComment, deleteReply, editComment, editReply, resolveAddressed, setStatus,
} from '#shared/docs/comments.ts';
import type { ActionResult, Comment, Refusal } from '#shared/docs/comments.ts';
import { readComments, updateComments } from '#shared/skill-support/comments-file.ts';
import { checkIgnored, ensureIgnored } from '#shared/skill-support/git-ignore-guard.ts';
import type { IgnoreStatus } from '#shared/skill-support/git-ignore-guard.ts';
import { listReports } from './report-files.ts';
import { messageOf } from './errors.ts';
import type { CommentsReply } from '#shared/types.ts';

// The most report text kept on each side of a quote.
const CONTEXT_LENGTH = 40;

type Action = (comments: Comment[]) => ActionResult;
type Fields = Record<string, unknown>;

// ---------- the body ----------

const badBody = (message: string) => new HttpError(400, message, 'invalid-body');

function fieldsOf(body: unknown): Fields {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw badBody('The body must be a JSON object.');
  return body as Fields;
}

function stringField(fields: Fields, name: string): string {
  const value = fields[name];
  if (typeof value !== 'string') throw badBody(`${name} must be text.`);
  return value;
}

function filledField(fields: Fields, name: string): string {
  const value = stringField(fields, name);
  if (!value.trim()) throw badBody(`${name} must not be blank.`);
  return value;
}

// ---------- read and write ----------

function refused({ code, message }: Refusal): HttpError {
  return new HttpError(code === 'not-found' ? 404 : 409, message, code);
}

export function readFolderComments(folder: string): CommentsReply {
  const read = readComments(folder);
  if (!read.ok) return { status: 'unreadable', comments: [], message: read.refusal.message };
  return { status: 'ok', comments: read.comments };
}

function keepOutOfGit(file: string): IgnoreStatus {
  try {
    return ensureIgnored(file, { inFileFolder: true }).status;
  } catch (err) {
    const why = `git could not be told to ignore ${COMMENTS_FILE}: ${messageOf(err)}`;
    throw new HttpError(500, `The comment was not saved, because ${why}`, 'ignore-failed');
  }
}

// Applies `action` to the folder's comments. No await, so no other request comes between the read and the write. The action
// is tried first, because a request that is refused or changes nothing must leave the .gitignore alone.
function save(folder: string, action: Action): CommentsReply {
  const read = readComments(folder);
  if (!read.ok) throw refused(read.refusal);
  const tried = action(read.comments);
  if (!tried.ok) throw refused(tried.refusal);
  const file = path.join(folder, COMMENTS_FILE);
  const isChange = tried.comments !== read.comments;
  const ignoreStatus = isChange ? keepOutOfGit(file) : checkIgnored(file);
  const result = updateComments(folder, action);
  if (!result.ok) throw refused(result.refusal);
  return { status: 'ok', comments: result.comments, ...(ignoreStatus === 'tracked' ? { gitTracked: true } : {}) };
}

// ---------- the requests ----------

const now = () => new Date().toISOString();

export async function createComment(folder: string, body: unknown): Promise<CommentsReply> {
  const fields = fieldsOf(body);
  const added = {
    id: randomUUID(),
    report: stringField(fields, 'report'),
    quote: filledField(fields, 'quote'),
    heading: stringField(fields, 'heading'),
    before: stringField(fields, 'before').slice(-CONTEXT_LENGTH),
    after: stringField(fields, 'after').slice(0, CONTEXT_LENGTH),
    text: filledField(fields, 'text'),
  };
  const isListed = (await listReports(folder))?.some((report) => report.name === added.report);
  if (!isListed) throw new HttpError(404, `${added.report} is not in the folder`, 'not-found');
  const at = now();
  return save(folder, (comments) => addComment(comments, added, at));
}

/** Changes the comment's text or its status, whichever the body holds. */
export function changeComment(folder: string, id: string, body: unknown): CommentsReply {
  const fields = fieldsOf(body);
  if ((fields.text === undefined) === (fields.status === undefined)) throw badBody('Give either text or status.');
  const at = now();
  if (fields.status === undefined) {
    const text = filledField(fields, 'text');
    return save(folder, (comments) => editComment(comments, id, text, at));
  }
  const { status } = fields;
  if (status !== 'open' && status !== 'resolved') throw badBody('status must be open or resolved.');
  return save(folder, (comments) => setStatus(comments, id, status, at));
}

export function removeComment(folder: string, id: string): CommentsReply {
  return save(folder, (comments) => deleteComment(comments, id));
}

export function createReply(folder: string, id: string, body: unknown): CommentsReply {
  const reply = { id: randomUUID(), text: filledField(fieldsOf(body), 'text') };
  const at = now();
  return save(folder, (comments) => addReply(comments, id, reply, at));
}

export function changeReply(folder: string, id: string, replyId: string, body: unknown): CommentsReply {
  const text = filledField(fieldsOf(body), 'text');
  const at = now();
  return save(folder, (comments) => editReply(comments, id, replyId, text, at));
}

export function removeReply(folder: string, id: string, replyId: string): CommentsReply {
  const at = now();
  return save(folder, (comments) => deleteReply(comments, id, replyId, at));
}

export function resolveReportComments(folder: string, body: unknown): CommentsReply {
  const report = filledField(fieldsOf(body), 'report');
  const at = now();
  return save(folder, (comments) => resolveAddressed(comments, report, at));
}
