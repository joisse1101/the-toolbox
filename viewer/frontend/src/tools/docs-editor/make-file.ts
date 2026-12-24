// One run that makes a Word or PDF file of a report. The server gets the report's name and the format only; the values are
// put into the Word file here, after it has arrived. No DOM of its own: the caller passes the functions that read and write XML.

import { generateFile } from '#frontend/src/shared/api/docs.ts';
import { resolveValues } from '#shared/docs/placeholder-values.ts';
import type { StoredEntry } from '#shared/docs/placeholder-values.ts';
import type { GenerateFormat } from '#shared/types.ts';
import { WordFileError, fillWord } from './fill-word.ts';
import type { XmlDocument, XmlTools } from './fill-word.ts';
import { generateResultOf } from './generate-result.ts';
import type { GenerateResult } from './generate-result.ts';
import { placesOf } from './report-places.ts';
import { wordPlacesOf } from './report-words.ts';

const TYPES: Record<GenerateFormat, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};

export interface MadeFile {
  name: string;
  type: string;
  /** When `result.notPlaced` is set, the file without those values: it is downloaded only when the user asks. */
  bytes: Uint8Array;
  /** null for a PDF, which gets no values. */
  result: GenerateResult | null;
}

export interface FileRun<D extends XmlDocument> {
  report: string;
  format: GenerateFormat;
  signal?: AbortSignal;
  /** Called once the file has arrived, so that the values are those of that moment. null when they cannot be read. */
  readValues: () => StoredEntry | null;
  xml: XmlTools<D>;
}

export const fileName = (report: string, format: GenerateFormat): string => `${report.replace(/\.md$/i, '')}.${format}`;

// The reply's file is base64. A reply that was cut off has no file.
function decode(file: unknown): Uint8Array {
  if (typeof file !== 'string' || file === '') throw new WordFileError('the reply holds no file');
  try {
    return Uint8Array.from(atob(file), (character) => character.charCodeAt(0));
  } catch (error) {
    throw new WordFileError('it is damaged', { cause: error });
  }
}

export async function makeFile<D extends XmlDocument>({ report, format, signal, readValues, xml }: FileRun<D>): Promise<MadeFile> {
  const reply = await generateFile({ report, format }, signal);
  const made = { name: fileName(report, format), type: TYPES[format] };
  const bytes = decode(reply.file);
  if (format === 'pdf') return { ...made, bytes, result: null };
  if (typeof reply.content !== 'string') throw new WordFileError('the reply holds no report');

  // The text that the file was made from, which may be newer than the one on screen.
  const places = placesOf(reply.content);
  const entry = readValues();
  const values = entry ? resolveValues(places, entry).values.map((value) => value?.value ?? null) : [];
  const filled = fillWord(bytes, xml, wordPlacesOf(reply.content), values);
  const result = generateResultOf(places, values, filled.ok ? [] : filled.unplaced, filled.filledPlaces);
  return { ...made, bytes: filled.ok ? filled.bytes : filled.withoutThem, result };
}
