import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { Document as XmlDomDocument } from '@xmldom/xmldom';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  changeCommentStatus, deleteComment, deleteReply, getComments, getDocs, getPrograms, readReport, resolveAddressedComments,
} from '#frontend/src/shared/api/docs.ts';
import { openDraft } from '#frontend/src/tools/docs-editor/comment-draft.ts';
import { makeFile } from '#frontend/src/tools/docs-editor/make-file.ts';
import { ReportMarkdown } from '#frontend/src/tools/docs-editor/report-markdown.ts';
import { rangeOfSelection, readDomNode, walkText } from '#frontend/src/tools/docs-editor/report-text.ts';
import { RefusedTextError, createPrivateGuard, valuesToCheck } from '#frontend/src/tools/docs-editor/private-guard.ts';
import { createValuesStore, valuesKey } from '#frontend/src/tools/docs-editor/values-store.ts';
import type { ValuesStore } from '#frontend/src/tools/docs-editor/values-store.ts';
import { placesOf } from '#frontend/src/tools/docs-editor/report-places.ts';
import { countValues, discardValue, reassignValue, resolveValues, setValue } from '#shared/docs/placeholder-values.ts';
import { domOf } from './page-stand-in.ts';

const FOLDER = 'C:\\Users\\<you>\\mock-reports';
const REPORT = '# Weekly report\n\n<LEAD> held two demos.\n\n## Budget\n\n| Item | Amount |\n| --- | --- |\n| Staff Cost | [TBC] |';
const NO_COMMENTS = { status: 'ok', comments: [] };

interface Sent {
  method: string;
  url: string;
  body: string;
}

// Stands in for fetch: every request is recorded and answered with no comments.
function recordRequests(t: TestContext): Sent[] {
  const sent: Sent[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    sent.push({ method: String(options.method), url, body: String(options.body ?? '') });
    return Response.json(NO_COMMENTS);
  });
  return sent;
}

function createStore() {
  const items = new Map<string, string>();
  const store = createValuesStore({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  });
  return { store, items };
}

// Types `value` in the field of the `nth` place of `placeholder` in the report `content`.
function fill(store: ValuesStore, report: string, content: string, placeholder: string, value: string, nth = 0) {
  const places = placesOf(content);
  const place = places.filter((one) => one.text === placeholder)[nth];
  store.update(FOLDER, report, (entry) => setValue(entry, places, place, value, `mock-${placeholder}-${nth}`));
}

const guardOf = (store: ValuesStore, open = 'month.md', listed = ['month.md', 'week.md']) =>
  createPrivateGuard(() => valuesToCheck(store, FOLDER, open, listed));

const CALLS = [
  { name: 'add comment', kind: 'comment', send: (guard: ReturnType<typeof guardOf>, text: string) => guard.addComment({ report: 'month.md', quote: 'two demos', heading: '', before: '', after: '', text }) },
  { name: 'change comment', kind: 'comment', send: (guard: ReturnType<typeof guardOf>, text: string) => guard.changeCommentText('mock-1', text) },
  { name: 'add reply', kind: 'reply', send: (guard: ReturnType<typeof guardOf>, text: string) => guard.addReply('mock-1', text) },
  { name: 'change reply', kind: 'reply', send: (guard: ReturnType<typeof guardOf>, text: string) => guard.changeReply('mock-1', 'mock-2', text) },
] as const;

for (const { name, kind, send } of CALLS) {
  test(`${name} is refused without a request and passes after the replacement`, async (t) => {
    const sent = recordRequests(t);
    const { store } = createStore();
    fill(store, 'month.md', REPORT, '<LEAD>', 'carol');
    const guard = guardOf(store);

    const refusal = guard.check('Ask Carol about this', kind);
    await assert.rejects(send(guard, 'Ask Carol about this'), RefusedTextError);

    assert.equal(sent.length, 0);
    assert.deepEqual(refusal, {
      message: `Your ${kind} holds your value for <LEAD>. Comments are written to a file in the folder, so write <LEAD> instead.`,
      placeholder: '<LEAD>',
      replaced: 'Ask <LEAD> about this',
    });

    await send(guard, refusal.replaced);

    assert.equal(sent.length, 1);
    assert.match(sent[0].body, /Ask <LEAD> about this/);
  });
}

test('a value of another report is named with its report', () => {
  const { store } = createStore();
  fill(store, 'week.md', REPORT, '<LEAD>', 'carol');

  const refusal = guardOf(store).check('carol agreed', 'comment');

  assert.match(refusal?.message ?? '', /^Your comment holds your value for <LEAD> in week\.md\. /);
});

test('a [TBC] value is named with its label and never shown', () => {
  const { store } = createStore();
  fill(store, 'month.md', REPORT, '[TBC]', 'MOCK 1,200');

  const refusal = guardOf(store).check('Is MOCK 1,200 right?', 'comment');

  assert.equal(refusal?.message, 'Your comment holds your value for [TBC] (Budget, Staff Cost). Comments are written to a file in the folder, so write [TBC] instead.');
});

test('the open report names a value that two reports share', () => {
  const { store } = createStore();
  fill(store, 'week.md', REPORT, '<LEAD>', 'carol');
  fill(store, 'month.md', REPORT.replace('<LEAD>', '<OWNER>'), '<OWNER>', 'carol');

  const refusal = guardOf(store).check('carol agreed', 'comment');

  assert.equal(refusal?.placeholder, '<OWNER>');
});

test('the message moves on to the next value after a replacement', () => {
  const { store } = createStore();
  fill(store, 'month.md', REPORT, '<LEAD>', 'carol');
  fill(store, 'week.md', REPORT, '<LEAD>', 'bob');
  const guard = guardOf(store);

  const first = guard.check('carol and bob', 'comment');
  const second = guard.check(first?.replaced ?? '', 'comment');

  assert.equal(second?.replaced, '<LEAD> and <LEAD>');
  assert.match(second?.message ?? '', /in week\.md/);
});

test('a value saved after the guard was made counts', () => {
  const { store } = createStore();
  const guard = guardOf(store);

  fill(store, 'month.md', REPORT, '<LEAD>', 'carol');

  assert.equal(guard.check('carol', 'reply')?.placeholder, '<LEAD>');
});

test('a report whose values cannot be read and a report that is not listed add no value', () => {
  const { store, items } = createStore();
  items.set(valuesKey(FOLDER, 'week.md'), 'not json');
  fill(store, 'old.md', REPORT, '<LEAD>', 'carol');

  assert.equal(guardOf(store).check('carol', 'comment'), null);
});

test('only the guard imports the four requests that send text', () => {
  const tool = new URL('../../frontend/src/tools/docs-editor/', import.meta.url);
  const forbidden = /\b(addComment|changeCommentText|addReply|changeReply)\b|\*\s*as\b/;

  const offenders = readdirSync(tool, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && file !== 'private-guard.ts')
    .filter((file) => {
      const source = readFileSync(new URL(file.replaceAll('\\', '/'), tool), 'utf8');
      const imports = source.matchAll(/(?:import|export)\s([^;'"]*?)from\s+'[^']*shared\/api\/docs\.ts'/g);
      return [...imports].some((match) => forbidden.test(match[1]));
    });

  assert.deepEqual(offenders, []);
});

// Characters that a request body or an address would escape, so each form is looked for.
const PRIVATE = {
  lead: 'carol "cj" o\\neil',
  dev: 'alice&bob? #1 100%',
  cost: 'MOCK <1,200> / €',
  owner: 'jdoe+test@example.com',
};

// Every string a request holds: its address, its body as sent, and each string inside a JSON body.
function textsOf({ url, body }: Sent): string[] {
  const inside = (value: unknown): string[] => {
    if (typeof value === 'string') return [value];
    return typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, item]) => [key, ...inside(item)]) : [];
  };
  return [url, decodeURIComponent(url), body, ...(body ? inside(JSON.parse(body)) : [])];
}

function holds(request: Sent, value: string): boolean {
  const forms = [value, JSON.stringify(value).slice(1, -1), encodeURIComponent(value), encodeURI(value)].map((form) => form.toLowerCase());
  return textsOf(request).some((text) => forms.some((form) => text.toLowerCase().includes(form)));
}

const BEFORE = [
  '# Weekly report',
  '<LEAD> held two demos with <DEV1>.',
  '## Budget',
  '| Item | Amount |\n| --- | --- |\n| Staff Cost | [TBC] |',
  '## Team',
  'Prepared by: [TBC]',
].join('\n\n');
// The budget row is renamed, so its value loses its place and a new place is free.
const AFTER = BEFORE.replace('| Staff Cost | [TBC] |', '| People | [TBC] |').replace('Budget', 'Money');

// The comment draft of a selection from the start to the end of the first paragraph, as the page shows it with values.
function draftOnFirstParagraph(store: ValuesStore) {
  const saved = store.read(FOLDER, 'month.md');
  assert.equal(saved.status, 'ok');
  if (saved.status !== 'ok') throw new Error('unreadable');
  const values = resolveValues(placesOf(BEFORE), saved.entry).values.map((value) => value?.value ?? null);
  const root = domOf(renderToStaticMarkup(createElement(ReportMarkdown, { content: BEFORE, values })));
  const walked = walkText(root, readDomNode);
  const paragraph = [...walked.spans.keys()].find((node) => node.nodeName === 'P');
  assert.ok(paragraph);
  const range = rangeOfSelection(walked, readDomNode, { node: paragraph, offset: 0 }, { node: paragraph, offset: paragraph.childNodes.length });
  assert.ok(range);
  return openDraft('month.md', walked.report, range);
}

test('no request of a whole session holds a value', async (t) => {
  const sent = recordRequests(t);
  const { store } = createStore();
  const guard = guardOf(store);

  // Read, then fill.
  await Promise.all([getDocs(), readReport('month.md'), getComments()]);
  fill(store, 'month.md', BEFORE, '<LEAD>', PRIVATE.lead);
  fill(store, 'month.md', BEFORE, '<DEV1>', PRIVATE.dev);
  fill(store, 'month.md', BEFORE, '[TBC]', PRIVATE.cost);
  fill(store, 'week.md', BEFORE, '[TBC]', PRIVATE.owner, 1);

  // Comment on the filled places.
  const { report, quote, heading, before, after } = draftOnFirstParagraph(store);
  assert.equal(quote, '<LEAD> held two demos with <DEV1>.');
  await guard.addComment({ report, quote, heading, before, after, text: 'Name the two demos' });

  // Each text that holds a value is refused, then sent with the placeholder in its place.
  const texts = [
    [(text: string) => guard.addComment({ report, quote, heading, before, after, text }), 'comment'],
    [(text: string) => guard.addReply('mock-1', text), 'reply'],
    [(text: string) => guard.changeCommentText('mock-1', text), 'comment'],
    [(text: string) => guard.changeReply('mock-1', 'mock-2', text), 'reply'],
  ] as const;
  for (const [send, kind] of texts) {
    let text = `Ask ${PRIVATE.lead.toUpperCase()}, ${PRIVATE.dev}, ${PRIVATE.cost} and ${PRIVATE.owner} now`;
    const count = sent.length;
    await assert.rejects(send(text), RefusedTextError);
    assert.equal(sent.length, count);
    for (let refusal = guard.check(text, kind); refusal; refusal = guard.check(text, kind)) text = refusal.replaced;
    assert.equal(text, 'Ask <LEAD>, <DEV1>, [TBC] and [TBC] now');
    await send(text);
  }
  await changeCommentStatus('mock-1', 'resolved');
  await resolveAddressedComments('month.md');
  await deleteReply('mock-1', 'mock-2');
  await deleteComment('mock-1');

  // The report changes: reassign the value without a place, discard one, then clear.
  const places = placesOf(AFTER);
  const free = places.find((place) => place.kind === 'tbc' && place.label.startsWith('Money'));
  assert.ok(free);
  store.update(FOLDER, 'month.md', (entry) => {
    const [lost] = resolveValues(places, entry).unplaced;
    assert.equal(lost?.kind, 'tbc');
    return lost?.kind === 'tbc' ? reassignValue(entry, places, { kind: 'tbc', id: lost.id }, free, 'mock-new') : entry;
  });
  await readReport('month.md');
  store.update(FOLDER, 'month.md', (entry) => discardValue(entry, { kind: 'named', name: '<DEV1>' }));
  const kept = store.read(FOLDER, 'month.md');
  assert.equal(kept.status === 'ok' && countValues(kept.entry), 2);
  store.clear(FOLDER, 'month.md');
  await getComments();

  assert.equal(sent.filter((request) => request.method !== 'GET' && request.body !== '').length, 7);
  for (const request of sent) {
    for (const value of Object.values(PRIVATE)) assert.ok(!holds(request, value), `${request.method} ${request.url} holds ${value}`);
  }
});

test('the search of the requests finds a value in a body and in an address', () => {
  const inBody = { method: 'POST', url: '/api/docs/comments', body: JSON.stringify({ text: `by ${PRIVATE.lead}` }) };
  const inAddress = { method: 'GET', url: `/api/docs/reports/${encodeURIComponent(PRIVATE.dev)}`, body: '' };

  assert.equal(holds(inBody, PRIVATE.lead), true);
  assert.equal(holds(inAddress, PRIVATE.dev), true);
});

// A Word file with one paragraph for each block of BEFORE that holds placeholders, as the server would send it.
function wordReply(): string {
  const paragraphs = ['&lt;LEAD&gt; held two demos with &lt;DEV1&gt;.', 'Budget', 'Item', 'Amount', 'Staff Cost', '[TBC]', 'Team', 'Prepared by: [TBC]'];
  const body = paragraphs.map((text) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`).join('');
  const document = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
  return Buffer.from(zipSync({ 'word/document.xml': strToU8(document) })).toString('base64');
}

test('making a Word file and a PDF with values filled in sends no value', async (t) => {
  const sent: Sent[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    sent.push({ method: String(options.method), url, body: String(options.body ?? '') });
    return Response.json({ content: BEFORE, file: wordReply() });
  });
  const { store } = createStore();
  fill(store, 'month.md', BEFORE, '<LEAD>', PRIVATE.lead);
  fill(store, 'month.md', BEFORE, '<DEV1>', PRIVATE.dev);
  fill(store, 'month.md', BEFORE, '[TBC]', PRIVATE.cost);
  fill(store, 'month.md', BEFORE, '[TBC]', PRIVATE.owner, 1);
  const readValues = () => {
    const saved = store.read(FOLDER, 'month.md');
    return saved.status === 'ok' ? saved.entry : null;
  };
  const xml = {
    parse: (text: string): XmlDomDocument => new DOMParser().parseFromString(text, 'application/xml'),
    serialize: (document: XmlDomDocument): string => new XMLSerializer().serializeToString(document),
  };

  await getPrograms();
  const word = await makeFile({ report: 'month.md', format: 'docx', readValues, xml });
  await makeFile({ report: 'month.md', format: 'pdf', readValues, xml });

  // The values did reach the file that the browser made.
  const written = xml.parse(strFromU8(unzipSync(word.bytes)['word/document.xml'])).documentElement?.textContent ?? '';
  for (const value of Object.values(PRIVATE)) assert.ok(written.includes(value), `the file lacks ${value}`);
  assert.deepEqual(sent.filter((request) => request.method === 'POST').map((request) => JSON.parse(request.body)), [
    { report: 'month.md', format: 'docx' },
    { report: 'month.md', format: 'pdf' },
  ]);
  for (const request of sent) {
    for (const value of Object.values(PRIVATE)) assert.ok(!holds(request, value), `${request.method} ${request.url} holds ${value}`);
  }
});
