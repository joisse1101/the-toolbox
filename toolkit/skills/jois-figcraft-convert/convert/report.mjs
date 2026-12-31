// The report beside the converted file: each screen with its result, the counts and what was not carried over.

import { pageLines } from './canvas-pages.mjs';
import { systemLines } from './ds-report.mjs';
import { linkLines } from './link-report.mjs';

export const RESULTS = ['good', 'poor', 'not checked'];

const list = (items) => [...new Set(items)].sort().join(', ');

// `screens` is [{ name, result, reasons, notes, layers, auto, fixed, dropped, missing }]; `unlinked` the links with no target.
export function reportText({ screens, unlinked = [], fonts = [], written, system, pages, added = 0 }) {
  const count = (key) => screens.reduce((total, screen) => total + (screen[key] ?? 0), 0);
  const lines = ['# Conversion report', ''];
  lines.push(`Screens: ${screens.length} (${RESULTS.map((r) => `${screens.filter((s) => s.result === r).length} ${r}`).join(', ')})`);
  lines.push(`Layers: ${count('layers')}`);
  lines.push(`Automatic layouts: ${count('auto')}`);
  lines.push(`Fixed layouts: ${count('fixed')}`);
  if (!written) lines.push('No file was written.');
  if (system) lines.push(...systemLines(system));
  if (pages) lines.push(...pageLines(pages));
  if (system && screens.some((screen) => screen.uses)) lines.push(...linkLines(screens, added));
  lines.push('', '## Screens', '');
  for (const { name, result, reasons = [], notes = [] } of screens) {
    lines.push(`- ${name}: ${result}${reasons.length ? ` - ${reasons.join('; ')}` : ''}`);
    if (notes.length) lines.push(`  - looks different, which does not count: ${list(notes)}`);
  }
  const dropped = screens.flatMap(({ name, dropped: items = [] }) => items.map((item) => `${name}: ${item}`));
  const missing = [...fonts, ...screens.flatMap((s) => s.missing ?? [])];
  lines.push('', '## Not carried over', '');
  for (const item of dropped) lines.push(`- ${item}`);
  for (const link of unlinked) lines.push(`- link without a target in the file: ${link}`);
  if (missing.length) lines.push(`- fonts that are not on this computer: ${list(missing)}`);
  if (lines.at(-1) === '') lines.push('Nothing.');
  return `${lines.join('\n')}\n`;
}
