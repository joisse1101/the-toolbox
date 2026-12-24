// The browser's parts of making a file: its XML reader and writer, and the download.

import type { MadeFile } from './make-file.ts';

export const browserXml = {
  parse: (text: string): Document => new DOMParser().parseFromString(text, 'application/xml'),
  serialize: (document: Document): string => new XMLSerializer().serializeToString(document),
};

// How long the address of a downloaded file stays usable. Revoked at once, a browser may not have read it yet.
const REVOKE_AFTER_MS = 60_000;

export function download({ name, type, bytes }: MadeFile): void {
  const url = URL.createObjectURL(new Blob([bytes.slice()], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}
