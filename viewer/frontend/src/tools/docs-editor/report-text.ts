// The text of a rendered report, from the syntax tree the renderer builds or from the page's elements. One walk serves
// both, so an offset means the same place in either. Pure: the caller says how to read a node.

import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';

export type NodeView<N> =
  | { text: string }
  /** `placeholder` is set on an element that shows a private value: it reads as that text, whatever it holds. */
  | { tag: string; classes: readonly string[]; children: readonly N[]; placeholder?: string };
/** How the walk sees a node; null for a node that holds nothing of the report, such as a comment. */
export type ReadNode<N> = (node: N) => NodeView<N> | null;

export interface WalkedText<N> {
  report: ReportText;
  /** The text nodes that make up the text, in order, with their offsets in it. */
  pieces: { node: N; start: number; end: number }[];
  /** For every node under the root, and the root: the part of the text it covers. */
  spans: Map<N, TextRange>;
  /**
   * For each element that shows a private value and every node in it: how many characters of the value stand before the
   * node and in it, and how many the value has. Each of them covers the whole placeholder in `spans`.
   */
  values: Map<N, { before: number; length: number; shown: { total: number } }>;
}

// The names the renderer writes and the page shows that are not the report's text: a comment's number, the place of the
// comment box, and the words that stand in for an image.
export const MARK_NUMBER_CLASS = 'report-mark-number';
export const SLOT_CLASS = 'report-slot';
const SKIPPED_CLASSES = [MARK_NUMBER_CLASS, SLOT_CLASS, 'report-image'];

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
// White space directly inside these is layout, not text. '' is the root of the syntax tree.
const CONTAINERS = new Set(['', 'article', 'blockquote', 'div', 'ol', 'section', 'table', 'tbody', 'tfoot', 'thead', 'tr', 'ul']);
const BLOCKS = new Set([...HEADINGS, 'blockquote', 'div', 'hr', 'li', 'ol', 'p', 'pre', 'section', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul']);

type Element<N> = Extract<NodeView<N>, { tag: string }>;
type Item<N> =
  | { kind: 'text'; node: N; text: string }
  | { kind: 'skipped'; node: N }
  | { kind: 'element'; node: N; view: Element<N> };

const isSkipped = <N>(view: Element<N>): boolean => view.tag === 'img' || view.classes.some((name) => SKIPPED_CLASSES.includes(name));
const isBlock = <N>(item: Item<N> | null): boolean => item?.kind === 'element' && BLOCKS.has(item.view.tag);

/** The report's text with a line break between blocks and table cells. */
export function walkText<N>(root: N, read: ReadNode<N>): WalkedText<N> {
  let text = '';
  let isBreakDue = false;
  const headings: ReportText['headings'] = [];
  const pieces: WalkedText<N>['pieces'] = [];
  const spans = new Map<N, TextRange>();
  const values: WalkedText<N>['values'] = new Map();

  const here = (node: N) => spans.set(node, { start: text.length, end: text.length });

  const skip = (node: N) => {
    here(node);
    const view = read(node);
    if (view && 'children' in view) view.children.forEach(skip);
  };

  const append = (node: N, value: string) => {
    if (value === '') return void here(node);
    if (isBreakDue && text !== '') text += '\n';
    isBreakDue = false;
    const span = { start: text.length, end: text.length + value.length };
    text += value;
    pieces.push({ node, ...span });
    spans.set(node, span);
  };

  // An element that shows a value is one text, the placeholder, so a shown value changes no offset.
  const appendValue = (node: N, children: readonly N[], placeholder: string) => {
    append(node, placeholder);
    const span = spans.get(node) as TextRange;
    const shown = { total: 0 };
    const visit = (child: N, isCounted: boolean) => {
      const view = read(child);
      const before = shown.total;
      spans.set(child, span);
      if (view && 'text' in view && isCounted) shown.total += view.text.length;
      if (view && 'children' in view) view.children.forEach((inner) => visit(inner, isCounted && !isSkipped(view)));
      values.set(child, { before, length: shown.total - before, shown });
    };
    children.forEach((child) => visit(child, true));
    values.set(node, { before: 0, length: shown.total, shown });
  };

  // The children of a node as items. A mark is looked through, so a marked page reads like an unmarked one.
  const itemsOf = (children: readonly N[], marks: { node: N; children: readonly N[] }[]): Item<N>[] =>
    children.flatMap((node): Item<N>[] => {
      const view = read(node);
      if (!view) return [{ kind: 'skipped', node }];
      if ('text' in view) return [{ kind: 'text', node, text: view.text }];
      if (isSkipped(view)) return [{ kind: 'skipped', node }];
      if (view.tag !== 'mark') return [{ kind: 'element', node, view }];
      const inner = itemsOf(view.children, marks);
      marks.push({ node, children: view.children });
      return inner;
    });

  const walk = (node: N, view: Element<N>) => {
    if (view.placeholder !== undefined) return void appendValue(node, view.children, view.placeholder);
    const start = text.length;
    const marks: { node: N; children: readonly N[] }[] = [];
    let run: Item<N>[] = [];
    let previous: Item<N> | null = null;
    // A run is the text between two elements. All white space, it is dropped where it only separates blocks.
    const flush = (next: Item<N> | null) => {
      const isBlank = run.every((item) => item.kind !== 'text' || item.text.trim() === '');
      const isDropped = isBlank && (CONTAINERS.has(view.tag) || isBlock(previous) || isBlock(next));
      for (const item of run) {
        if (item.kind === 'skipped') skip(item.node);
        else if (item.kind === 'text' && !isDropped) append(item.node, item.text);
        else here(item.node);
      }
      run = [];
    };

    for (const item of itemsOf(view.children, marks)) {
      if (item.kind !== 'element') {
        run.push(item);
        continue;
      }
      flush(item);
      const from = text.length;
      if (BLOCKS.has(item.view.tag)) isBreakDue = true;
      walk(item.node, item.view);
      if (BLOCKS.has(item.view.tag)) isBreakDue = true;
      if (HEADINGS.has(item.view.tag)) {
        const words = text.slice(from);
        if (words.trim()) headings.push({ index: from + words.length - words.trimStart().length, text: words.trim() });
      }
      previous = item;
    }
    flush(null);
    // Inner marks were listed first, so each one finds its children's spans.
    for (const mark of marks) {
      const first = spans.get(mark.children[0]);
      const last = spans.get(mark.children[mark.children.length - 1]);
      if (first && last) spans.set(mark.node, { start: first.start, end: last.end });
      else here(mark.node);
    }
    spans.set(node, { start, end: text.length });
  };

  const view = read(root);
  if (view && 'children' in view) walk(root, view);
  return { report: { text, headings }, pieces, spans, values };
}

/** The range as positions in the text nodes: for each node it touches, the first character and the one after the last. */
export function positionsIn<N>({ pieces }: WalkedText<N>, range: TextRange): { node: N; from: number; to: number }[] {
  return pieces
    .filter((piece) => piece.start < range.end && piece.end > range.start)
    .map((piece) => ({ node: piece.node, from: Math.max(range.start, piece.start) - piece.start, to: Math.min(range.end, piece.end) - piece.start }));
}

/** One end of a browser selection: a character offset in a text node, or a child index in an element. */
export interface SelectionPoint<N> {
  node: N;
  offset: number;
}

function offsetOf<N>({ spans }: WalkedText<N>, read: ReadNode<N>, { node, offset }: SelectionPoint<N>): number | null {
  const span = spans.get(node);
  const view = read(node);
  if (!span || !view) return span?.start ?? null;
  if ('text' in view) return Math.min(span.start + offset, span.end);
  return offset < view.children.length ? (spans.get(view.children[offset])?.start ?? null) : span.end;
}

// The part of the text that one end of a selection stands for: a single offset, or the whole placeholder when the end is
// inside a shown value.
function rangeAt<N>(walked: WalkedText<N>, read: ReadNode<N>, point: SelectionPoint<N>): TextRange | null {
  const value = walked.values.get(point.node);
  const span = walked.spans.get(point.node);
  if (!value || !span) {
    const offset = offsetOf(walked, read, point);
    return offset === null ? null : { start: offset, end: offset };
  }
  const view = read(point.node);
  let position = value.before;
  if (view && 'text' in view) position += Math.min(point.offset, value.length);
  else if (view) position = walked.values.get(view.children[point.offset])?.before ?? value.before + value.length;
  if (position <= 0) return { start: span.start, end: span.start };
  if (position >= value.shown.total) return { start: span.end, end: span.end };
  return span;
}

/**
 * The selected range, without white space at its ends. null when an end is not in the report or nothing but white space
 * is selected. The ends may come in either order. An end inside a shown value takes in its whole placeholder.
 */
export function rangeOfSelection<N>(walked: WalkedText<N>, read: ReadNode<N>, anchor: SelectionPoint<N>, focus: SelectionPoint<N>): TextRange | null {
  const a = rangeAt(walked, read, anchor);
  const b = rangeAt(walked, read, focus);
  if (a === null || b === null) return null;
  const from = Math.min(a.start, b.start);
  const selected = walked.report.text.slice(from, Math.max(a.end, b.end));
  const start = from + selected.length - selected.trimStart().length;
  const end = start + selected.trim().length;
  return end > start ? { start, end } : null;
}

/** The parts of a DOM node the walk reads. */
export interface DomNode {
  nodeType: number;
  nodeName: string;
  nodeValue: string | null;
  childNodes: ArrayLike<DomNode>;
  getAttribute?(name: string): string | null;
}

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

export const readDomNode: ReadNode<DomNode> = (node) => {
  if (node.nodeType === TEXT_NODE) return { text: node.nodeValue ?? '' };
  if (node.nodeType !== ELEMENT_NODE) return null;
  const classes = node.getAttribute?.('class')?.split(' ').filter(Boolean) ?? [];
  const placeholder = node.getAttribute?.('data-placeholder-text') ?? undefined;
  return { tag: node.nodeName.toLowerCase(), classes, children: Array.from(node.childNodes), placeholder };
};

/**
 * The page's selection in the report that `root` holds, with the report's text as the page shows it. `root` is the element
 * whose children are the report's blocks. A selection that runs past an end of the report is cut there.
 */
export function selectionIn(root: globalThis.Element, selection: Selection | null): { report: ReportText; range: TextRange } | null {
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const selected = selection.getRangeAt(0);
  if (!selected.intersectsNode(root)) return null;
  const start = root.contains(selected.startContainer)
    ? { node: selected.startContainer as DomNode, offset: selected.startOffset }
    : { node: root as DomNode, offset: 0 };
  const end = root.contains(selected.endContainer)
    ? { node: selected.endContainer as DomNode, offset: selected.endOffset }
    : { node: root as DomNode, offset: root.childNodes.length };
  const walked = walkText<DomNode>(root, readDomNode);
  const range = rangeOfSelection(walked, readDomNode, start, end);
  return range && { report: walked.report, range };
}
