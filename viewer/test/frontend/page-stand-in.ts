// Stands in for the page in the tests of the Document editor: there is no DOM here.

import { walkText, readDomNode } from '#frontend/src/tools/docs-editor/report-text.ts';
import type { DomNode } from '#frontend/src/tools/docs-editor/report-text.ts';

// Reads the markup React writes into plain objects shaped like DOM nodes.
export function domOf(html: string): DomNode {
  const decode = (text: string) => text.replace(/&(lt|gt|amp|quot|#x27);/g, (_, name: string) => ({ lt: '<', gt: '>', amp: '&', quot: '"', '#x27': "'" })[name] ?? '');
  const element = (name: string, attributes: Record<string, string>) =>
    ({ nodeType: 1, nodeName: name.toUpperCase(), nodeValue: null, childNodes: [] as DomNode[], getAttribute: (key: string) => attributes[key] ?? null });
  const root = element('article', {});
  const open = [root];
  for (const [token, closing, name, rest, text] of html.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/g)) {
    const parent = open[open.length - 1];
    if (text !== undefined) parent.childNodes.push({ nodeType: 3, nodeName: '#text', nodeValue: decode(text), childNodes: [] });
    else if (closing) open.pop();
    else {
      const child = element(name, Object.fromEntries([...rest.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], decode(m[2])])));
      parent.childNodes.push(child);
      if (!token.endsWith('/>') && !['br', 'hr', 'input', 'img'].includes(name)) open.push(child);
    }
  }
  return root;
}

export const domText = (html: string) => walkText(domOf(html), readDomNode);
