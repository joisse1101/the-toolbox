// The step on the rendered tree that wraps commented text in <mark>, so that React stays in charge of the page.

import type { TextRange } from '#shared/docs/find-quote.ts';
import { MARK_NUMBER_CLASS, SLOT_CLASS, positionsIn, walkText } from './report-text.ts';
import type { ReadNode, WalkedText } from './report-text.ts';

/** A range of the report's text to highlight. */
export interface ReportMark extends TextRange {
  id: string;
  /** The comment's number. Left out for the text that is being commented on. */
  number?: number;
}

// The parts of the rendered syntax tree this plugin reads and writes, typed here so the tool needs no tree packages.
export interface TreeNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: TreeNode[];
}

export const readTreeNode: ReadNode<TreeNode> = (node) => {
  if (node.type === 'text') return { text: node.value ?? '' };
  if (node.type !== 'root' && node.type !== 'element') return null;
  const classes = node.properties?.className;
  const written = node.properties?.dataPlaceholderText;
  const placeholder = typeof written === 'string' ? written : undefined;
  return { tag: node.tagName ?? '', classes: Array.isArray(classes) ? classes.map(String) : [], children: node.children ?? [], placeholder };
};

const element = (tagName: string, properties: Record<string, unknown>, children: TreeNode[]): TreeNode => ({ type: 'element', tagName, properties, children });

// The nodes from the root down to the parent of each node.
function ancestorsOf(root: TreeNode): Map<TreeNode, TreeNode[]> {
  const found = new Map<TreeNode, TreeNode[]>();
  const visit = (node: TreeNode, above: TreeNode[]) => {
    found.set(node, above);
    node.children?.forEach((child) => visit(child, [...above, node]));
  };
  visit(root, []);
  return found;
}

const insertAfter = (parent: TreeNode, child: TreeNode, added: TreeNode[]) => {
  parent.children?.splice(parent.children.indexOf(child) + 1, 0, ...added);
};

const BLOCKS_WITH_A_PLACE = new Set(['p', 'li', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

/**
 * Puts the empty element that the comment box goes in below the block that holds `end`, the last text node of the range:
 * below the table when it is in one, because a cell is too narrow, and inside a list item before the list nested in it.
 */
function placeSlot(end: TreeNode, above: TreeNode[]): void {
  const slot = element('div', { className: [SLOT_CLASS] }, []);
  const table = above.findIndex((node) => node.tagName === 'table');
  const at = table >= 0 ? table : above.findLastIndex((node) => BLOCKS_WITH_A_PLACE.has(node.tagName ?? ''));
  if (at < 0) return void above[0].children?.push(slot);
  const block = above[at];
  if (block.tagName !== 'li') return insertAfter(above[at - 1], block, [slot]);
  const children = block.children ?? [];
  const holder = above[at + 1] ?? end;
  const nested = children.findIndex((child, index) => index > children.indexOf(holder) && (child.tagName === 'ul' || child.tagName === 'ol'));
  children.splice(nested < 0 ? children.length : nested, 0, slot);
}

function numberButton(mark: ReportMark): TreeNode {
  const properties = { type: 'button', className: [MARK_NUMBER_CLASS], ariaLabel: `Comment ${mark.number}`, dataComment: mark.id };
  return element('button', properties, [{ type: 'text', value: String(mark.number) }]);
}

interface MarkOptions {
  marks: readonly ReportMark[];
  currentId?: string | null;
}

function wrap(tree: TreeNode, walked: WalkedText<TreeNode>, { marks, currentId }: MarkOptions): void {
  const above = ancestorsOf(tree);
  const touched = new Map<TreeNode, { mark: ReportMark; from: number; to: number; isLast: boolean }[]>();
  let slotAfter: TreeNode | undefined;
  for (const mark of marks) {
    const positions = positionsIn(walked, mark);
    positions.forEach(({ node, from, to }, index) => {
      const list = touched.get(node) ?? [];
      list.push({ mark, from, to, isLast: index === positions.length - 1 });
      touched.set(node, list);
    });
    if (mark.number === undefined) slotAfter = positions.at(-1)?.node ?? slotAfter;
  }
  if (slotAfter) placeSlot(slotAfter, above.get(slotAfter) ?? [tree]);

  // Numbers whose text ends in a link, which may hold no button. They go after the link.
  const afterLink = new Map<TreeNode, { parent: TreeNode; buttons: TreeNode[] }>();
  for (const [node, list] of touched) {
    const path = above.get(node) ?? [];
    const parent = path[path.length - 1];
    const link = path.findIndex((ancestor) => ancestor.tagName === 'a');
    const value = node.value ?? '';
    const edges = [...new Set([0, value.length, ...list.flatMap(({ from, to }) => [from, to])])].sort((a, b) => a - b);
    const parts = edges.slice(1).map((end, index): TreeNode => {
      const start = edges[index];
      const text: TreeNode = { type: 'text', value: value.slice(start, end) };
      const covering = list.filter(({ from, to }) => from <= start && to >= end);
      if (!covering.length) return text;
      const className = ['report-mark'];
      if (covering.some(({ mark }) => mark.number === undefined)) className.push('report-mark-draft');
      if (covering.some(({ mark }) => mark.id === currentId)) className.push('report-mark-current');
      const buttons = covering
        .filter(({ mark, to, isLast }) => isLast && to === end && mark.number !== undefined)
        .sort((a, b) => (a.mark.number ?? 0) - (b.mark.number ?? 0))
        .map(({ mark }) => numberButton(mark));
      if (buttons.length && link >= 0) {
        const waiting = afterLink.get(path[link]) ?? { parent: path[link - 1], buttons: [] };
        waiting.buttons.push(...buttons);
        afterLink.set(path[link], waiting);
      }
      const dataComments = covering.map(({ mark }) => mark.id).join(' ');
      return element('mark', { className, dataComments }, link >= 0 ? [text] : [text, ...buttons]);
    });
    parent.children?.splice(parent.children.indexOf(node), 1, ...parts);
  }
  for (const [link, { parent, buttons }] of afterLink) insertAfter(parent, link, buttons);
}

/** Wraps the marks' ranges. A piece of text under two comments names both in `data-comments`. */
export function rehypeReportMarks(options: MarkOptions) {
  return (tree: TreeNode): void => wrap(tree, walkText(tree, readTreeNode), options);
}
