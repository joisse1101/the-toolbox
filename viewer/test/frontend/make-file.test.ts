import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { Document as XmlDomDocument } from '@xmldom/xmldom';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { FileApiError } from '#frontend/src/shared/api/files.ts';
import { WordFileError } from '#frontend/src/tools/docs-editor/fill-word.ts';
import { failureOf, missingText, runningText, unfilledNote } from '#frontend/src/tools/docs-editor/generate-messages.ts';
import { fileName, makeFile } from '#frontend/src/tools/docs-editor/make-file.ts';
import { fieldsOf } from '#frontend/src/tools/docs-editor/placeholder-fields.ts';
import { placesOf } from '#frontend/src/tools/docs-editor/report-places.ts';
import { emptyEntry, resolveValues, setValue } from '#shared/docs/placeholder-values.ts';
import type { StoredEntry } from '#shared/docs/placeholder-values.ts';

const REPORT = 'Ask <DEV1> today.\n\nCost: [TBC]';

const xml = {
  parse: (text: string): XmlDomDocument => new DOMParser().parseFromString(text, 'application/xml'),
  serialize: (document: XmlDomDocument): string => new XMLSerializer().serializeToString(document),
};

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function wordFile(...paragraphs: string[]): Uint8Array {
  const body = paragraphs.map((text) => `<w:p><w:r><w:t>${escaped(text)}</w:t></w:r></w:p>`).join('');
  const document = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
  return zipSync({ 'word/document.xml': strToU8(document) });
}

const textOf = (bytes: Uint8Array) => xml.parse(strFromU8(unzipSync(bytes)['word/document.xml'])).documentElement?.textContent;

function answer(t: TestContext, reply: unknown, status = 200) {
  t.mock.method(globalThis, 'fetch', async () => Response.json(reply, { status }));
}

const replyOf = (bytes: Uint8Array, content = REPORT) => ({ content, file: Buffer.from(bytes).toString('base64') });

function entryOf(values: Record<string, string>): StoredEntry {
  const places = placesOf(REPORT);
  return Object.entries(values).reduce(
    (entry, [placeholder, value]) => setValue(entry, places, places.find((place) => place.text === placeholder)!, value, `mock-${placeholder}`),
    emptyEntry(),
  );
}

const run = (entry: StoredEntry | null, format: 'docx' | 'pdf' = 'docx') =>
  makeFile({ report: 'week.md', format, readValues: () => entry, xml });

test('the file is named after the report, whatever the case of its ending', () => {
  assert.equal(fileName('week.md', 'docx'), 'week.docx');
  assert.equal(fileName('Résumé v1.2 週報.MD', 'pdf'), 'Résumé v1.2 週報.pdf');
});

test('a Word file gets the values that are held when it arrives', async (t) => {
  let entry = emptyEntry();
  t.mock.method(globalThis, 'fetch', async () => {
    entry = entryOf({ '<DEV1>': 'alice' }); // typed during the run
    return Response.json(replyOf(wordFile('Ask <DEV1> today.', 'Cost: [TBC]')));
  });

  const made = await makeFile({ report: 'week.md', format: 'docx', readValues: () => entry, xml });

  assert.equal(made.name, 'week.docx');
  assert.equal(made.type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.equal(textOf(made.bytes), 'Ask alice today.Cost: [TBC]');
  assert.equal(made.result?.notPlaced, null);
  assert.equal(made.result?.downloaded.filled, '1 value filled in (1 place).');
});

test('the message counts a name in an image description, which the file fills too', async (t) => {
  const content = 'Ask <DEV1> today.\n\n![Chart by <DEV1>](https://example.com/a.png)\n\nCost: [TBC]';
  answer(t, replyOf(wordFile('Ask <DEV1> today.', 'Chart by <DEV1>', 'Cost: [TBC]'), content));

  const made = await run(entryOf({ '<DEV1>': 'alice' }));

  assert.equal(textOf(made.bytes), 'Ask alice today.Chart by aliceCost: [TBC]');
  assert.equal(made.result?.downloaded.filled, '1 value filled in (2 places).');
});

test('values that cannot be read leave the file as it came', async (t) => {
  const bytes = wordFile('Ask <DEV1> today.', 'Cost: [TBC]');
  answer(t, replyOf(bytes));

  const made = await run(null);

  assert.deepEqual(made.bytes, bytes);
  assert.equal(made.result?.downloaded.filled, 'No values were added.');
});

test('a value without a place is held back, and the file without it is ready', async (t) => {
  answer(t, replyOf(wordFile('Ask <DEV1> today.')));

  const made = await run(entryOf({ '<DEV1>': 'alice', '[TBC]': 'MOCK 90' }));

  assert.equal(textOf(made.bytes), 'Ask alice today.');
  assert.equal(made.result?.notPlaced?.skip, 'Download without this value');
  assert.match(made.result?.downloaded.remaining ?? '', /^1 placeholder remains: /);
});

test('the places are those of the text that the reply holds', async (t) => {
  const newer = `New line.\n\n${REPORT}`;
  assert.equal(resolveValues(placesOf(newer), entryOf({ '[TBC]': 'MOCK 90' })).unplaced.length, 0);
  answer(t, replyOf(wordFile('New line.', 'Ask <DEV1> today.', 'Cost: [TBC]'), newer));

  const made = await run(entryOf({ '[TBC]': 'MOCK 90' }));

  assert.equal(textOf(made.bytes), 'New line.Ask <DEV1> today.Cost: MOCK 90');
});

test('a PDF is taken as it is', async (t) => {
  answer(t, replyOf(strToU8('%PDF mock')));

  const made = await run(entryOf({ '<DEV1>': 'alice' }), 'pdf');

  assert.deepEqual([made.name, made.type, made.result], ['week.pdf', 'application/pdf', null]);
  assert.equal(strFromU8(made.bytes), '%PDF mock');
});

test('a reply without a file or with a broken one is damaged', async (t) => {
  let reply: unknown;
  // Mocked once: a second mock of the same function would outlive the test.
  t.mock.method(globalThis, 'fetch', async () => Response.json(reply));
  for (reply of [{}, { content: REPORT, file: '%%%' }, replyOf(strToU8('not a zip'))]) {
    await assert.rejects(run(entryOf({ '<DEV1>': 'alice' })), WordFileError);
  }
  assert.match(failureOf(new WordFileError('it is damaged')).title, /damaged/);
});

test('a cancelled run throws the reason of its signal and not a lost connection', async () => {
  const controller = new AbortController();
  controller.abort();

  await assert.rejects(
    makeFile({ report: 'week.md', format: 'docx', signal: controller.signal, readValues: () => null, xml }),
    { name: 'AbortError' },
  );
});

test('a failed program is named with its exit code and messages', async (t) => {
  answer(t, { error: 'Pandoc could not make the file.', code: 'failed', program: 'Pandoc', exitCode: 1, messages: 'mock message' }, 500);

  const failure = failureOf(await run(null).catch((error: unknown) => error));

  assert.deepEqual(failure, {
    title: 'Pandoc failed, so nothing was downloaded.', detail: 'It ended with exit code 1.', messages: 'mock message', program: 'Pandoc',
  });
});

test('every other failure says that nothing was downloaded', () => {
  for (const code of ['busy', 'timeout', 'network', 'no-libreoffice', undefined]) {
    const { title } = failureOf(new FileApiError('mock reason', 500, code));
    assert.match(title, /Nothing was downloaded/, String(code));
  }
  assert.equal(failureOf(new FileApiError('mock reason', 404, 'not-found')).detail, 'mock reason');
});

test('the running text names the file and the program', () => {
  assert.equal(runningText('week.docx', 'docx'), 'Pandoc is building week.docx. Your values are added by the browser as it downloads.');
  assert.match(runningText('week.pdf', 'pdf'), /^LibreOffice is building week\.pdf\. The PDF keeps its placeholders, so no values are added\./);
});

test('a missing program says what to do, and a wrong path says that instead', () => {
  assert.equal(missingText('Pandoc', { found: false, key: null }), 'Install Pandoc, or set pandocPath in viewer.config.yaml, then check again.');
  assert.match(missingText('LibreOffice', { found: false, key: null }), /libreOfficePath/);
  assert.match(missingText('Pandoc', { found: false, key: 'pandocPath' }), /^The config key pandocPath .* names no program\./);
});

test('the note of the menu counts the unfilled placeholders, a name once', () => {
  const note = (content: string) => unfilledNote(fieldsOf(placesOf(content)));

  assert.equal(note('A [TBC] and [TBC].'), '2 placeholders are still unfilled. They stay as [TBC] in the file.');
  assert.equal(note('<DEV1> and <DEV1>.'), '1 placeholder is still unfilled. It stays as written in the file.');
  assert.equal(note('<DEV1> and [TBC].'), '2 placeholders are still unfilled. They stay as written in the file.');
  assert.equal(note('Nothing to fill.'), null);
  assert.equal(unfilledNote(null), null);
});
