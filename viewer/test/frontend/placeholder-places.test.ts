import test from 'node:test';
import assert from 'node:assert/strict';
import type { Place, TbcPlace } from '#shared/docs/placeholder-values.ts';
import { buildReportText } from '#frontend/src/tools/docs-editor/report-markdown.ts';
import { displayLabels, placesOf } from '#frontend/src/tools/docs-editor/report-places.ts';

const tbcOf = (content: string) => placesOf(content).filter((place): place is TbcPlace => place.kind === 'tbc');
const labelsOf = (content: string) => tbcOf(content).map((place) => place.label);

test('every place has its text and its range in the report text, footnotes last', () => {
  const content = 'Note[^1] for <LEAD>.\n\n[^1]: Ask <DEV1>.\n\n## Later\n\n[TBC]';
  const { text } = buildReportText(content);

  const places = placesOf(content);

  assert.deepEqual(places.map((place) => [place.kind, place.text]), [['named', '<LEAD>'], ['tbc', '[TBC]'], ['named', '<DEV1>']]);
  for (const place of places) assert.equal(text.slice(place.start, place.end), place.text);
});

test('a placeholder in code or in link text is left out', () => {
  const content = '`<DEV1>`\n\n```\n[TBC]\n```\n\n[<LEAD> [TBC]](https://example.com)\n\n![[TBC]](c.png)';

  assert.deepEqual(placesOf(content), []);
});

test('a table with two columns labels a cell by its row', () => {
  const content = '# Plan\n\n## Budget\n\n| Item | Cost |\n| --- | --- |\n| Staff Cost | [TBC] |';

  assert.deepEqual(labelsOf(content), ['Budget, Staff Cost']);
});

test('a table with more columns adds the column, and a row that starts with a number is named by its words', () => {
  const content = [
    '## Development Plan',
    '',
    '| # | Feature | Completion Date |',
    '| --- | --- | --- |',
    '| 1 | Export to Word | [TBC] |',
    '| [TBC] | <DEV1> | done |',
  ].join('\n');

  assert.deepEqual(labelsOf(content), ['Development Plan, Export to Word, Completion Date', 'Development Plan, <DEV1>, #']);
});

test('a row without a naming cell is labelled by its column', () => {
  const content = '| Cost | Date |\n| --- | --- |\n| [TBC] | 12 |';

  assert.deepEqual(labelsOf(content), ['Cover, Cost']);
});

test('a line is labelled by its words without the closing colon, and the title gives Cover', () => {
  const content = '# Weekly report\n\n**Prepared By:** [TBC]\n**Checked By:** [TBC]';

  const places = tbcOf(content);

  assert.deepEqual(places.map((place) => [place.heading, place.label]), [['', 'Cover, Prepared By'], ['', 'Cover, Checked By']]);
});

test('a placeholder first in its line is labelled by the words after it', () => {
  const content = '## Risks\n\n- [ ] [TBC] owns the rollout';

  assert.deepEqual(labelsOf(content), ['Risks, owns the rollout']);
});

test('a placeholder alone on a line takes the words of the line above', () => {
  assert.deepEqual(labelsOf('Release date:\n[TBC]'), ['Cover, Release date']);
});

test('two placeholders in one line are labelled by the words before each', () => {
  const content = 'From [TBC] until [TBC].';

  assert.deepEqual(labelsOf(content), ['Cover, From', 'Cover, From [TBC] until']);
});

test('long words are cut at 40 characters between two words', () => {
  const content = 'The number of people who will take part in the second demo is [TBC]';

  assert.deepEqual(labelsOf(content), ['Cover, who will take part in the second demo is']);
});

test('a placeholder in a heading is labelled by the words of that heading', () => {
  const content = '# Report\n\n## Budget\n\n### Costs for [TBC]';

  assert.deepEqual(tbcOf(content).map((place) => [place.heading, place.label]), [['Budget', 'Budget, Costs for']]);
});

test('a placeholder in a footnote and one in a nested list are labelled by their own line', () => {
  const content = '## Notes\n\n- Owner [TBC]\n  - Backup [TBC]\n\nSee[^1]\n\n[^1]: Due on [TBC]';

  assert.deepEqual(labelsOf(content), ['Notes, Owner', 'Notes, Backup', 'Footnotes, Due on']);
});

test('equal labels share a count and are numbered for the screen only', () => {
  const content = '## Team\n\nLead: [TBC]\n\nLead: [TBC]\n\n<DEV1> and [TBC]';

  const places: Place[] = placesOf(content);

  assert.deepEqual(tbcOf(content).map((place) => [place.label, place.shared]), [['Team, Lead', 2], ['Team, Lead', 2], ['Team, <DEV1> and', 1]]);
  assert.deepEqual(displayLabels(places), ['Team, Lead', 'Team, Lead (2)', '<DEV1>', 'Team, <DEV1> and']);
});

test('the report text on each side of a [TBC] is kept up to 40 characters', () => {
  const content = `${'a'.repeat(50)} [TBC] ${'b'.repeat(50)}`;

  const [place] = tbcOf(content);

  assert.equal(place.before, `${'a'.repeat(39)} `);
  assert.equal(place.after, ` ${'b'.repeat(39)}`);
});
