import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { Document as XmlDomDocument } from '@xmldom/xmldom';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fillWord, WordFileError } from '#frontend/src/tools/docs-editor/fill-word.ts';
import type { FillResult } from '#frontend/src/tools/docs-editor/fill-word.ts';
import { placesOf } from '#frontend/src/tools/docs-editor/report-places.ts';
import { wordPlacesOf } from '#frontend/src/tools/docs-editor/report-words.ts';

const xml = {
  parse: (text: string): XmlDomDocument => new DOMParser({ onError: () => {} }).parseFromString(text, 'application/xml'),
  serialize: (document: XmlDomDocument): string => new XMLSerializer().serializeToString(document),
};

const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';
const NAMESPACES = [
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"',
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
  'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"',
].join(' ');

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const run = (text: string, properties = '') => `<w:r>${properties && `<w:rPr>${properties}</w:rPr>`}<w:t xml:space="preserve">${escaped(text)}</w:t></w:r>`;
const styled = (text: string, style: string) => run(text, `<w:rStyle w:val="${style}" />`);
const paragraph = (inner: string, style = '') => `<w:p>${style && `<w:pPr><w:pStyle w:val="${style}" /></w:pPr>`}${inner}</w:p>`;
const plain = (text: string) => paragraph(run(text));
const documentXml = (body: string) => `${DECLARATION}\n<w:document ${NAMESPACES}><w:body>${body}</w:body></w:document>`;
const footnotesXml = (body: string) => `${DECLARATION}\n<w:footnotes ${NAMESPACES}><w:footnote w:id="1">${body}</w:footnote></w:footnotes>`;

function wordFile(body: string, footnotes?: string): Uint8Array {
  return zipSync({
    '[Content_Types].xml': strToU8('<Types />'),
    'word/document.xml': strToU8(documentXml(body)),
    ...(footnotes && { 'word/footnotes.xml': strToU8(footnotesXml(footnotes)) }),
    // Stored without compression.
    'word/styles.xml': [strToU8('<styles>[TBC] &lt;DEV1&gt;</styles>'), { level: 0 }],
    'word/media/image1.bin': new Uint8Array([0, 1, 2, 255, 254]),
  });
}

function filled(result: FillResult): Uint8Array {
  assert.ok(result.ok);
  return result.bytes;
}

const partOf = (bytes: Uint8Array, name = 'word/document.xml') => strFromU8(unzipSync(bytes)[name]);

// The text of each paragraph, as a program that opens the file reads it.
const linesOf = (bytes: Uint8Array, name?: string) =>
  Array.from(xml.parse(partOf(bytes, name)).getElementsByTagName('w:p'), (element) =>
    Array.from(element.getElementsByTagName('w:t'), (text) => text.textContent).join(''),
  );

const fill = (content: string, bytes: Uint8Array, values: (string | null)[]) => fillWord(bytes, xml, wordPlacesOf(content), values);

test('the places of a report are those of placesOf, without footnote numbers and with image descriptions', () => {
  const content = 'Note[^1] for <LEAD>.\n\n![A [TBC] chart](c.png) `<DEV1>` [link <DEV2>](https://example.com)\n\nEnd [TBC]\n\n[^1]: Ask [TBC].';

  const places = wordPlacesOf(content);

  assert.deepEqual(places.map((place) => place.text), placesOf(content).map((place) => place.text));
  assert.deepEqual(places.map(({ before, after }) => [before, after]), [
    ['Notefor', 'AchartDEV1li'],
    ['1linkDEV2End', 'Ask'],
    ['nkDEV2EndAsk', ''],
  ]);
});

test('a value replaces a placeholder held in one piece, and the other parts keep their bytes and order', () => {
  const bytes = wordFile(plain('Ask <DEV1> today.'));

  const result = filled(fill('Ask <DEV1> today.', bytes, ['alice']));

  assert.deepEqual(linesOf(result), ['Ask alice today.']);
  const before = unzipSync(bytes);
  const after = unzipSync(result);
  assert.deepEqual(Object.keys(after), Object.keys(before));
  assert.equal(Object.keys(after)[0], '[Content_Types].xml');
  for (const name of ['[Content_Types].xml', 'word/styles.xml', 'word/media/image1.bin']) assert.deepEqual(after[name], before[name]);
});

test('a placeholder split over bold and italic pieces leaves the value once, and the formatting stays', () => {
  const body = paragraph(`${run('Ask <D', '<w:b />')}<w:proofErr w:type="spellStart" />${run('EV', '<w:i />')}${run('1> now.')}`);

  const result = filled(fill('Ask <DEV1> now.', wordFile(body), ['alice']));

  assert.deepEqual(linesOf(result), ['Ask alice now.']);
  const part = partOf(result);
  assert.match(part, /<w:b\/><\/w:rPr><w:t xml:space="preserve">Ask alice<\/w:t>/);
  assert.match(part, /<w:i\/><\/w:rPr><w:t xml:space="preserve"\/?>(<\/w:t>)?/);
  assert.match(part, /<w:t xml:space="preserve"> now\.<\/w:t>/);
});

test('several placeholders in one paragraph and in a table cell each take their own value', () => {
  const content = 'One [TBC] two [TBC] <LEAD> three [TBC].\n\n| Cost |\n| --- |\n| [TBC] |';
  const cell = (text: string) => `<w:tc>${plain(text)}</w:tc>`;
  const body = `${plain('One [TBC] two [TBC] <LEAD> three [TBC].')}<w:tbl><w:tr>${cell('Cost')}</w:tr><w:tr>${cell('[TBC]')}</w:tr></w:tbl>`;

  const result = filled(fill(content, wordFile(body), ['1', null, 'carol', '3', '4']));

  assert.deepEqual(linesOf(result), ['One 1 two [TBC] carol three 3.', 'Cost', '4']);
});

test('a footnote takes its value, after the places of the document', () => {
  const content = 'Body [TBC] here[^1].\n\n[^1]: Note [TBC] there.';
  const bytes = wordFile(plain('Body [TBC] here.'), plain('Note [TBC] there.'));

  const result = filled(fill(content, bytes, ['one', 'two']));

  assert.deepEqual(linesOf(result), ['Body one here.']);
  assert.deepEqual(linesOf(result, 'word/footnotes.xml'), ['Note two there.']);
});

test('code and link text stay as written', () => {
  const content = '<DEV1> `<DEV1>` `[TBC]`{.py} [<DEV1>](https://example.com)\n\n```\n<DEV1>\n```';
  const body = [
    paragraph([run('<DEV1> '), styled('<DEV1>', 'VerbatimChar'), styled('[TBC]', 'NormalTok'), `<w:hyperlink r:id="rId9">${styled('<DEV1>', 'Hyperlink')}</w:hyperlink>`].join('')),
    paragraph(styled('<DEV1>', 'VerbatimChar'), 'SourceCode'),
  ].join('');

  const result = filled(fill(content, wordFile(body), ['alice']));

  assert.deepEqual(linesOf(result), ['alice <DEV1>[TBC]<DEV1>', '<DEV1>']);
});

test('special characters show as they are, and characters XML does not allow are left out', () => {
  const value = 'A & <B> "c" \'d\' 🎉\u0007\u0000\uD800x\uDC00';

  const result = filled(fill('Name: <LEAD>', wordFile(plain('Name: <LEAD>')), [value]));

  assert.deepEqual(linesOf(result), ['Name: A & <B> "c" \'d\' 🎉x']);
});

test('a value that looks like a placeholder is not replaced again', () => {
  const content = '<DEV1> and <LEAD> and [TBC]';

  const result = filled(fill(content, wordFile(plain(content)), ['<LEAD>', '[TBC]', '<DEV1>']));

  assert.deepEqual(linesOf(result), ['<LEAD> and [TBC] and <DEV1>']);
});

test('the XML declaration is written once', () => {
  const result = filled(fill('<LEAD>', wordFile(plain('<LEAD>'), plain('none')), ['carol']));

  const part = partOf(result);
  assert.ok(part.startsWith(`${DECLARATION}\n<w:document`));
  assert.equal(part.split('<?xml').length, 2);
  // A part without a change keeps its bytes.
  assert.equal(partOf(result, 'word/footnotes.xml'), footnotesXml(plain('none')));
});

test('a text box is read once, and a tab or a line break ends a word', () => {
  const box = `<mc:AlternateContent><mc:Choice><w:txbxContent>${plain('Box <LEAD>')}</w:txbxContent></mc:Choice><mc:Fallback><w:txbxContent>${plain('Box <LEAD>')}</w:txbxContent></mc:Fallback></mc:AlternateContent>`;
  const body = paragraph(`${run('<DEV')}<w:r><w:tab /></w:r>${run('1> <DEV1>')}<w:r><w:br /></w:r><w:r>${box}</w:r>`);

  const result = filled(fill('<DEV1> Box <LEAD>', wordFile(body), ['alice', 'carol']));

  const part = partOf(result);
  assert.match(part, />&lt;DEV<\/w:t>/);
  assert.match(part, />1&gt; alice<\/w:t>/);
  assert.match(part, /<mc:Choice><w:txbxContent><w:p><w:r><w:t xml:space="preserve">Box carol</);
  assert.match(part, /<mc:Fallback><w:txbxContent><w:p><w:r><w:t xml:space="preserve">Box &lt;LEAD/);
});

test('a value that cannot be placed is reported, and the file without it holds the others', () => {
  const content = 'Owner [TBC] of <LEAD>.\n\nDate [TBC] at last.';

  const result = fill(content, wordFile(plain('Owner [TBC] of <LEAD>.') + plain('Date soon at last.')), ['jdoe', 'carol', 'May']);

  assert.ok(!result.ok);
  assert.deepEqual(result.unplaced.map((item) => item.index), [0, 2]);
  assert.deepEqual(linesOf(result.withoutThem), ['Owner [TBC] of carol.', 'Date soon at last.']);
});

test('a file without a value is returned as it is', () => {
  const bytes = wordFile(plain('<DEV1>'));

  assert.equal(filled(fill('<DEV1>', bytes, [null])), bytes);
});

test('a damaged file gives a clear error', () => {
  const places = wordPlacesOf('<DEV1>');
  const broken = [
    new Uint8Array([1, 2, 3]),
    wordFile(plain('<DEV1>')).slice(0, 60),
    zipSync({ '[Content_Types].xml': strToU8('<Types />') }),
    zipSync({ 'word/document.xml': strToU8('<w:document') }),
    zipSync({ 'word/document.xml': strToU8('<html />') }),
  ];

  for (const bytes of broken) assert.throws(() => fillWord(bytes, xml, places, ['alice']), WordFileError);
});
