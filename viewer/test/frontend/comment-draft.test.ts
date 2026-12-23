import test from 'node:test';
import assert from 'node:assert/strict';
import { draftAfterReload, draftAfterSelection, openDraft } from '#frontend/src/tools/docs-editor/comment-draft.ts';
import { buildReportText } from '#frontend/src/tools/docs-editor/report-markdown.ts';

const SENTENCE = 'The portal now supports faster search.';

const textOf = (markdown: string) => buildReportText(markdown);
const rangeOf = (text: string, part: string) => ({ start: text.indexOf(part), end: text.indexOf(part) + part.length });

const first = textOf(`## Summary\n\n${SENTENCE} Saved filters are ready.\n\nbob owns the release.`);
const draft = { ...openDraft('week.md', first, rangeOf(first.text, SENTENCE)), text: 'Say how much faster.' };

test('a new draft quotes the selected text and its heading', () => {
  assert.equal(draft.quote, SENTENCE);
  assert.equal(draft.heading, 'Summary');
  assert.equal(draft.isLost, false);
});

test('text still there: the same report leaves the draft untouched', () => {
  assert.equal(draftAfterReload(draft, 'week.md', first), draft);
});

test('text still there: a change elsewhere keeps the box on the same text', () => {
  const changed = textOf(`## Summary\n\nA new opening line.\n\n${SENTENCE} Saved filters are ready.\n\nbob owns the release.`);

  const next = draftAfterReload(draft, 'week.md', changed);

  assert.equal(next?.quote, SENTENCE);
  assert.equal(next?.isLost, false);
  assert.equal(next?.text, draft.text);
  assert.match(next?.before ?? '', /A new opening line\./);
});

test('text gone: the draft is lost and keeps the typed text', () => {
  const next = draftAfterReload(draft, 'week.md', textOf('## Summary\n\nSearch takes 2 seconds.'));

  assert.equal(next?.isLost, true);
  assert.equal(next?.text, draft.text);
  assert.equal(next?.quote, SENTENCE);
});

test('text gone: it stays lost until the user selects again, even if the text returns', () => {
  const lost = draftAfterReload(draft, 'week.md', textOf('Something else.'));
  assert.ok(lost);

  assert.equal(draftAfterReload(lost, 'week.md', first), lost);
});

test('selected again: a lost draft takes the new text and keeps what was typed', () => {
  const lost = { ...draft, isLost: true };

  const next = draftAfterSelection(lost, first, rangeOf(first.text, 'bob owns the release.'));

  assert.equal(next.quote, 'bob owns the release.');
  assert.equal(next.isLost, false);
  assert.equal(next.text, draft.text);
});

test('selected again: a draft whose text is there ignores a new selection', () => {
  assert.equal(draftAfterSelection(draft, first, rangeOf(first.text, 'bob owns the release.')), draft);
});

test('another report drops the draft, even with the same text', () => {
  assert.equal(draftAfterReload(draft, 'other.md', first), null);
});
