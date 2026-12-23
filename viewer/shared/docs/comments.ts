// The comments on the reports of the Document editor: the format of the comments file and one function per action. Pure:
// no file, no clock and no random, so the caller passes every id and time. The server and the doc comments skill use it.

export const COMMENTS_FILE = '.doc-comments.json';

const VERSION = 1;

export type CommentStatus = 'open' | 'addressed' | 'resolved';
export type ReplyAuthor = 'user' | 'claude';

export interface Reply {
  id: string;
  author: ReplyAuthor;
  text: string;
  /** UTC time. */
  at: string;
  /** Claude could not handle the comment and asks. */
  question?: true;
  /** Claude's edit of the report. `after` is empty when it removed the text. */
  change?: { before: string; after: string };
}

export interface Comment {
  id: string;
  /** File name of the report. */
  report: string;
  /** The highest number in the report plus one when the comment was added. Never changes. */
  number: number;
  /** The selected text as rendered. */
  quote: string;
  /** The heading above the selected text, or '' when there is none. */
  heading: string;
  /** Up to 40 characters of report text before the quote, and after it. */
  before: string;
  after: string;
  text: string;
  status: CommentStatus;
  /** Goes up by one with every change by the user, so a writer can tell that there is something it has not read. */
  revision: number;
  createdAt: string;
  updatedAt: string;
  replies: Reply[];
}

export type RefusalCode = 'comments-unreadable' | 'not-open' | 'not-yours' | 'not-found';

export interface Refusal {
  code: RefusalCode;
  message: string;
}

/** An action that changes nothing returns the very array it was given. */
export type ActionResult = { ok: true; comments: Comment[] } | { ok: false; refusal: Refusal };

export function refuse(code: RefusalCode, message: string): { ok: false; refusal: Refusal } {
  return { ok: false, refusal: { code, message } };
}

// ---- The file ----

type Fields = Record<string, unknown>;

const STATUSES: readonly unknown[] = ['open', 'addressed', 'resolved'];
const AUTHORS: readonly unknown[] = ['user', 'claude'];

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const hasStrings = (value: Fields, names: string[]): boolean => names.every((name) => typeof value[name] === 'string');
const isCount = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 1;

function isChange(value: unknown): boolean {
  return isFields(value) && hasStrings(value, ['before', 'after']);
}

function isReply(value: unknown): boolean {
  if (!isFields(value) || !hasStrings(value, ['id', 'text', 'at']) || !AUTHORS.includes(value.author)) return false;
  if (value.question !== undefined && value.question !== true) return false;
  return value.change === undefined || isChange(value.change);
}

function isComment(value: unknown): value is Comment {
  if (!isFields(value)) return false;
  if (!hasStrings(value, ['id', 'report', 'quote', 'heading', 'before', 'after', 'text', 'createdAt', 'updatedAt'])) return false;
  if (!isCount(value.number) || !isCount(value.revision) || !STATUSES.includes(value.status)) return false;
  return Array.isArray(value.replies) && value.replies.every(isReply);
}

/** The comments in the file's text. A file with one wrong part is refused as a whole, so a later write drops nothing. */
export function parseComments(text: string): ActionResult {
  const unreadable = (why: string) => refuse('comments-unreadable', `${COMMENTS_FILE} ${why}`);
  let data: unknown;
  try {
    // An editor that a person repairs the file with may put a byte order mark first.
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (err) {
    return unreadable(`is not valid JSON: ${(err as Error).message}`);
  }
  if (!isFields(data) || data.version !== VERSION) return unreadable(`is not a version ${VERSION} comments file`);
  const { comments } = data;
  if (!Array.isArray(comments)) return unreadable('holds no list of comments');
  if (!comments.every(isComment)) return unreadable('holds a comment with a missing or wrong field');
  return { ok: true, comments };
}

/** The text of the file, indented so that a person can repair it. */
export function formatComments(comments: Comment[]): string {
  return `${JSON.stringify({ version: VERSION, comments }, null, 2)}\n`;
}

/** The text a comment is about now: what Claude last wrote there, else the quote. */
export function commentedText(comment: Pick<Comment, 'quote' | 'replies'>): string {
  const changed = comment.replies.findLast((reply) => reply.change !== undefined);
  return changed?.change ? changed.change.after : comment.quote;
}

// ---- The actions ----

// Replaces the comment `id` with what `change` makes of it. `change` returns a refusal, or the same comment for no change.
function changeComment(comments: Comment[], id: string, change: (comment: Comment) => Comment | Refusal): ActionResult {
  const found = comments.find((comment) => comment.id === id);
  if (!found) return refuse('not-found', 'The comment is gone');
  const next = change(found);
  if ('code' in next) return { ok: false, refusal: next };
  if (next === found) return { ok: true, comments };
  return { ok: true, comments: comments.map((comment) => (comment === found ? next : comment)) };
}

// A change by the user.
function byUser(comment: Comment, at: string, fields: Partial<Comment>): Comment {
  return { ...comment, ...fields, revision: comment.revision + 1, updatedAt: at };
}

const NOT_OPEN: Refusal = { code: 'not-open', message: 'Only an open comment can be changed or deleted' };

export type NewComment = Pick<Comment, 'id' | 'report' | 'quote' | 'heading' | 'before' | 'after' | 'text'>;

export function addComment(comments: Comment[], added: NewComment, at: string): ActionResult {
  const numbers = comments.filter((comment) => comment.report === added.report).map((comment) => comment.number);
  const comment: Comment = {
    id: added.id,
    report: added.report,
    number: Math.max(0, ...numbers) + 1,
    quote: added.quote,
    heading: added.heading,
    before: added.before,
    after: added.after,
    text: added.text,
    status: 'open',
    revision: 1,
    createdAt: at,
    updatedAt: at,
    replies: [],
  };
  return { ok: true, comments: [...comments, comment] };
}

export function editComment(comments: Comment[], id: string, text: string, at: string): ActionResult {
  return changeComment(comments, id, (comment) => (comment.status === 'open' ? byUser(comment, at, { text }) : NOT_OPEN));
}

export function deleteComment(comments: Comment[], id: string): ActionResult {
  const found = comments.find((comment) => comment.id === id);
  if (!found) return refuse('not-found', 'The comment is gone');
  if (found.status !== 'open') return { ok: false, refusal: NOT_OPEN };
  return { ok: true, comments: comments.filter((comment) => comment !== found) };
}

/** A reply by the user. It opens an addressed or resolved comment again. */
export function addReply(comments: Comment[], id: string, reply: Pick<Reply, 'id' | 'text'>, at: string): ActionResult {
  return changeComment(comments, id, (comment) =>
    byUser(comment, at, { status: 'open', replies: [...comment.replies, { id: reply.id, author: 'user', text: reply.text, at }] }),
  );
}

// Applies `change` to the user's own reply `replyId`; null removes it.
function changeOwnReply(comments: Comment[], id: string, replyId: string, at: string, change: (reply: Reply) => Reply | null): ActionResult {
  return changeComment(comments, id, (comment) => {
    const found = comment.replies.find((reply) => reply.id === replyId);
    if (!found) return { code: 'not-found', message: 'The reply is gone' };
    if (found.author !== 'user') return { code: 'not-yours', message: "Claude's replies cannot be changed or deleted" };
    const next = change(found);
    const replies = comment.replies.flatMap((reply) => {
      if (reply !== found) return [reply];
      return next ? [next] : [];
    });
    return byUser(comment, at, { replies });
  });
}

export function editReply(comments: Comment[], id: string, replyId: string, text: string, at: string): ActionResult {
  return changeOwnReply(comments, id, replyId, at, (reply) => ({ ...reply, text }));
}

export function deleteReply(comments: Comment[], id: string, replyId: string, at: string): ActionResult {
  return changeOwnReply(comments, id, replyId, at, () => null);
}

/** `resolved` resolves the comment and `open` reopens it. A comment that already has the status stays as it is. */
export function setStatus(comments: Comment[], id: string, status: 'open' | 'resolved', at: string): ActionResult {
  return changeComment(comments, id, (comment) => (comment.status === status ? comment : byUser(comment, at, { status })));
}

export function resolveAddressed(comments: Comment[], report: string, at: string): ActionResult {
  const isDue = (comment: Comment) => comment.report === report && comment.status === 'addressed';
  if (!comments.some(isDue)) return { ok: true, comments };
  return { ok: true, comments: comments.map((comment) => (isDue(comment) ? byUser(comment, at, { status: 'resolved' }) : comment)) };
}

/** Claude's answer to one comment: a reply, with the new text when it edited the report, or a question. */
export type Answer = {
  replyId: string;
  /** The comment's revision as Claude read it. */
  revision: number;
  text: string;
} & ({ question: true; after?: never } | { question?: false; after?: string });

/**
 * Stores Claude's answer. It does not raise the revision. The comment becomes addressed only when it is open, the answer
 * is not a question and the user has changed nothing since Claude read it.
 */
export function recordAnswer(comments: Comment[], id: string, answer: Answer, at: string): ActionResult {
  return changeComment(comments, id, (comment) => {
    const reply: Reply = { id: answer.replyId, author: 'claude', text: answer.text, at };
    if (answer.question) reply.question = true;
    else if (answer.after !== undefined) reply.change = { before: commentedText(comment), after: answer.after };
    const isAddressed = !answer.question && comment.status === 'open' && comment.revision === answer.revision;
    const status = isAddressed ? 'addressed' : comment.status;
    return { ...comment, status, updatedAt: at, replies: [...comment.replies, reply] };
  });
}
