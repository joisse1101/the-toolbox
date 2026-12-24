// A .ts file that uses createElement, so the tests can import it: Node cannot run .tsx.
import { createContext, createElement, memo, useContext } from 'react';
import type { ComponentPropsWithoutRef, MouseEvent, ReactElement, Ref } from 'react';
import Markdown, { defaultUrlTransform } from 'react-markdown';
import type { Components, ExtraProps, Options, UrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ReportText } from '#shared/docs/find-quote.ts';
import { readTreeNode, rehypeReportMarks } from './rehype-marks.ts';
import type { ReportMark, TreeNode } from './rehype-marks.ts';
import { rehypePlaceholderValues } from './rehype-values.ts';
import type { ShownValues } from './rehype-values.ts';
import { remarkHeadingIds, remarkHtmlAsText, remarkPlaceholders } from './remark-plugins.ts';
import type { OutlineEntry } from './remark-plugins.ts';
import { MARK_NUMBER_CLASS, walkText } from './report-text.ts';

export type { OutlineEntry, ReportMark, ShownValues };

const PARSER_PLUGINS = [remarkHtmlAsText, remarkGfm, remarkPlaceholders];

// The only addresses a report's link follows. A relative address, such as another report's name, would open Not Found.
const ACTIVE_ADDRESS = /^(https?:|mailto:|#)/i;

type HastElement = NonNullable<ExtraProps['node']>;
type HastNode = HastElement['children'][number];

function textOf(node: HastNode): string {
  if (node.type === 'text') return node.value;
  if (node.type !== 'element' || (node.tagName === 'button' && String(node.properties.className) === MARK_NUMBER_CLASS)) return '';
  return node.children.map(textOf).join('');
}

function headerCells(node: HastNode): HastNode[] {
  if (node.type !== 'element') return [];
  return node.tagName === 'th' ? [node] : node.children.flatMap(headerCells);
}

// A table is named after its first column headings, so that several tables can be told apart.
const NAMED_COLUMNS = 3;
function tableName(table: HastElement | undefined): string {
  const headings = (table ? headerCells(table) : []).map((cell) => textOf(cell).trim()).filter(Boolean);
  return headings.length ? `Table: ${headings.slice(0, NAMED_COLUMNS).join(', ')}` : 'Table';
}

// What a box that scrolls sideways needs, so that the keyboard can reach and scroll it.
const scrollBox = (name: string) => ({ tabIndex: 0, role: 'region', 'aria-label': name });

// The page has its own level 1 heading, so a report's headings sit one level down.
function headingAs(tag: 'h2' | 'h3' | 'h4' | 'h5' | 'h6') {
  return function Heading({ children, ...props }: ComponentPropsWithoutRef<'h2'> & ExtraProps) {
    delete props.node;
    return createElement(tag, props, children);
  };
}

interface MarkHandlers {
  marks?: readonly ReportMark[];
  currentId?: string | null;
  onComment?: (id: string) => void;
  slotRef?: Ref<HTMLDivElement>;
}

// The components below are defined once, so that a new render keeps their elements. They get the callbacks from here.
const MarkContext = createContext<MarkHandlers>({});

type MarkProps = ComponentPropsWithoutRef<'mark'> & ExtraProps & { 'data-comments'?: string };

// A click on highlighted text chooses its comment. Under several comments, each click takes the next one.
function Mark({ children, ...props }: MarkProps) {
  const { marks, currentId, onComment } = useContext(MarkContext);
  delete props.node;
  const onClick = (event: MouseEvent<HTMLElement>) => {
    // A click that ends a selection chooses nothing, and the number inside has its own handler.
    if (!window.getSelection()?.isCollapsed || (event.target as HTMLElement).closest('button')) return;
    const ids = (props['data-comments'] ?? '').split(' ').filter((id) => marks?.some((mark) => mark.id === id && mark.number !== undefined));
    if (ids.length) onComment?.(ids[(ids.indexOf(currentId ?? '') + 1) % ids.length]);
  };
  return createElement('mark', { ...props, onClick }, children);
}

function NumberButton({ children, ...props }: ComponentPropsWithoutRef<'button'> & ExtraProps & { 'data-comment'?: string }) {
  const { onComment } = useContext(MarkContext);
  delete props.node;
  const id = props['data-comment'];
  return createElement('button', { ...props, onClick: () => id && onComment?.(id) }, children);
}

// The only div in a report's tree is the place of the comment box.
function Slot(props: ComponentPropsWithoutRef<'div'> & ExtraProps) {
  const { slotRef } = useContext(MarkContext);
  return createElement('div', { className: props.className, ref: slotRef });
}

const components: Components = {
  mark: Mark,
  button: NumberButton,
  div: Slot,
  h1: headingAs('h2'),
  h2: headingAs('h3'),
  h3: headingAs('h4'),
  h4: headingAs('h5'),
  h5: headingAs('h6'),
  h6: headingAs('h6'),
  table({ node, children, ...props }) {
    return createElement('div', { className: 'report-table', ...scrollBox(tableName(node)) }, createElement('table', props, children));
  },
  pre({ children, ...props }) {
    delete props.node;
    return createElement('pre', { ...props, ...scrollBox('Code block') }, children);
  },
  a({ href, children, ...props }) {
    // The syntax tree node react-markdown passes along is not an attribute.
    delete props.node;
    // An address that could run code arrives empty.
    if (!href || !ACTIVE_ADDRESS.test(href)) return createElement('span', { className: 'report-link-inactive' }, children);
    // Footnote and heading links stay in this tab.
    if (href.startsWith('#')) return createElement('a', { ...props, href }, children);
    return createElement('a', { ...props, href, target: '_blank', rel: 'noreferrer' }, children);
  },
  // Text only: an <img> would send a request to the address.
  img({ alt, src }) {
    const description = alt ? `: ${alt}` : '';
    const address = typeof src === 'string' && src ? ` (${src})` : '';
    return createElement('span', { className: 'report-image' }, `Image${description}${address}`);
  },
};

// An image address is only shown as text, so it is kept as written.
const urlTransform: UrlTransform = (url, key) => (key === 'src' ? url : defaultUrlTransform(url));

export interface ReportMarkdownProps {
  content: string;
  /**
   * The text to highlight, as offsets in `buildReportText(content)`. A mark without a number is the text being commented
   * on: it also adds an empty `div.report-slot` below its block (below the table when it ends in one), for the comment
   * box. Show the box there with `createPortal` into the element of `useSlotHost`, which `slotRef` keeps in the slot, so
   * that the box's state stays when the report renders again or the slot moves.
   */
  marks?: readonly ReportMark[];
  currentId?: string | null;
  /** The user chose a comment in the report. */
  onComment?: (id: string) => void;
  slotRef?: Ref<HTMLDivElement>;
  /** The private values, in the order of `placesOf(content)`. Left out, every placeholder shows as unfilled. */
  values?: ShownValues;
  /** Show the placeholders as written, and only mark those that have a value. */
  isAsWritten?: boolean;
}

/**
 * A report's Markdown as React elements, safe to show: no HTML, no images and no address that runs code. It renders again
 * only when a prop changes, so pass `marks`, `values`, `onComment`
 * and `slotRef` that stay the same object between renders.
 */
export const ReportMarkdown = memo(function ReportMarkdown({ content, marks, currentId, onComment, slotRef, values, isAsWritten }: ReportMarkdownProps): ReactElement {
  const rehypePlugins: NonNullable<Options['rehypePlugins']> = [];
  if (marks?.length) rehypePlugins.push([rehypeReportMarks, { marks, currentId }]);
  // Last, so that the marks are placed on the report as written.
  if (values?.some(Boolean)) rehypePlugins.push([rehypePlaceholderValues, { values, isAsWritten }]);
  const markdown = createElement(Markdown, {
    remarkPlugins: [...PARSER_PLUGINS, remarkHeadingIds],
    rehypePlugins,
    components,
    urlTransform,
  }, content);
  return createElement(MarkContext.Provider, { value: { marks, currentId, onComment, slotRef } }, markdown);
});

/** The rendered tree of a report without marks or values, and its outline. */
export function readReportTree(content: string): { tree: TreeNode; outline: OutlineEntry[] } {
  let tree: TreeNode = { type: 'root', children: [] };
  let outline: OutlineEntry[] = [];
  const collectOutline = (entries: OutlineEntry[]): void => {
    outline = entries;
  };
  const collectTree = () => (root: TreeNode): void => {
    tree = root;
  };
  // Markdown uses no hooks, so calling it runs the same pipeline as rendering.
  Markdown({ children: content, remarkPlugins: [...PARSER_PLUGINS, [remarkHeadingIds, collectOutline]], rehypePlugins: [collectTree] });
  return { tree, outline };
}

/** The text of a report as `ReportMarkdown` shows it, for `findQuote`. A shown value reads as its placeholder. */
export function buildReportText(content: string): ReportText {
  return walkText(readReportTree(content).tree, readTreeNode).report;
}

/** The headings of a report, without its title, with the ids that `ReportMarkdown` gives them. */
export function buildOutline(content: string): OutlineEntry[] {
  let outline: OutlineEntry[] = [];
  const collect = (entries: OutlineEntry[]): void => {
    outline = entries;
  };
  // Markdown uses no hooks, so calling it runs the same pipeline as rendering and the ids cannot differ.
  Markdown({ children: content, remarkPlugins: [...PARSER_PLUGINS, [remarkHeadingIds, collect]] });
  return outline;
}
