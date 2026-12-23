// The step on the rendered tree that shows private values in place of placeholders. It runs after the marks, so the
// offsets and the marks are those of the report as written.

import type { TreeNode } from './rehype-marks.ts';
import { MARK_NUMBER_CLASS } from './report-text.ts';

/** The value of each placeholder, in the order of `placesOf`; a placeholder without one is shown as written. */
export type ShownValues = readonly (string | null | undefined)[];

const hasClass = (node: TreeNode, name: string): boolean => {
  const classes = node.properties?.className;
  return Array.isArray(classes) && classes.includes(name);
};

/**
 * The spans of the placeholders, each with the nodes from the root down to its parent. They come in the order of the
 * report's text. `placesOf` and the values step both use this, so the nth value goes to the nth place.
 */
export function placeholderSpans(root: TreeNode): { node: TreeNode; above: TreeNode[] }[] {
  const found: { node: TreeNode; above: TreeNode[] }[] = [];
  const visit = (node: TreeNode, above: TreeNode[]) => {
    if (node.properties?.dataPlaceholder) found.push({ node, above });
    else node.children?.forEach((child) => visit(child, [...above, node]));
  };
  visit(root, []);
  return found;
}

// The text nodes of a span, without a comment's number, and whether each one is highlighted.
function textsIn(node: TreeNode, isMarked: boolean): { node: TreeNode; isMarked: boolean }[] {
  if (node.type === 'text') return [{ node, isMarked }];
  if (hasClass(node, MARK_NUMBER_CLASS)) return [];
  return (node.children ?? []).flatMap((child) => textsIn(child, isMarked || child.tagName === 'mark'));
}

// The value is only ever a text node, so nothing in it is read as Markdown or HTML.
function fill(span: TreeNode, value: string): void {
  const texts = textsIn(span, false);
  const placeholder = texts.map(({ node }) => node.value ?? '').join('');
  // A comment may start inside the placeholder, so the value goes into its highlighted part when it has one.
  const holder = texts.find((text) => text.isMarked) ?? texts[0];
  for (const { node } of texts) node.value = node === holder.node ? value : '';
  span.properties = { ...span.properties, className: ['ph-filled'], title: `Your value for ${placeholder}`, dataPlaceholderText: placeholder };
}

// The placeholder stays as written and only looks filled.
function markFilled(span: TreeNode): void {
  span.properties = { ...span.properties, className: ['ph-filled'], title: 'Filled' };
}

interface ValueOptions {
  values: ShownValues;
  /** Keep the placeholders as written and only mark those that have a value. */
  isAsWritten?: boolean;
}

/** Writes each value into the span of its placeholder, or only marks the span as filled. */
export function rehypePlaceholderValues({ values, isAsWritten = false }: ValueOptions) {
  return (tree: TreeNode): void => {
    placeholderSpans(tree).forEach(({ node }, index) => {
      const value = values[index];
      if (!value) return;
      if (isAsWritten) markFilled(node);
      else fill(node, value);
    });
  };
}
