// The files of the one-off lexicon merge: reads the sources the pure merge (shared/lexicon/lexicon-merge.ts) works on, writes its
// two result files and renames each merged source. Paths come from shared/storage/backlog-paths.ts. No HTTP here.

import fs from 'node:fs';
import path from 'node:path';
import type { MergeInput } from '#shared/lexicon/lexicon-merge.ts';
import { writeAtomic } from '#shared/skill-support/write-atomic.ts';
import { LEXICON_FILE, LEXICON_SUGGESTIONS_FILE, lexiconFile, lexiconSuggestionsFile, legacyLexiconFiles } from '#shared/storage/backlog-paths.ts';
import type { LegacyLexiconFile } from '#shared/storage/backlog-paths.ts';
import type { LexiconMergeReply } from '#shared/types.ts';
import { codeOf, messageOf } from './errors.ts';

export interface MergeSources {
  input: MergeInput;
  files: LegacyLexiconFile[]; // the per-backlog files `input` was read from: the ones to rename after a merge
}

// The text of a file, or null when it is not there.
function readOrNull(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (codeOf(err) === 'ENOENT') return null;
    throw err;
  }
}

// What the merge works on: the data folder's two files (null when missing) and each backlog's two files, sorted by backlog name.
export function readMergeSources(dataDir: string): MergeSources {
  const files = legacyLexiconFiles(dataDir);
  const textsOf = (which: LegacyLexiconFile['which']) => files
    .filter((file) => file.which === which)
    .map((file) => ({ backlog: file.backlog, text: readOrNull(file.path) }))
    .filter((source): source is { backlog: string; text: string } => source.text !== null);
  return {
    input: {
      shared: readOrNull(lexiconFile(dataDir)),
      backlogs: textsOf('lexicon'),
      suggestions: textsOf('suggestions'),
      sharedSuggestions: readOrNull(lexiconSuggestionsFile(dataDir)),
    },
    files,
  };
}

// `<name>.merged.csv`, or `<name>.merged-2.csv`, `-3`, ... for the first one that does not exist yet.
function mergedName(file: string): string {
  const base = file.replace(/\.csv$/i, '');
  for (let n = 1; ; n++) {
    const candidate = `${base}.merged${n === 1 ? '' : `-${n}`}.csv`;
    if (!fs.existsSync(candidate)) return candidate;
  }
}

const relative = (dataDir: string, file: string): string => path.relative(dataDir, file).split(path.sep).join('/');

// The per-backlog files that make the data folder wait, as paths relative to the data folder.
export function waitingFiles(dataDir: string, files: readonly LegacyLexiconFile[]): string[] {
  return files.map((file) => relative(dataDir, file.path));
}

// Writes the two merged files, each in one step. Only when both are written does it rename each source in `files` to its
// `.merged` name, so a failure leaves the sources in place and the merge can be run again. A file that cannot be written or
// renamed is listed in `failed` and the others go on (after a failed write, no source is renamed).
export function writeMerge(dataDir: string, files: readonly LegacyLexiconFile[], merged: { lexicon: string; suggestions: string }): LexiconMergeReply {
  const reply: LexiconMergeReply = { written: [], renamed: [], failed: [] };
  for (const [name, text] of [[LEXICON_FILE, merged.lexicon], [LEXICON_SUGGESTIONS_FILE, merged.suggestions]] as const) {
    const message = writeAtomic(dataDir, name, text);
    if (message === null) reply.written.push(name);
    else reply.failed.push({ file: name, message });
  }
  if (reply.failed.length) return reply;
  for (const file of files) {
    const to = mergedName(file.path);
    try {
      fs.renameSync(file.path, to);
      reply.renamed.push({ from: relative(dataDir, file.path), to: relative(dataDir, to) });
    } catch (err) {
      reply.failed.push({ file: relative(dataDir, file.path), message: messageOf(err) });
    }
  }
  return reply;
}
