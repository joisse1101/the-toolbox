// The placeholders of a report with the words next to them, to compare with those of the Word file made from it. Pure.

import { surroundingsOf } from '#shared/docs/match-places.ts';
import type { SurroundedPlace } from '#shared/docs/match-places.ts';
import { findPlaceholders } from '#shared/docs/placeholders.ts';
import { readTreeNode } from './rehype-marks.ts';
import type { TreeNode } from './rehype-marks.ts';
import { placeholderSpans } from './rehype-values.ts';
import { readReportTree } from './report-markdown.ts';
import { walkText } from './report-text.ts';

// The hidden heading above the footnotes, which only the reader has.
const FOOTNOTE_HEADING_ID = 'footnote-label';

// What the reader writes and a Word file does not hold: footnote numbers, the links back and the footnotes' heading.
const isReaderOnly = ({ properties = {} }: TreeNode): boolean =>
  'dataFootnoteRef' in properties || 'dataFootnoteBackref' in properties || properties.id === FOOTNOTE_HEADING_ID;

// A Word file holds an image as its description. Its placeholders are places of the file, so they are left out here too.
function descriptionOf({ properties }: TreeNode): TreeNode {
  let text = String(properties?.alt ?? '');
  for (const placeholder of findPlaceholders(text)) text = text.replace(placeholder.text, ' ');
  return { type: 'text', value: text };
}

function asInWord(node: TreeNode): TreeNode {
  if (node.tagName === 'img') return descriptionOf(node);
  if (!node.children) return node;
  return { ...node, children: node.children.filter((child) => !isReaderOnly(child)).map(asInWord) };
}

/** The places of a report in the order of `placesOf`, each with the letters and digits next to it. */
export function wordPlacesOf(content: string): SurroundedPlace[] {
  const tree = asInWord(readReportTree(content).tree);
  const { report, spans } = walkText(tree, readTreeNode);
  const found = placeholderSpans(tree).map(({ node }) => {
    // The span's range takes in a line break before the block it opens, so the start is counted back from its end.
    const text = node.children?.[0]?.value ?? '';
    const { end } = spans.get(node) ?? { end: 0 };
    return { text, start: end - text.length, end };
  });
  const around = surroundingsOf(report.text, found);
  return found.map(({ text }, index) => ({ text, ...around[index] }));
}
