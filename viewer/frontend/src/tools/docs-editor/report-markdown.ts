// A .ts file that uses createElement, so the tests can import it: Node cannot run .tsx.
import { createElement } from 'react';
import type { ComponentPropsWithoutRef, ReactElement } from 'react';
import Markdown, { defaultUrlTransform } from 'react-markdown';
import type { Components, ExtraProps, UrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { remarkHeadingIds, remarkHtmlAsText, remarkPlaceholders } from './remark-plugins.ts';
import type { OutlineEntry } from './remark-plugins.ts';

export type { OutlineEntry };

const PARSER_PLUGINS = [remarkHtmlAsText, remarkGfm, remarkPlaceholders];

// The only addresses a report's link follows. A relative address, such as another report's name, would open Not Found.
const ACTIVE_ADDRESS = /^(https?:|mailto:|#)/i;

type HastElement = NonNullable<ExtraProps['node']>;
type HastNode = HastElement['children'][number];

function textOf(node: HastNode): string {
  if (node.type === 'text') return node.value;
  return node.type === 'element' ? node.children.map(textOf).join('') : '';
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

const components: Components = {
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

/** A report's Markdown as React elements, safe to show: no HTML, no images and no address that runs code. */
export function ReportMarkdown({ content }: { content: string }): ReactElement {
  return createElement(Markdown, { remarkPlugins: [...PARSER_PLUGINS, remarkHeadingIds], components, urlTransform }, content);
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
