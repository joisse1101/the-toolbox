#!/usr/bin/env node
// Lists the lexicon terms the stories of one slice use, for /jois-code:archive (the plan skill itself never runs it). Usage:
//   node <skill folder>/read-slice-terms.mjs <backlog> --slice <slice> [--glossary <path>]
// It reads <backlog>/slices/<slice>/source.json, the stories that file names (Title, User Story and User Acceptance Criteria; Notes and
// Clarifications hold process lines, not the story's words) and the data folder's lexicon.csv, and prints
//   epic: <Epic>
//   then one block per used term, in lexicon order: term, part of, anchor, glossary (only with --glossary), used by, definition
//   then one `skipped: row <n>: <reason>` line per lexicon row it could not use, and a `terms:` count line.
// A term matches case-insensitively as a whole word (letters and digits of any script), with a plural or possessive ending on its last word and
// a hyphen or any whitespace between its words. Longer terms match first and a shorter term never matches inside a longer match, so
// "best streak" is not also a use of "Streak". A story id of source.json that the backlog does not hold exits with code 1; a data folder with no
// lexicon.csv prints one line and exits with code 0, and so does a data folder whose backlogs still hold a per-backlog lexicon file of an
// earlier version (the lexicon merge waits; that file is never read). --glossary names the glossary page (relative to the current folder): a term is `exists`
// when it has a `###` heading equal to its name ignoring case, else `missing`, and each anchor is computed GitHub style against the file's
// real headings, with the -1, -2 suffix of a repeated heading. The script writes no file.
// The data folder is the .plans folder in the current folder (see lib/skill-support/resolve-data-dir.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadStories, slicePath, DATA_LABEL, SOURCE_FILE } from './read-diagrams.mjs';
import { storyCellText, criteriaCellText } from './lib/backlog/model.mjs';
import { parseLexicon } from './lib/lexicon/lexicon.mjs';
import { legacyLexiconFiles, lexiconFile } from './lib/storage/backlog-paths.mjs';
import { dataDirOrThrow } from './lib/skill-support/resolve-data-dir.mjs';
import { shown } from './lib/skill-support/paths.mjs';

// A term matches only as a whole word: a letter or digit right before or after it is no boundary. So a term with an attached particle or in a
// script that writes no spaces (for example Korean, Japanese, Chinese or Thai text) is not matched, and a matcher change is a follow-up.
const WORD_START = '(?<![\\p{L}\\p{N}])';
const WORD_END = '(?![\\p{L}\\p{N}])';
const WORD_GAP = '[\\s-]+';
const ENDINGS = "(?:s|es|'s|’s)?";
// Replaces a matched span so a shorter term cannot match inside it; it is neither a letter, a digit, a space nor a hyphen, so no term matches across it.
const MASK = '\u0000';
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/;
const FENCE = /^ {0,3}(```|~~~)/;
const LINK = /\[([^\]]*)\]\([^)]*\)/g;

const key = (s) => s.trim().toLowerCase();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const oneLine = (s) => s.replace(/\s+/g, ' ').trim();

// The words of a term name: split at whitespace and hyphens.
const wordsOf = (name) => name.split(/[\s-]+/).filter(Boolean);

// The regex of a term: its words joined by a gap, the last word with a plural or possessive ending (y also becomes ies).
function termPattern(words) {
  const last = words[words.length - 1];
  const lastPart = last.endsWith('y') ? `${escapeRegex(last.slice(0, -1))}(?:y|ies)` : escapeRegex(last);
  const body = [...words.slice(0, -1).map(escapeRegex), lastPart + ENDINGS].join(WORD_GAP);
  return new RegExp(`${WORD_START}${body}${WORD_END}`, 'giu');
}

// The anchor GitHub gives a heading, before any -1 suffix.
const slugOf = (text) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

// The headings of a markdown text outside fenced code, in order: [{ level, text, slug }].
function headingsOf(markdown) {
  const headings = [];
  let fence = null;
  for (const line of markdown.split(/\r?\n/)) {
    const f = FENCE.exec(line);
    if (f) {
      if (!fence) fence = f[1];
      else if (fence === f[1]) fence = null;
      continue;
    }
    const h = fence ? null : HEADING.exec(line);
    if (!h) continue;
    const linked = h[2].replace(LINK, '$1').trim();
    // The heading text drops emphasis and code marks, as a renderer does, so a hand-edited `### **Streak**` still counts and gets the anchor `streak`.
    const text = linked.replace(/[*`]/g, '').replace(/(^|\s)_+|_+(?=\s|$)/g, '$1').trim();
    headings.push({ level: h[1].length, text, slug: slugOf(text) });
  }
  return headings;
}

// The usable lexicon rows and the skipped ones. Row numbers count the rows parseLexicon keeps, the header being row 1.
function usableTerms(lexicon) {
  const terms = [];
  const skipped = [];
  const firstRow = new Map();
  lexicon.terms.forEach((t, i) => {
    const row = i + 2;
    const words = wordsOf(t.name);
    const definition = oneLine(t.definition);
    if (!words.length) skipped.push({ row, reason: 'the term has no name' });
    else if (!definition) skipped.push({ row, reason: `"${t.name}" has no definition` });
    else if (firstRow.has(key(t.name))) skipped.push({ row, reason: `"${t.name}" repeats row ${firstRow.get(key(t.name))}` });
    else {
      firstRow.set(key(t.name), row);
      terms.push({ name: t.name, partOf: t.partOf, definition, words });
    }
  });
  return { terms, skipped };
}

// Which stories use each term. `texts` is [{ title, text }]; the terms are matched longest name first against the text of each story.
function usesByTerm(terms, texts) {
  const longestFirst = terms.map((t, i) => ({ i, re: termPattern(t.words), length: t.name.length })).sort((a, b) => b.length - a.length || a.i - b.i);
  const usedBy = terms.map(() => []);
  for (const { title, text } of texts) {
    let masked = text;
    for (const { i, re } of longestFirst) {
      let found = false;
      masked = masked.replace(re, (m) => {
        found = true;
        return MASK.repeat(m.length);
      });
      if (found && !usedBy[i].includes(title)) usedBy[i].push(title);
    }
  }
  return usedBy;
}

// -> { terms: [{ name, partOf, definition, usedBy: [Title], anchor, glossary? }], skipped: [{ row, reason }], total }
// `lexicon` is a parsed lexicon, `texts` is [{ title, text }] (one per story), `glossary` is the glossary page's text, null when the file
// was not found, and undefined when no glossary was asked for (then no term has a `glossary` field and no heading counts toward an anchor).
export function findTerms({ lexicon, texts, glossary }) {
  const { terms: usable, skipped } = usableTerms(lexicon);
  const usedBy = usesByTerm(usable, texts);
  const headings = typeof glossary === 'string' ? headingsOf(glossary) : [];
  const seen = new Map(); // slug -> how many headings have it so far
  const realAnchor = new Map(); // `### <term>` heading text, lower case -> its anchor
  for (const h of headings) {
    const n = seen.get(h.slug) ?? 0;
    if (h.level === 3 && !realAnchor.has(key(h.text))) realAnchor.set(key(h.text), n ? `${h.slug}-${n}` : h.slug);
    seen.set(h.slug, n + 1);
  }
  const terms = [];
  usable.forEach((t, i) => {
    if (!usedBy[i].length) return;
    const entry = { name: t.name, partOf: t.partOf, definition: t.definition, usedBy: usedBy[i] };
    if (realAnchor.has(key(t.name))) {
      entry.anchor = realAnchor.get(key(t.name));
      if (glossary !== undefined) entry.glossary = 'exists';
    } else {
      // The slug the entry gets when it is appended at the end of the page; a later missing term with the same slug comes after it.
      const slug = slugOf(t.name.trim());
      const n = seen.get(slug) ?? 0;
      entry.anchor = n ? `${slug}-${n}` : slug;
      seen.set(slug, n + 1);
      if (glossary !== undefined) entry.glossary = 'missing';
    }
    terms.push(entry);
  });
  return { terms, skipped, total: usable.length };
}

// The text of a story as the matcher reads it: Title, User Story and User Acceptance Criteria.
const storyText = (story) => [story.title, storyCellText(story), criteriaCellText(story)].join('\n');

export function formatTerms({ epic, terms, skipped, total, storyCount, glossaryNote }) {
  const out = [DATA_LABEL, `epic: ${epic}`];
  if (glossaryNote) out.push(glossaryNote);
  for (const t of terms) {
    out.push(`term: ${t.name}`, `  part of: ${t.partOf || 'none'}`, `  anchor: ${t.anchor}`);
    if (t.glossary) out.push(`  glossary: ${t.glossary}`);
    out.push(`  used by: ${t.usedBy.join('; ')}`, `  definition: ${t.definition}`);
  }
  for (const s of skipped) out.push(`skipped: row ${s.row}: ${s.reason}`);
  out.push(`terms: ${terms.length} of ${total} lexicon terms used by ${storyCount} stories`);
  return out.join('\n');
}

// Reads the slice, the backlog, the lexicon and the glossary -> { ok: true, text } or { ok: false, errors }. Writes nothing.
export function readSliceTerms({ dataDir = dataDirOrThrow(), name, slice, glossaryPath }) {
  const r = loadStories({ dataDir, name });
  if (!r.ok) return r;
  const place = slicePath(r.dir, slice);
  if (!place) return { ok: false, errors: [`The slice name "${slice}" must be a lowercase slug (letters, digits and hyphens).`] };
  if (place.error) return { ok: false, errors: [place.error] };
  const sourceFile = path.join(place.dir, SOURCE_FILE);
  let source;
  try {
    source = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
  } catch (err) {
    return { ok: false, errors: [err.code === 'ENOENT' ? `There is no ${shown(dataDir, sourceFile)}: the slice "${slice}" does not exist.` : `Could not read ${shown(dataDir, sourceFile)}: ${err.message}`] };
  }
  if (!source.scope || !Array.isArray(source.stories)) return { ok: false, errors: [`${shown(dataDir, sourceFile)} has no scope or stories`] };

  const named = source.stories.map((s) => ({ ref: s, story: r.stories.find((b) => b.code === s.id) }));
  const unknown = named.filter((n) => !n.story).map((n) => `${n.ref.id} ("${n.ref.title}")`);
  if (unknown.length) return { ok: false, errors: [`${shown(dataDir, sourceFile)} names ${unknown.length === 1 ? 'a story' : 'stories'} that ${r.base} does not hold: ${unknown.join(', ')}.`] };

  // While a per-backlog lexicon file of an earlier version still exists, the shared lexicon is not merged yet: the file is not read and no
  // term is listed, so archive adds nothing to the append-only glossary from a lexicon the user has not merged.
  const legacy = legacyLexiconFiles(dataDir);
  if (legacy.length) return { ok: true, text: `lexicon merge waits: ${legacy.map((f) => shown(dataDir, f.path)).join(', ')} still exist and are not read; the user runs the merge in the viewer's Lexicon tab` };

  const lexiconPath = lexiconFile(dataDir);
  let lexiconText;
  try {
    lexiconText = fs.readFileSync(lexiconPath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true, text: `no lexicon: ${shown(dataDir, lexiconPath)} was not found` };
    return { ok: false, errors: [`Could not read ${shown(dataDir, lexiconPath)}: ${err.message}`] };
  }

  let glossary;
  if (glossaryPath !== undefined) {
    try {
      glossary = fs.readFileSync(path.resolve(glossaryPath), 'utf8');
    } catch (err) {
      if (err.code !== 'ENOENT') return { ok: false, errors: [`Could not read ${glossaryPath}: ${err.message}`] };
      glossary = null;
    }
  }

  const stories = named.map((n) => n.story);
  const epic = (typeof source.scope.epic === 'string' && source.scope.epic.trim()) || stories[0]?.epic || 'none';
  const found = findTerms({ lexicon: parseLexicon(lexiconText), texts: stories.map((s) => ({ title: s.title, text: storyText(s) })), glossary });
  return { ok: true, text: formatTerms({ epic, ...found, storyCount: stories.length, glossaryNote: glossary === null ? `glossary: not found (${glossaryPath}); every term counts as missing` : null }) };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const options = {};
  const names = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--slice' || args[i] === '--glossary') options[args[i]] = args[++i];
    else names.push(args[i]);
  }
  const unknownFlag = names.some((a) => a.startsWith('--'));
  if (names.length !== 1 || unknownFlag || !options['--slice'] || ('--glossary' in options && !options['--glossary'])) {
    console.error('Usage: node read-slice-terms.mjs <backlog> --slice <slice> [--glossary <path>]');
    process.exit(2);
  }
  let result;
  try {
    result = readSliceTerms({ dataDir: dataDirOrThrow(), name: names[0], slice: options['--slice'], glossaryPath: options['--glossary'] });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  if (!result.ok) {
    for (const e of result.errors) console.error(e);
    process.exit(1);
  }
  console.log(result.text);
}
