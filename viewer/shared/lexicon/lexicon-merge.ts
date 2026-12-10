// The one-off merge of the per-backlog lexicons into the data folder's lexicon (and their suggestions into its suggestions
// file). Pure: it reads texts and returns texts; the backend reads and writes the files.
//
// Sources, in order: the data folder's lexicon when it exists, then each backlog's lexicon (the caller sorts the backlogs by
// name). Two terms are the same term when their names are equal ignoring case. Two versions of a term differ when, after
// trimming and collapsing white space, their Definition, Part of or Notes differ, or their Avoid lists differ as sets of
// words ignoring case and order. A difference only in the case of the name or in a column the lexicon does not know is no
// difference: the first source's version is kept. A term with two or more differing versions is a conflict; the user picks
// one whole version of it (a real row of a real source), and nothing is merged until every conflict has a valid pick.
//
//   planMerge(input)                          the conflicts, the counts, the rule warnings and a fingerprint of the input texts
//   applyMerge(input, { fingerprint, choices })  the two file texts, or the terms still unsettled (`changed` when the
//                                             input differs from the one the fingerprint was made for)
//
// The merged lexicon keeps every term once in the order it first appears, with the lexicon's columns followed by every
// unknown column of any source. The merged suggestions keep the rows already in the data folder's file and append each
// backlog's rows, skipping a row whose cells are all equal to a row already there.

import type { Lexicon, LexiconTerm } from '../types.ts';
import { toCsv } from '../backlog/csv.ts';
import { COLUMNS, composeLexicon, lexiconProblems, parseLexicon } from './lexicon.ts';
import { parseSuggestions } from './lexicon-suggestions.ts';

// What the plan calls the data folder's own lexicon in a version's `sources`.
export const DATA_FOLDER_SOURCE = '(data folder)';

const BOM = '﻿';

export interface TextSource {
  backlog: string;
  text: string;
}

export interface MergeInput {
  shared: string | null; // the data folder's lexicon, or null when it has none
  backlogs: readonly TextSource[]; // each backlog's lexicon, sorted by backlog name
  suggestions: readonly TextSource[]; // each backlog's suggestions file
  sharedSuggestions: string | null; // the data folder's suggestions file, or null when it has none
}

// The fields of one version of a term, as the row of its first source holds them.
export interface MergeVersionFields {
  name: string;
  partOf: string;
  definition: string;
  avoid: string[];
  notes: string;
}

export interface MergeVersion {
  index: number; // the position in the conflict's versions, in the order the versions first appear
  fields: MergeVersionFields;
  sources: string[]; // the backlogs (or DATA_FOLDER_SOURCE) that hold this version
}

export interface MergeConflict {
  key: string; // the term's name, trimmed and lower-cased: the key of `choices`
  name: string; // the name as the first source gives it
  versions: MergeVersion[];
}

// `warnings` are the rule problems of the lexicon the merge would write; while a conflict is open its first version stands in.
export interface MergePlan {
  conflicts: MergeConflict[];
  termCount: number;
  suggestionCount: number;
  warnings: string[];
  fingerprint: string;
}

export type MergeResult =
  | { ok: true; lexicon: string; suggestions: string }
  | { ok: false; unsettled: string[]; changed?: true };

interface Row {
  source: string;
  headers: string[];
  term: LexiconTerm;
}

interface Version {
  signature: string;
  row: Row; // the first row that holds this version
  sources: string[];
}

interface Group {
  key: string;
  name: string;
  versions: Version[];
}

interface Analysis {
  groups: Group[];
  unknown: { key: string; name: string }[]; // the columns no lexicon knows, in the order they first appear
  fingerprint: string;
}

const key = (s: unknown): string => String(s ?? '').trim().toLowerCase();
const squash = (s: string): string => s.trim().replace(/\s+/g, ' ');

// The 53-bit string hash cyrb53 (no Node-only API), run with two seeds for a 28-digit hex fingerprint.
function hash53(text: string, seed: number): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

function fingerprintOf(input: MergeInput): string {
  const text = JSON.stringify([
    input.shared,
    input.backlogs.map((b) => [b.backlog, b.text]),
    input.suggestions.map((b) => [b.backlog, b.text]),
    input.sharedSuggestions,
  ]);
  return [0, 1].map((seed) => hash53(text, seed).toString(16).padStart(14, '0')).join('');
}

// What decides whether two versions of a term are the same.
function signatureOf(term: LexiconTerm): string {
  const avoid = [...new Set(term.avoid.map(key))].sort();
  return JSON.stringify([squash(term.definition), squash(term.partOf), squash(term.notes), avoid]);
}

function analyse(input: MergeInput): Analysis {
  const sources = [
    ...(input.shared === null ? [] : [{ label: DATA_FOLDER_SOURCE, text: input.shared }]),
    ...input.backlogs.map((b) => ({ label: b.backlog, text: b.text })),
  ];
  const groups = new Map<string, Group>();
  const unknown: Analysis['unknown'] = [];
  const known = new Set(COLUMNS.map(key));
  let unnamed = 0;
  for (const source of sources) {
    const lexicon = parseLexicon(source.text);
    for (const header of lexicon.headers) {
      if (!known.has(key(header)) && !unknown.some((u) => u.key === key(header))) unknown.push({ key: key(header), name: header });
    }
    for (const term of lexicon.terms) {
      // A row without a name is never the same term as another: it is carried over as it is, and the term rules warn about it.
      const groupKey = key(term.name) || `\0${unnamed++}`;
      const row: Row = { source: source.label, headers: lexicon.headers, term };
      const group = groups.get(groupKey) ?? { key: groupKey, name: term.name, versions: [] };
      groups.set(groupKey, group);
      const signature = signatureOf(term);
      const version = group.versions.find((v) => v.signature === signature);
      if (!version) group.versions.push({ signature, row, sources: [source.label] });
      else if (!version.sources.includes(source.label)) version.sources.push(source.label);
    }
  }
  return { groups: [...groups.values()], unknown, fingerprint: fingerprintOf(input) };
}

// The term as a row of the merged lexicon: its unknown cells are looked up by column name in the source it came from.
function mergedTerm(row: Row, unknown: Analysis['unknown']): LexiconTerm {
  const cells = [
    ...COLUMNS.map(() => ''),
    ...unknown.map((column) => {
      const at = row.headers.findIndex((h) => key(h) === column.key);
      return at < 0 ? '' : row.term.cells[at] ?? '';
    }),
  ];
  return { ...row.term, avoid: [...row.term.avoid], cells };
}

function buildLexicon(analysis: Analysis, pick: (group: Group) => Version): Lexicon {
  return {
    headers: [...COLUMNS, ...analysis.unknown.map((u) => u.name)],
    hasBom: true,
    terms: analysis.groups.map((group) => mergedTerm(pick(group).row, analysis.unknown)),
  };
}

// The merged suggestions file: the rows already in the data folder's file, then every row of each backlog's file that no
// earlier row equals in every cell. Cells are matched by column name, so a file with its columns in another order still matches.
function mergeSuggestions(input: MergeInput): { text: string; added: number } {
  const base = input.sharedSuggestions === null ? null : parseSuggestions(input.sharedSuggestions);
  const files = input.suggestions.map((s) => parseSuggestions(s.text));
  const headers = base ? [...base.headers] : [...parseSuggestions('').headers];
  for (const file of files) {
    for (const header of file.headers) if (!headers.some((h) => key(h) === key(header))) headers.push(header);
  }
  const align = (file: { headers: string[]; rows: { cells: string[] }[] }): string[][] => {
    const at = headers.map((h) => file.headers.findIndex((x) => key(x) === key(h)));
    return file.rows.map((row) => at.map((i) => (i < 0 ? '' : row.cells[i] ?? '')));
  };
  const rows = base ? align(base) : [];
  const seen = new Set(rows.map((cells) => JSON.stringify(cells)));
  let added = 0;
  for (const file of files) {
    for (const cells of align(file)) {
      const id = JSON.stringify(cells);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push(cells);
      added += 1;
    }
  }
  if (added === 0 && input.sharedSuggestions !== null) return { text: input.sharedSuggestions, added }; // nothing to add: keep the file as it is
  const hasBom = base ? base.hasBom : true;
  return { text: (hasBom ? BOM : '') + toCsv([headers, ...rows]), added };
}

export function planMerge(input: MergeInput): MergePlan {
  const analysis = analyse(input);
  const conflicts = analysis.groups
    .filter((group) => group.versions.length > 1)
    .map((group): MergeConflict => ({
      key: group.key,
      name: group.name,
      versions: group.versions.map((version, index) => ({
        index,
        fields: {
          name: version.row.term.name,
          partOf: version.row.term.partOf,
          definition: version.row.term.definition,
          avoid: [...version.row.term.avoid],
          notes: version.row.term.notes,
        },
        sources: [...version.sources],
      })),
    }));
  const lexicon = buildLexicon(analysis, (group) => group.versions[0]);
  return {
    conflicts,
    termCount: analysis.groups.length,
    suggestionCount: mergeSuggestions(input).added,
    warnings: lexiconProblems(lexicon).map((p) => p.message),
    fingerprint: analysis.fingerprint,
  };
}

// The version a request picked for a conflict, or null when it gave none or one that does not exist.
function chosenVersion(group: Group, choices: Readonly<Record<string, number>>): Version | null {
  if (!Object.prototype.hasOwnProperty.call(choices, group.key)) return null;
  const index = choices[group.key];
  return Number.isInteger(index) && index >= 0 && index < group.versions.length ? group.versions[index] : null;
}

// Writes nothing: the caller writes `lexicon` and `suggestions` when `ok`. Refused (naming each conflict without a valid pick)
// when a conflict has no valid pick, or when the input is not the one the fingerprint was made for.
export function applyMerge(input: MergeInput, request: { fingerprint: string; choices: Readonly<Record<string, number>> }): MergeResult {
  const analysis = analyse(input);
  const unsettled = analysis.groups
    .filter((group) => group.versions.length > 1 && !chosenVersion(group, request.choices))
    .map((group) => group.name);
  const changed = request.fingerprint !== analysis.fingerprint;
  if (changed) return { ok: false, unsettled, changed: true };
  if (unsettled.length) return { ok: false, unsettled };
  const lexicon = buildLexicon(analysis, (group) => chosenVersion(group, request.choices) ?? group.versions[0]);
  return { ok: true, lexicon: composeLexicon(lexicon), suggestions: mergeSuggestions(input).text };
}
