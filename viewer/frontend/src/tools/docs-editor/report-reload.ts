// What the page shows after a read of the open report.

export interface ShownReport {
  name: string;
  /** null until a read of this report has succeeded. */
  content: string | null;
  /** Why the last read failed; null after a successful one. */
  error: string | null;
}

export type ReadResult = { ok: true; content: string } | { ok: false; message: string };

/**
 * A failed read keeps the text last read from the same report. When nothing changes, `shown` itself is returned, so the
 * page is not rendered again and the scroll position stays.
 */
export function afterRead(shown: ShownReport | null, name: string, result: ReadResult): ShownReport {
  const before = shown?.name === name ? shown : null;
  const content = result.ok ? result.content : (before?.content ?? null);
  const error = result.ok ? null : result.message;
  if (before && before.content === content && before.error === error) return before;
  return { name, content, error };
}
