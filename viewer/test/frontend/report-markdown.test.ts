import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { findQuote } from '#shared/docs/find-quote.ts';
import { placeComments, quoteOf } from '#frontend/src/tools/docs-editor/comment-marks.ts';
import { ReportMarkdown, buildOutline, buildReportText } from '#frontend/src/tools/docs-editor/report-markdown.ts';
import type { ReportMark, ShownValues } from '#frontend/src/tools/docs-editor/report-markdown.ts';
import { placesOf } from '#frontend/src/tools/docs-editor/report-places.ts';
import { positionsIn, rangeOfSelection, readDomNode, walkText } from '#frontend/src/tools/docs-editor/report-text.ts';
import type { DomNode } from '#frontend/src/tools/docs-editor/report-text.ts';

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

// ---- Highlights ----

const marked = (content: string, marks: ReportMark[], currentId?: string) =>
  renderToStaticMarkup(createElement(ReportMarkdown, { content, marks, currentId }));

// The range of the `nth` place of `quote` in the report's text.
function rangeOf(content: string, quote: string, nth = 0) {
  const { text } = buildReportText(content);
  let start = text.indexOf(quote);
  for (let i = 0; i < nth; i++) start = text.indexOf(quote, start + 1);
  assert.ok(start >= 0, `${quote} is not in ${JSON.stringify(text)}`);
  return { start, end: start + quote.length };
}

const markOf = (content: string, quote: string, number?: number, id = `c${number ?? 'draft'}`): ReportMark =>
  ({ ...rangeOf(content, quote), id, number });

const piecesOf = (html: string) => [...html.matchAll(/<mark [^>]*>(.*?)<\/mark>/g)].map((m) => m[1].replace(/<button.*?<\/button>/g, ''));
const button = (number: number) => `<button type="button" class="report-mark-number" aria-label="Comment ${number}" data-comment="c${number}">${number}</button>`;

// Reads the markup React writes into plain objects shaped like DOM nodes, which stand in for the page here.
function domOf(html: string): DomNode {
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

const domText = (html: string) => walkText(domOf(html), readDomNode);

const REPORT = [
  '# Weekly report',
  'The portal **now** *supports* faster search.\nSecond line  \nthird.',
  '- <LEAD> held two demos.\n- Prepared a sheet.\n  - nested point',
  '- loose one\n\n- loose two',
  '- [x] done task',
  '| Item | Owner |\n| --- | --- |\n| Import | <DEV1> |\n| Search | Completed |',
  '> A quote with `code` and a [link](https://example.com) and ![Chart](c.png) after.',
  '```\nfirst\n  second\n```',
  'A note[^1]',
  '[^1]: The note.',
].join('\n\n');

test('with no range the output is as before', () => {
  assert.equal(marked(REPORT, []), render(REPORT));
});

test('the page and the rendered tree give the same text, with and without highlights', () => {
  const report = buildReportText(REPORT);
  const marks = [
    markOf(REPORT, 'now supports faster', 1),
    markOf(REPORT, 'two demos.\nPrepared', 2),
    markOf(REPORT, 'supports', 3),
    markOf(REPORT, 'Owner\nImport', 4),
    markOf(REPORT, 'a link and', 5),
    markOf(REPORT, 'loose', undefined),
  ];

  assert.match(report.text, /^Weekly report\nThe portal now supports faster search\./);
  assert.match(report.text, /\nItem\nOwner\nImport\n<DEV1>\nSearch\nCompleted\n/);
  assert.match(report.text, /and  after\./);
  assert.deepEqual(domText(render(REPORT)).report, report);
  assert.deepEqual(domText(marked(REPORT, marks, 'c2')).report, report);
  assert.equal(report.headings[0].text, 'Weekly report');
  for (const { index, text } of report.headings) assert.equal(report.text.slice(index, index + text.length), text);
});

test('a range inside one text is one mark with its number', () => {
  const content = 'The portal now supports faster search.';

  const html = marked(content, [markOf(content, 'supports faster', 3)]);

  assert.equal(html, `<p>The portal now <mark class="report-mark" data-comments="c3">supports faster${button(3)}</mark> search.</p>`);
});

test('a range over a placeholder marks its pieces and keeps the placeholder', () => {
  const content = 'Then <LEAD> held two demos.';

  const html = marked(content, [markOf(content, 'Then <LEAD> held', 1)]);

  assert.deepEqual(piecesOf(html), ['Then ', '&lt;LEAD&gt;', ' held']);
  assert.match(html, /<span class="ph-empty" title="Not filled" data-placeholder="named"><mark/);
  assert.equal(html.match(/<button/g)?.length, 1);
});

test('a range over two list items marks both and no white space between them', () => {
  const content = '- First item\n- Second item';

  const html = marked(content, [markOf(content, 'item\nSecond', 1)]);

  assert.equal(html, `<ul>\n<li>First <mark class="report-mark" data-comments="c1">item</mark></li>\n<li><mark class="report-mark" data-comments="c1">Second${button(1)}</mark> item</li>\n</ul>`);
});

test('a range in a table marks only the cells', () => {
  const content = '| Item | Status |\n| --- | --- |\n| Import | Completed |';

  const html = marked(content, [markOf(content, 'Status\nImport\nCompleted', 2)]);

  assert.deepEqual(piecesOf(html), ['Status', 'Import', 'Completed']);
  assert.doesNotMatch(html, /<(table|thead|tbody|tr)>\s*<mark/);
  assert.match(html, /aria-label="Table: Item, Status"/);
  assert.match(html, /<td><mark[^>]*>Completed<button/);
});

test('two overlapping comments are both named where they overlap, and the current one is marked', () => {
  const content = 'one two three four';

  const html = marked(content, [markOf(content, 'one two three', 1), markOf(content, 'two three four', 2)], 'c2');

  assert.equal(
    html,
    '<p><mark class="report-mark" data-comments="c1">one </mark>'
    + `<mark class="report-mark report-mark-current" data-comments="c1 c2">two three${button(1)}</mark>`
    + `<mark class="report-mark report-mark-current" data-comments="c2"> four${button(2)}</mark></p>`,
  );
});

test('an image beside a range stays outside it', () => {
  const content = 'See ![Chart](c.png) the totals.';

  const html = marked(content, [markOf(content, 'the totals', 1)]);

  assert.match(html, /<span class="report-image">Image: Chart \(c.png\)<\/span> <mark[^>]*>the totals<button/);
});

test('a number stands after a link, not inside it', () => {
  const content = 'A [site](https://example.com) here.';

  const html = marked(content, [markOf(content, 'site', 1)]);

  assert.match(html, /<mark[^>]*>site<\/mark><\/a><button/);
});

test('the text being commented on has no number and gets the place of the comment box below its block', () => {
  const slot = '<div class="report-slot"></div>';
  const paragraph = 'First.\n\nSecond.';
  const list = '- outer\n  - inner\n- next';
  const table = '| A |\n| --- |\n| cell |\n\nAfter.';

  const html = marked(paragraph, [markOf(paragraph, 'First', undefined)]);

  assert.equal(html, `<p><mark class="report-mark report-mark-draft" data-comments="cdraft">First</mark>.</p>${slot}\n<p>Second.</p>`);
  assert.match(marked(list, [markOf(list, 'outer', undefined)]), /outer<\/mark>\n<div class="report-slot"><\/div><ul>/);
  assert.match(marked(list, [markOf(list, 'next', undefined)]), /next<\/mark><div class="report-slot"><\/div><\/li>/);
  assert.match(marked(table, [markOf(table, 'cell', undefined)]), /<\/table><\/div><div class="report-slot"><\/div>/);
  assert.deepEqual(domText(marked(list, [markOf(list, 'outer', undefined)])).report, buildReportText(list));
});

test('a selection on the page maps to a range, also over marks and numbers', () => {
  const content = '- <LEAD> held two demos.\n- Prepared a sheet.';
  const root = domOf(marked(content, [markOf(content, 'held two', 1)]));
  const walked = walkText(root, readDomNode);
  const nodes = [...walked.spans.keys()];
  const textNode = (value: string) => nodes.find((node) => node.nodeValue === value) as DomNode;
  const select = (anchor: DomNode, from: number, focus: DomNode, to: number) => {
    const range = rangeOfSelection(walked, readDomNode, { node: anchor, offset: from }, { node: focus, offset: to });
    return range && walked.report.text.slice(range.start, range.end);
  };

  assert.equal(select(textNode('held two'), 5, textNode('Prepared a sheet.'), 8), 'two demos.\nPrepared');
  assert.equal(select(textNode('Prepared a sheet.'), 8, textNode('held two'), 5), 'two demos.\nPrepared');
  assert.equal(select(root, 0, root, root.childNodes.length), walked.report.text);
  // The number after the highlight is not part of the text.
  assert.equal(select(textNode('1'), 0, textNode(' demos.'), 6), 'demos');
  assert.equal(select(textNode(' demos.'), 0, textNode(' demos.'), 1), null);
  assert.equal(select(textNode('held two'), 0, { nodeType: 3, nodeName: '#text', nodeValue: 'x', childNodes: [] }, 1), null);
});

test('a new comment stores its quote and place, which finds the same text again', () => {
  const content = '## Status\n\n<LEAD> held two demos for the teams.';
  const report = buildReportText(content);
  const range = rangeOf(content, '<LEAD> held');

  const stored = quoteOf(report, range);

  assert.deepEqual(stored, { quote: '<LEAD> held', heading: 'Status', before: 'Status\n', after: ' two demos for the teams.' });
  assert.deepEqual(findQuote(report, { ...stored, replies: [] }), range);
});

test('comments are placed by their quote, and a comment whose text is gone is listed as lost', () => {
  const report = buildReportText('The import is done.');
  const comment = (id: string, quote: string) => ({
    id, report: 'a.md', number: 1, quote, heading: '', before: 'The ', after: ' is done.', text: 't', status: 'open' as const,
    revision: 1, createdAt: '', updatedAt: '', replies: [],
  });

  const { marks, lost } = placeComments(report, [comment('a', 'import'), comment('b', 'export')]);

  assert.deepEqual(marks, [{ start: 4, end: 10, id: 'a', number: 1 }]);
  assert.deepEqual(lost, ['b']);
});

// ---- Shown values ----

const FILLED = [
  '# Weekly report',
  '<LEAD> held two demos.',
  '- Owner <DEV1>\n  - backup [TBC]',
  '| Item | Owner |\n| --- | --- |\n| Import | <DEV1> |\n| Cost | [TBC] |',
  'A note[^1] on **<LEAD>**.',
  '[^1]: Ask <LEAD>.',
].join('\n\n');

const NAMES: Record<string, string> = { '<LEAD>': 'carol', '<DEV1>': 'alice' };
const valuesOf = (content: string) => placesOf(content).map((place) => NAMES[place.text] ?? null);

const shown = (content: string, values: ShownValues = valuesOf(content), marks: ReportMark[] = []) =>
  renderToStaticMarkup(createElement(ReportMarkdown, { content, values, marks }));

const filled = (html: string) => [...html.matchAll(/<span class="ph-filled"[^>]*>(.*?)<\/span>/g)].map((m) => m[1].replace(/<button.*?<\/button>|<[^>]+>/g, ''));

// The quote that a selection between two points of the page gives; a point is a text of the page and an offset in it.
function selector(html: string) {
  const root = domOf(html);
  const walked = walkText(root, readDomNode);
  const textNode = (value: string) => {
    const found = [...walked.spans.keys()].find((node) => node.nodeValue === value);
    assert.ok(found, `no text ${value}`);
    return found;
  };
  return (anchor: string, from: number, focus: string, to: number) => {
    const range = rangeOfSelection(walked, readDomNode, { node: textNode(anchor), offset: from }, { node: textNode(focus), offset: to });
    return range && walked.report.text.slice(range.start, range.end);
  };
}

test('a filled placeholder shows its value and names its placeholder, and an unfilled one shows as written', () => {
  const html = shown(FILLED);

  assert.deepEqual(filled(html), ['carol', 'alice', 'alice', 'carol', 'carol']);
  assert.deepEqual(highlighted(html), ['[TBC]', '[TBC]']);
  assert.match(html, /<span class="ph-filled" title="Your value for &lt;LEAD&gt;" data-placeholder="named" data-placeholder-text="&lt;LEAD&gt;">carol<\/span>/);
});

test('without a value for any place the output is as before', () => {
  assert.equal(shown(FILLED, placesOf(FILLED).map(() => null)), render(FILLED));
  assert.equal(shown(FILLED, []), render(FILLED));
});

test('a value with markup is shown as typed', () => {
  const html = shown('By <LEAD>.', ['<b>**x**</b> [y](https://example.com)']);

  assert.deepEqual([...html.matchAll(/<(\w+)/g)].map((m) => m[1]), ['p', 'span']);
  assert.match(html, />&lt;b&gt;\*\*x\*\*&lt;\/b&gt; \[y\]\(https:\/\/example.com\)<\/span>/);
});

test('a mark over a filled place and over part of one keeps its highlight and its number', () => {
  const content = 'Then <LEAD> held two demos.';

  const whole = shown(content, ['carol'], [markOf(content, '<LEAD> held', 1)]);
  const end = shown(content, ['carol'], [markOf(content, 'EAD> held', 1)]);
  const start = shown(content, ['carol'], [markOf(content, 'Then <LE', 1)]);

  assert.ok(whole.includes(`data-placeholder-text="&lt;LEAD&gt;"><mark class="report-mark" data-comments="c1">carol</mark></span>`));
  assert.ok(end.includes(`<mark class="report-mark" data-comments="c1">carol</mark></span><mark class="report-mark" data-comments="c1"> held${button(1)}</mark>`));
  assert.ok(start.includes(`<mark class="report-mark" data-comments="c1">carol${button(1)}</mark></span>`));
});

test('the offsets are the same with and without values, on the tree and on the page', () => {
  const report = buildReportText(FILLED);
  const marks = [
    markOf(FILLED, '<LEAD> held', 1),
    markOf(FILLED, 'two demos.\nOwner <DE', 2),
    markOf(FILLED, 'demos', 3),
    markOf(FILLED, 'Import\n<DEV1>\nCost', 4),
    markOf(FILLED, 'Ask <LEAD>', 5),
    markOf(FILLED, 'held two', 6),
    markOf(FILLED, 'backup', undefined),
  ];
  const plain = domText(marked(FILLED, marks));
  const withValues = domText(shown(FILLED, valuesOf(FILLED), marks));

  assert.deepEqual(plain.report, report);
  assert.deepEqual(withValues.report, report);
  assert.deepEqual(domText(shown(FILLED)).report, report);
  const coveredBy = (walked: typeof plain, mark: ReportMark) => positionsIn(walked, mark).map(({ node, from, to }) => {
    const start = walked.spans.get(node)?.start ?? 0;
    return report.text.slice(start + from, start + to);
  }).join('');
  for (const mark of marks) assert.equal(coveredBy(withValues, mark), coveredBy(plain, mark));
});

test('a selection that starts or ends inside a value takes in the whole placeholder', () => {
  const select = selector(shown('Then <LEAD> held two demos.', ['carol']));

  assert.equal(select('carol', 1, 'carol', 3), '<LEAD>');
  assert.equal(select('carol', 3, 'carol', 1), '<LEAD>');
  assert.equal(select('carol', 2, ' held two demos.', 5), '<LEAD> held');
  assert.equal(select(' held two demos.', 5, 'carol', 2), '<LEAD> held');
  assert.equal(select('Then ', 0, 'carol', 2), 'Then <LEAD>');
});

test('a selection that only touches a value does not take it in', () => {
  const select = selector(shown('Then <LEAD> held two demos.', ['carol']));

  assert.equal(select('Then ', 0, 'carol', 0), 'Then');
  assert.equal(select('carol', 5, ' held two demos.', 5), 'held');
});

test('a selection inside the marked part of a value takes in the whole placeholder', () => {
  const content = 'Then <LEAD> held two demos.';
  const select = selector(shown(content, ['carol'], [markOf(content, '<LEAD> held', 1)]));

  assert.equal(select('carol', 1, 'carol', 2), '<LEAD>');
  assert.equal(select('carol', 4, '1', 1), '<LEAD> held');
});

test('a comment made on a shown value stores the placeholder', () => {
  const content = '<LEAD> held two demos.';
  const report = buildReportText(content);
  const root = domOf(shown(content, ['carol']));
  const walked = walkText(root, readDomNode);
  const paragraph = root.childNodes[0];

  const range = rangeOfSelection(walked, readDomNode, { node: paragraph, offset: 0 }, { node: paragraph, offset: 2 });

  assert.ok(range);
  assert.equal(quoteOf(walked.report, range).quote, '<LEAD> held two demos.');
  assert.deepEqual(walked.report, report);
});
