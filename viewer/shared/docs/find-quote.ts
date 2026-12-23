// Finds the text a comment is about in a report as it is shown. Pure: no file and no DOM. The caller turns its page or
// tree into a ReportText and turns the returned offsets back into places on the page.

import { commentedText } from './comments.ts';
import type { Comment } from './comments.ts';

/**
 * A report's rendered text in one string, with a space or a line break between blocks and table cells. `headings` holds
 * each heading in the order of the text: `index` is the offset in `text` where the heading's own words start, and `text`
 * is those words. The words of a heading are part of the report's text too.
 */
export interface ReportText {
  text: string;
  headings: { index: number; text: string }[];
}

/** Offsets in `ReportText.text`: the first character, and the one after the last. */
export interface TextRange {
  start: number;
  end: number;
}

// How many characters next to a place must equal the stored ones.
const NEIGHBOR_LENGTH = 12;
// A text this long that occurs once is taken without its neighbors.
const UNIQUE_WORDS = 5;

const collapse = (text: string): string => text.replace(/\s+/g, ' ');

// The text with each run of white space as one space, and for each of its characters the offset in the original.
function collapseWithOffsets(text: string): { flat: string; offsets: number[] } {
  let flat = '';
  const offsets: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const isSpace = /\s/.test(text[i]);
    if (isSpace && flat.endsWith(' ')) continue;
    flat += isSpace ? ' ' : text[i];
    offsets.push(i);
  }
  return { flat, offsets };
}

/** The heading above the offset `index`, or '' when there is none. A new comment stores this as its heading. */
export function headingAt(report: ReportText, index: number): string {
  return collapse(report.headings.findLast((heading) => heading.index <= index)?.text ?? '').trim();
}

function occurrences(text: string, part: string): number[] {
  const found: number[] = [];
  for (let at = text.indexOf(part); at !== -1; at = text.indexOf(part, at + 1)) found.push(at);
  return found;
}

function commonPrefix(a: string, b: string): number {
  let length = 0;
  while (length < a.length && length < b.length && a[length] === b[length]) length++;
  return length;
}

const reverse = (text: string): string => [...text].reverse().join('');

/** Where the comment's text is now, or null when the comment has lost its place. */
export function findQuote(report: ReportText, comment: Pick<Comment, 'quote' | 'heading' | 'before' | 'after' | 'replies'>): TextRange | null {
  const needle = collapse(commentedText(comment)).trim();
  if (needle === '') return null;
  const { flat, offsets } = collapseWithOffsets(report.text);
  // The outer spaces of each side are left out, so a block break next to the quote or at an end of the report does not
  // count as a difference.
  const before = collapse(comment.before).trim();
  const after = collapse(comment.after).trim();
  const found = occurrences(flat, needle);
  const isUniqueText = found.length === 1 && needle.split(' ').length >= UNIQUE_WORDS;
  const heading = collapse(comment.heading).trim();

  const places = found.flatMap((at) => {
    const hayBefore = flat.slice(0, at).trim();
    const hayAfter = flat.slice(at + needle.length).trim();
    // An empty stored side only equals an empty side: the start or the end of the report.
    const isNextToNeighbors =
      hayBefore.slice(-NEIGHBOR_LENGTH) === before.slice(-NEIGHBOR_LENGTH) || hayAfter.slice(0, NEIGHBOR_LENGTH) === after.slice(0, NEIGHBOR_LENGTH);
    if (!isNextToNeighbors && !isUniqueText) return [];
    const start = offsets[at];
    const matching = commonPrefix(reverse(hayBefore), reverse(before)) + commonPrefix(hayAfter, after);
    const isSameHeading = headingAt(report, start) === heading;
    return [{ start, end: offsets[at + needle.length - 1] + 1, matching, isSameHeading }];
  });
  // The sort keeps the order of equal places, so the first of them wins.
  places.sort((a, b) => b.matching - a.matching || Number(b.isSameHeading) - Number(a.isSameHeading));
  return places.length ? { start: places[0].start, end: places[0].end } : null;
}
