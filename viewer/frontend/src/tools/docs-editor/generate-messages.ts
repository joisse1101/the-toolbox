// The words of the page about making a Word or PDF file. Pure. No value is written into any of them.

import { FileApiError, messageOf } from '#frontend/src/shared/api/files.ts';
import type { GenerateFailure, GenerateFormat, ProgramStatus } from '#shared/types.ts';
import { WordFileError } from './fill-word.ts';
import type { PlaceholderField } from './placeholder-fields.ts';

export const PROGRAMS = { docx: 'Pandoc', pdf: 'LibreOffice' } as const;

export const runningText = (name: string, format: GenerateFormat): string =>
  format === 'docx'
    ? `${PROGRAMS.docx} is building ${name}. Your values are added by the browser as it downloads.`
    : `${PROGRAMS.pdf} is building ${name}. The PDF keeps its placeholders, so no values are added. This can take 30 seconds.`;

export const PDF_DONE = 'The PDF keeps its placeholders. No values were added.';

export interface Failure {
  title: string;
  detail: string;
  /** What the program wrote; '' when there is nothing to show. */
  messages: string;
  program: string | null;
}

const failure = (title: string, detail = '', messages = '', program: string | null = null): Failure => ({ title, detail, messages, program });
const NOTHING = 'Nothing was downloaded.';

/** What to say about a run that ended with `error`. */
export function failureOf(error: unknown): Failure {
  if (error instanceof WordFileError) return failure(`The file that came back is damaged. ${NOTHING}`);
  const code = error instanceof FileApiError ? error.code : undefined;
  if (error instanceof FileApiError && code === 'failed') {
    const { program, exitCode, messages } = error.body as unknown as GenerateFailure;
    const detail = typeof exitCode === 'number' ? `It ended with exit code ${exitCode}.` : error.message;
    return failure(`${program} failed, so nothing was downloaded.`, detail, messages, program);
  }
  if (code === 'busy') return failure(`Another file is being made. ${NOTHING}`, 'Try again in a moment.');
  if (code === 'timeout') return failure(`Making the file took too long, so it was stopped. ${NOTHING}`, 'The limit is 2 minutes.');
  if (code === 'network') return failure(`The connection to the viewer was lost. ${NOTHING}`, 'Check that the viewer is still running, then try again.');
  return failure(NOTHING, messageOf(error));
}

/** The missing program's card and menu note: what to do, or that the path in the config names no program. */
export function missingText(program: 'Pandoc' | 'LibreOffice', { key }: ProgramStatus): string {
  if (key) return `The config key ${key} in viewer.config.yaml names no program. Correct the path or delete the key, then check again.`;
  const setting = program === 'Pandoc' ? 'pandocPath' : 'libreOfficePath';
  return `Install ${program}, or set ${setting} in viewer.config.yaml, then check again.`;
}

/** The menu's note about the placeholders that stay in the Word file; null when all are filled or none is read. */
export function unfilledNote(fields: readonly PlaceholderField[] | null): string | null {
  const unfilled = fields?.filter((field) => field.typed === null) ?? [];
  if (!unfilled.length) return null;
  const isOne = unfilled.length === 1;
  const as = unfilled.every((field) => field.kind === 'tbc') ? 'as [TBC]' : 'as written';
  return `${unfilled.length} placeholder${isOne ? ' is' : 's are'} still unfilled. ${isOne ? 'It stays' : 'They stay'} ${as} in the file.`;
}
