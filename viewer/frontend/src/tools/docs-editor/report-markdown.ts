// A .ts file that uses createElement, so the tests can import it: Node cannot run .tsx.
import { createElement } from 'react';
import type { ReactElement } from 'react';
import Markdown, { defaultUrlTransform } from 'react-markdown';
import type { Components, UrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { remarkHeadingIds, remarkHtmlAsText, remarkPlaceholders } from './remark-plugins.ts';
import type { OutlineEntry } from './remark-plugins.ts';

export type { OutlineEntry };

const PARSER_PLUGINS = [remarkHtmlAsText, remarkGfm, remarkPlaceholders];

// The only addresses a report's link follows. A relative address, such as another report's name, would open Not Found.
const ACTIVE_ADDRESS = /^(https?:|mailto:|#)/i;

const components: Components = {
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
