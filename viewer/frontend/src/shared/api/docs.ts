// The Document editor's calls: /api/docs. A failed call throws the FileApiError of files.ts.

import { call } from './files.ts';
import type {
  CommentChange, CommentsReply, DocsReply, GenerateReply, GenerateRequest, NewCommentRequest, ProgramsReply, ReplyRequest, ReportReply,
  ResolveAddressedRequest,
} from '#shared/types.ts';

export function getDocs() {
  return call<DocsReply>('GET', '/api/docs');
}

// A refused folder throws with the reason, and the earlier link stays.
export function linkDocsFolder(dir: string) {
  return call<DocsReply>('PUT', '/api/docs/folder', { json: { dir } });
}

export function readReport(name: string) {
  return call<ReportReply>('GET', `/api/docs/reports/${encodeURIComponent(name)}`);
}

// ---- Comments on reports. Each write answers with the comments of all reports, read again from the file. ----

const commentUrl = (id: string) => `/api/docs/comments/${encodeURIComponent(id)}`;
const replyUrl = (id: string, replyId: string) => `${commentUrl(id)}/replies/${encodeURIComponent(replyId)}`;

export function getComments() {
  return call<CommentsReply>('GET', '/api/docs/comments');
}

export function addComment(comment: NewCommentRequest) {
  return call<CommentsReply>('POST', '/api/docs/comments', { json: comment });
}

export function changeCommentText(id: string, text: string) {
  return call<CommentsReply>('PATCH', commentUrl(id), { json: { text } satisfies CommentChange });
}

export function changeCommentStatus(id: string, status: 'open' | 'resolved') {
  return call<CommentsReply>('PATCH', commentUrl(id), { json: { status } satisfies CommentChange });
}

export function deleteComment(id: string) {
  return call<CommentsReply>('DELETE', commentUrl(id));
}

export function addReply(id: string, text: string) {
  return call<CommentsReply>('POST', `${commentUrl(id)}/replies`, { json: { text } satisfies ReplyRequest });
}

export function changeReply(id: string, replyId: string, text: string) {
  return call<CommentsReply>('PATCH', replyUrl(id, replyId), { json: { text } satisfies ReplyRequest });
}

export function deleteReply(id: string, replyId: string) {
  return call<CommentsReply>('DELETE', replyUrl(id, replyId));
}

export function resolveAddressedComments(report: string) {
  return call<CommentsReply>('POST', '/api/docs/comments/resolve-addressed', { json: { report } satisfies ResolveAddressedRequest });
}

// ---- A Word or PDF file of a report. The request names the report and the format, and never holds a value. ----

export function getPrograms() {
  return call<ProgramsReply>('GET', '/api/docs/programs');
}

export function generateFile({ report, format }: GenerateRequest, signal?: AbortSignal) {
  return call<GenerateReply>('POST', '/api/docs/generate', { json: { report, format } satisfies GenerateRequest, signal });
}

// Opens the linked folder in the file explorer.
export function openDocsFolder() {
  return call('POST', '/api/docs/open');
}
