import { findPlaceholders } from '#shared/docs/placeholders.ts';
import type { Placeholder } from '#shared/docs/placeholders.ts';

// The parts of the Markdown syntax tree these plugins read and write, typed here so the tool needs no tree packages.
interface MarkdownNode {
  type: string;
  value?: string;
  alt?: string | null;
  depth?: number;
  children?: MarkdownNode[];
  data?: { hName?: string; hProperties?: Record<string, string | string[]> };
}

export interface OutlineEntry {
  /** The id of the rendered heading element. */
  id: string;
  /** 1 to 6. */
  level: number;
  text: string;
}

interface ParserHost {
  data(): object;
}

/**
 * Switches off both HTML rules of the parser, so all HTML arrives as ordinary text. A renderer that only skips HTML would
 * drop `<DEV1>`, and a tag alone on a line would swallow the Markdown below it.
 */
export function remarkHtmlAsText(this: ParserHost): void {
  // The parser's own type for this field lives in a package the tool does not depend on directly.
  const data = this.data() as { micromarkExtensions?: unknown[] };
  data.micromarkExtensions = [...(data.micromarkExtensions ?? []), { disable: { null: ['htmlFlow', 'htmlText'] } }];
}

// Text inside these is a link, so a placeholder there does not count. Code and images hold no text nodes.
const LINK_TYPES = new Set(['link', 'linkReference']);

function placeholderNode({ text, kind }: Placeholder): MarkdownNode {
  return {
    type: 'placeholder',
    data: { hName: 'span', hProperties: { className: ['ph-empty'], title: 'Not filled', dataPlaceholder: kind } },
    children: [{ type: 'text', value: text }],
  };
}

function splitText(node: MarkdownNode): MarkdownNode[] {
  const value = node.value ?? '';
  const parts: MarkdownNode[] = [];
  let end = 0;
  for (const placeholder of findPlaceholders(value)) {
    if (placeholder.index > end) parts.push({ type: 'text', value: value.slice(end, placeholder.index) });
    parts.push(placeholderNode(placeholder));
    end = placeholder.index + placeholder.text.length;
  }
  if (end === 0) return [node];
  if (end < value.length) parts.push({ type: 'text', value: value.slice(end) });
  return parts;
}

function markIn(node: MarkdownNode): void {
  if (!node.children || LINK_TYPES.has(node.type)) return;
  node.children = node.children.flatMap((child) => {
    if (child.type === 'text') return splitText(child);
    markIn(child);
    return [child];
  });
}

/** Wraps each placeholder that is neither code nor link text in a highlighted span. */
export function remarkPlaceholders() {
  return markIn;
}

// Prefixed so that a heading id cannot collide with another id on the page.
const HEADING_ID_PREFIX = 'report-heading-';

function plainText(node: MarkdownNode): string {
  if (node.type === 'break') return ' ';
  if (node.children) return node.children.map(plainText).join('');
  return node.value ?? node.alt ?? '';
}

// Definitions and footnote texts do not appear where they are written.
const UNPLACED_TYPES = new Set(['definition', 'footnoteDefinition']);

function headingsIn(node: MarkdownNode): MarkdownNode[] {
  if (node.type === 'heading') return [node];
  if (UNPLACED_TYPES.has(node.type)) return [];
  return (node.children ?? []).flatMap(headingsIn);
}

/** The single level 1 heading that opens the report, if it has one. */
function titleOf(root: MarkdownNode, headings: MarkdownNode[]): MarkdownNode | undefined {
  const opening = (root.children ?? []).find((node) => !UNPLACED_TYPES.has(node.type));
  const topLevel = headings.filter((heading) => heading.depth === 1);
  return topLevel.length === 1 && topLevel[0] === opening ? opening : undefined;
}

/** Gives every heading a unique id and reports the outline that points at those ids. */
export function remarkHeadingIds(onOutline?: (outline: OutlineEntry[]) => void) {
  return (root: MarkdownNode): void => {
    const headings = headingsIn(root);
    const entries = headings.map((heading, position) => {
      const id = `${HEADING_ID_PREFIX}${position + 1}`;
      heading.data = { ...heading.data, hProperties: { ...heading.data?.hProperties, id } };
      return { id, level: heading.depth ?? 1, text: plainText(heading).replace(/\s+/g, ' ').trim() };
    });
    const title = titleOf(root, headings);
    onOutline?.(entries.filter((_, position) => headings[position] !== title));
  };
}
