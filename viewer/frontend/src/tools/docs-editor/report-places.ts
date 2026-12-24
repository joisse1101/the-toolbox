// Where each placeholder of a report is, and the label of each [TBC]. Pure.

import type { Place, TbcPlace } from '#shared/docs/placeholder-values.ts';
import type { TextRange } from '#shared/docs/find-quote.ts';
import { readTreeNode } from './rehype-marks.ts';
import type { TreeNode } from './rehype-marks.ts';
import { placeholderSpans } from './rehype-values.ts';
import { readReportTree } from './report-markdown.ts';
import { walkText } from './report-text.ts';
import type { WalkedText } from './report-text.ts';

// The most report text kept on each side of a placeholder, and the most words of one part of a label.
const CONTEXT_LENGTH = 40;
const LABEL_LENGTH = 40;
const COVER = 'Cover';

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const BLOCKS = new Set([...HEADINGS, 'blockquote', 'div', 'li', 'p', 'pre', 'section', 'td', 'th']);
const CELLS = new Set(['td', 'th']);

const tagOf = (node: TreeNode): string => node.tagName ?? '';

// Without the arrow that leads back from a footnote, and without a closing colon.
const tidy = (words: string): string => words.replace(/↩\d*/g, '').replace(/\s+/g, ' ').trim().replace(/ ?[:：]$/, '');

// The first or the last words of a text, cut between two words where there is a space to cut at.
function headWords(words: string): string {
  const characters = [...tidy(words)];
  if (characters.length <= LABEL_LENGTH) return characters.join('');
  const cut = characters.slice(0, LABEL_LENGTH + 1).join('');
  const space = cut.lastIndexOf(' ');
  return tidy(space > 0 ? cut.slice(0, space) : characters.slice(0, LABEL_LENGTH).join(''));
}

function tailWords(words: string): string {
  const characters = [...tidy(words)];
  if (characters.length <= LABEL_LENGTH) return characters.join('');
  const cut = characters.slice(-LABEL_LENGTH - 1).join('');
  const space = cut.indexOf(' ');
  return tidy(space >= 0 && space < cut.length - 1 ? cut.slice(space + 1) : characters.slice(-LABEL_LENGTH).join(''));
}

interface Found {
  walked: WalkedText<TreeNode>;
  above: TreeNode[];
  range: TextRange;
}

const rangeOf = ({ walked }: Found, node: TreeNode): TextRange => walked.spans.get(node) ?? { start: 0, end: 0 };

function textOf(found: Found, node: TreeNode): string {
  const { start, end } = rangeOf(found, node);
  return found.walked.report.text.slice(start, end);
}

// The words that name a place in running text: those before it in its line, else after it, else in the rest of its block.
function wordsNear(found: Found): string {
  const { walked, above, range } = found;
  const { text } = walked.report;
  const block = rangeOf(found, above.findLast((node) => BLOCKS.has(tagOf(node))) ?? above[0]);
  const lineStart = Math.max(block.start, text.slice(0, range.start).lastIndexOf('\n') + 1);
  const nextBreak = text.indexOf('\n', range.end);
  const lineEnd = nextBreak < 0 ? block.end : Math.min(block.end, nextBreak);
  const candidates = [
    () => tailWords(text.slice(lineStart, range.start)),
    () => headWords(text.slice(range.end, lineEnd)),
    () => tailWords(text.slice(block.start, range.start)),
    () => headWords(text.slice(range.end, block.end)),
  ];
  for (const candidate of candidates) {
    const words = candidate();
    // Brackets or a dash alone name nothing.
    if (/[\p{L}\p{N}]/u.test(words)) return words;
  }
  return '';
}

const cellsOf = (row: TreeNode): TreeNode[] => (row.children ?? []).filter((node) => CELLS.has(tagOf(node)));

// The row and, in a table with more than two columns, the column. null outside a table.
function tableParts(found: Found): string[] | null {
  const { above } = found;
  const at = above.findLastIndex((node) => tagOf(node) === 'tr');
  if (at < 0) return null;
  const table = above.findLast((node) => tagOf(node) === 'table');
  const header = table?.children?.find((node) => tagOf(node) === 'thead')?.children?.find((node) => tagOf(node) === 'tr');
  const row = above[at];
  const own = above[at + 1];
  const cells = cellsOf(row);
  // A cell with nothing but [TBC] names no row.
  const naming = cells.find((cell) => cell !== own && /\p{L}/u.test(textOf(found, cell).replaceAll('[TBC]', '')));
  const name = naming ? headWords(textOf(found, naming)) : wordsNear(found);
  const columns = header ? cellsOf(header) : [];
  const heading = header && header !== row ? columns[cells.indexOf(own)] : undefined;
  const column = heading && (columns.length > 2 || !name) ? headWords(textOf(found, heading)) : '';
  return [name, column].filter(Boolean);
}

interface Heading {
  end: number;
  /** '' for the report's title, which names no part of the report. */
  text: string;
}

function headingsOf(root: TreeNode, walked: WalkedText<TreeNode>, outlineIds: Set<string>): Heading[] {
  const found: Heading[] = [];
  const visit = (node: TreeNode) => {
    if (!HEADINGS.has(tagOf(node))) return void node.children?.forEach(visit);
    const { start, end } = walked.spans.get(node) ?? { start: 0, end: 0 };
    // The title is the only level 1 heading that the outline leaves out.
    const isTitle = node.tagName === 'h1' && !outlineIds.has(String(node.properties?.id));
    const text = isTitle ? '' : walked.report.text.slice(start, end).replace(/\s+/g, ' ').trim();
    found.push({ end, text });
  };
  visit(root);
  return found;
}

const labelKey = ({ heading, label }: TbcPlace): string => JSON.stringify([heading, label]);

/** Every placeholder of a report, in the order of its text, which puts footnotes last. */
export function placesOf(content: string): Place[] {
  const { tree, outline } = readReportTree(content);
  const walked = walkText(tree, readTreeNode);
  const { text } = walked.report;
  const headings = headingsOf(tree, walked, new Set(outline.map((entry) => entry.id)));
  const places = placeholderSpans(tree).map(({ node, above }): Place => {
    // The span's range takes in a line break before the block it opens, so the start is counted back from its end.
    const written = node.children?.[0]?.value ?? '';
    const { end } = walked.spans.get(node) ?? { end: 0 };
    const range = { start: end - written.length, end };
    if (node.properties?.dataPlaceholder === 'named') return { kind: 'named', text: written, ...range };
    const found = { walked, above, range };
    const heading = headings.findLast((entry) => entry.end <= range.start)?.text ?? '';
    const parts = tableParts(found) ?? [wordsNear(found)].filter(Boolean);
    return {
      kind: 'tbc',
      text: written,
      ...range,
      heading,
      label: [tidy(heading) || COVER, ...parts].join(', '),
      before: text.slice(Math.max(0, range.start - CONTEXT_LENGTH), range.start),
      after: text.slice(range.end, range.end + CONTEXT_LENGTH),
      shared: 1,
    };
  });
  const counts = new Map<string, number>();
  for (const place of places) {
    if (place.kind === 'tbc') counts.set(labelKey(place), (counts.get(labelKey(place)) ?? 0) + 1);
  }
  return places.map((place) => (place.kind === 'tbc' ? { ...place, shared: counts.get(labelKey(place)) ?? 1 } : place));
}

/**
 * What each place is called on the screen, in the order of `places`: the name of a named placeholder, and the label of a
 * [TBC], with " (2)", " (3)" and so on after equal labels.
 */
export function displayLabels(places: readonly Place[]): string[] {
  const seen = new Map<string, number>();
  return places.map((place) => {
    if (place.kind === 'named') return place.text;
    const count = (seen.get(place.label) ?? 0) + 1;
    seen.set(place.label, count);
    return count === 1 ? place.label : `${place.label} (${count})`;
  });
}
