import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LexiconSuggestionsFile, ReviewStatus } from '#shared/types.ts';
import { lexiconSuggestionsStore as store, messageOf } from '#frontend/src/shared/api/files.ts';
import { composeSuggestions, emptySuggestions, parseSuggestions } from '#shared/lexicon/lexicon-suggestions.ts';

const SAVE_DEBOUNCE_MS = 400;
const RETRY_START_MS = 2000;
const RETRY_MAX_MS = 30000;

// The suggested term renames, deletes and edits of the data folder (lexicon-suggestions.csv), written by the jois-story-propose
// skill. Loaded when the page opens and on Reload. Apply/Dismiss change a row's Status; the file is rewritten shortly after and
// retried while it is locked (open in Excel), like the review suggestions. A switch of data folder reloads the page.
export function useLexiconSuggestions() {
  const [file, setFile] = useState(emptySuggestions);
  const [message, setMessage] = useState<string | null>(null);
  const m = useRef<{
    file: LexiconSuggestionsFile; dirty: boolean; inFlight: Promise<void> | null;
    timer: ReturnType<typeof setTimeout> | undefined; retry: ReturnType<typeof setTimeout> | undefined; delay: number;
  }>({ file: emptySuggestions(), dirty: false, inFlight: null, timer: undefined, retry: undefined, delay: RETRY_START_MS }).current;

  const setAll = useCallback((next: LexiconSuggestionsFile) => {
    m.file = next;
    setFile(next);
  }, [m]);

  const flush = useCallback(async (): Promise<void> => {
    clearTimeout(m.timer);
    clearTimeout(m.retry);
    if (m.inFlight) return m.inFlight;
    if (!m.dirty) return undefined;
    const text = composeSuggestions(m.file);
    m.dirty = false;
    m.inFlight = (async () => {
      try {
        await store.write(text);
        m.delay = RETRY_START_MS;
        setMessage(null);
      } catch (err) {
        m.dirty = true;
        setMessage(`${messageOf(err)} The status of lexicon suggestions is not saved yet; retrying.`);
        m.retry = setTimeout(flush, m.delay);
        m.delay = Math.min(m.delay * 2, RETRY_MAX_MS);
      } finally {
        m.inFlight = null;
      }
    })();
    return m.inFlight;
  }, [m]);

  // Waits until the decisions made so far are on disk. Resolves false if the file could not be written.
  const settle = useCallback(async () => {
    await flush();
    await flush(); // a decision made while the first write was running
    return !m.dirty && !m.inFlight;
  }, [m, flush]);

  // A missing file reads as an empty text, which is no suggestions.
  const load = useCallback(async () => {
    if (m.dirty || m.inFlight) return;
    try {
      const text = await store.read();
      if (m.dirty || m.inFlight) return;
      const parsed = text ? parseSuggestions(text) : emptySuggestions();
      setAll(parsed);
      setMessage(parsed.skipped ? `${parsed.skipped} row${parsed.skipped > 1 ? 's' : ''} of the lexicon suggestions file could not be read and ${parsed.skipped > 1 ? 'were' : 'was'} ignored.` : null);
    } catch (err) {
      setAll(emptySuggestions());
      setMessage(`Could not read the lexicon suggestions: ${messageOf(err)}`);
    }
  }, [m, setAll]);

  useEffect(() => {
    load();
  }, [load]);

  // Mark the row at `index` applied or dismissed and save the file.
  const decide = useCallback((index: number, status: ReviewStatus) => {
    setAll({ ...m.file, rows: m.file.rows.map((r, i) => (i === index ? { ...r, status } : r)) });
    m.dirty = true;
    clearTimeout(m.timer);
    clearTimeout(m.retry);
    m.timer = setTimeout(flush, SAVE_DEBOUNCE_MS);
  }, [m, setAll, flush]);

  useEffect(() => () => {
    clearTimeout(m.timer);
    clearTimeout(m.retry);
  }, [m]);

  return useMemo(() => ({ file, message, decide, settle, reload: load }), [file, message, decide, settle, load]);
}
