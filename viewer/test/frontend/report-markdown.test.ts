import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportMarkdown, buildOutline } from '#frontend/src/tools/docs-editor/report-markdown.ts';

const render = (content: string) => renderToStaticMarkup(createElement(ReportMarkdown, { content }));
const highlighted = (html: string) => [...html.matchAll(/<span class="ph-empty"[^>]*>(.*?)<\/span>/g)].map((m) => m[1]);

test('a script tag is shown as text and adds no element', () => {
  const html = render('<script>alert(1)</script>\n\nA <b onclick="x()">bold</b> claim <!-- note -->');

  assert.doesNotMatch(html, /<script|<b[ >]/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;!-- note --&gt;/);
});

test('an unsafe link is not active', () => {
  const html = render('[open](javascript:alert(1))');

  assert.doesNotMatch(html, /href|javascript:/);
  assert.match(html, /open/);
});

test('a link opens in a new tab and an address in angle brackets still works', () => {
  const html = render('[site](https://example.com/a) and <https://example.com/b>');

  assert.match(html, /<a href="https:\/\/example.com\/a" target="_blank" rel="noreferrer">site<\/a>/);
  assert.match(html, /<a href="https:\/\/example.com\/b" target="_blank" rel="noreferrer">/);
});

test('a relative link is not active and a mail link is', () => {
  const html = render('[next](other.md) [up](../a.md) [host](//example.com/a) [mail](mailto:jdoe@example.com)');

  assert.equal(html.match(/<span class="report-link-inactive">/g)?.length, 3);
  assert.deepEqual([...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]), ['mailto:jdoe@example.com']);
});

test('a footnote link stays in the same tab', () => {
  const html = render('Note[^1]\n\n[^1]: Text');

  assert.match(html, /href="#user-content-fn-1"/);
  assert.doesNotMatch(html, /target=/);
});

test('an image is named with its address and not loaded', () => {
  const html = render('![Chart](https://example.com/c.png) ![](data:image/png;base64,AAAA)');

  assert.doesNotMatch(html, /<img|<link/);
  assert.match(html, /Image: Chart \(https:\/\/example.com\/c.png\)/);
  assert.match(html, /Image \(data:image\/png;base64,AAAA\)/);
});

test('a placeholder alone on a line is highlighted and the Markdown below it still renders', () => {
  const html = render('<LEAD>\n**Summary**');

  assert.deepEqual(highlighted(html), ['&lt;LEAD&gt;']);
  assert.match(html, /title="Not filled"/);
  assert.match(html, /<strong>Summary<\/strong>/);
});

test('placeholders in sentences, emphasis and headings are highlighted', () => {
  const html = render('## Plan for [TBC]\n\n<DEV_1> finished **the <Q3-IMPORT>** today');

  assert.deepEqual(highlighted(html), ['[TBC]', '&lt;DEV_1&gt;', '&lt;Q3-IMPORT&gt;']);
  assert.match(html, /finished/);
});

test('placeholders in code, in link text and in a link definition are not highlighted', () => {
  const html = render([
    '`<DEV1>` and `[TBC]`',
    '```\n[TBC]\n```',
    '[[TBC]](https://example.com/1) [TBC <LEAD>](https://example.com/2)',
  ].join('\n\n'));
  const defined = render('See [TBC].\n\n[TBC]: https://example.com');

  assert.deepEqual(highlighted(html), []);
  assert.match(html, /<code>&lt;DEV1&gt;<\/code>/);
  assert.deepEqual(highlighted(defined), []);
  assert.match(defined, /<a href="https:\/\/example.com"/);
});

test('a table renders with highlighted cells', () => {
  const html = render('| Item | Owner |\n| --- | --- |\n| Import | <DEV1> |');

  assert.match(html, /<div class="report-table" tabindex="0" role="region" aria-label="Table: Item, Owner"><table>/);
  assert.match(html, /<th>Owner<\/th>/);
  assert.deepEqual(highlighted(html), ['&lt;DEV1&gt;']);
});

test('task lists keep their boxes and a list item may start with [TBC]', () => {
  const html = render('- [x] done\n- [ ] [TBC] open\n- [TBC] unboxed\n  - nested <DEV1>');

  assert.equal(html.match(/type="checkbox"/g)?.length, 2);
  assert.deepEqual(highlighted(html), ['[TBC]', '[TBC]', '&lt;DEV1&gt;']);
});

test('equal headings get different ids that the outline points at', () => {
  const content = '## Notes\n\n### Budget\n\n## Notes';

  const outline = buildOutline(content);
  const ids = [...render(content).matchAll(/<h\d id="([^"]+)"/g)].map((m) => m[1]);

  assert.deepEqual(outline.map((e) => [e.level, e.text]), [[2, 'Notes'], [3, 'Budget'], [2, 'Notes']]);
  assert.deepEqual(outline.map((e) => e.id), ids);
  assert.equal(new Set(ids).size, 3);
});

test('the one top-level heading that opens a report is left out of the outline', () => {
  const content = '# Weekly report\n\n## Status of <TEAM> and `npm test`\n';

  const outline = buildOutline(content);

  assert.deepEqual(outline, [{ id: 'report-heading-2', level: 2, text: 'Status of <TEAM> and npm test' }]);
  assert.match(render(content), /<h3 id="report-heading-2">/);
});

test('top-level headings stay when there are several or one does not open the report', () => {
  const several = buildOutline('# One\n\n# Two');
  const later = buildOutline('Intro\n\n# Title');

  assert.deepEqual(several.map((e) => e.text), ['One', 'Two']);
  assert.deepEqual(later.map((e) => e.text), ['Title']);
});

test('report headings sit one level down, so the page keeps its one level 1 heading', () => {
  const html = render('# A\n\n## B\n\n### C\n\n#### D\n\n##### E\n\n###### F');

  assert.deepEqual([...html.matchAll(/<(h\d) id=/g)].map((m) => m[1]), ['h2', 'h3', 'h4', 'h5', 'h6', 'h6']);
});

test('a code block can be reached with the keyboard', () => {
  const html = render('```\nlong line\n```');

  assert.match(html, /<pre tabindex="0" role="region" aria-label="Code block"><code>/);
});
