// The Document editor's calls: /api/docs. A failed call throws the FileApiError of files.ts.

import { call } from './files.ts';
import type { DocsReply, ReportReply } from '#shared/types.ts';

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
