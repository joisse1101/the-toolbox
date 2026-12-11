import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startingFiles } from '#backend/storage/starting-files.ts';
import { parseCsv } from '#shared/backlog/csv.ts';
import { COLUMNS, BENCHED_COLUMN, loadBacklog } from '#shared/backlog/model.ts';
import { parseReview, REVIEW_COLUMNS } from '#shared/review/review.ts';
import { KINDS } from '#shared/storage/backlog-paths.ts';

const textOf = (kind: string) => startingFiles().find((f) => f.kind === kind)!.text;

// The design index is written by the design skill, so a new backlog does not start with one.
test('startingFiles returns one entry for each kind of file except design-index, in the order of KINDS', () => {
  assert.deepEqual(startingFiles().map((f) => f.kind), KINDS.filter((kind) => kind !== 'design-index'));
});

test('each starting file is a BOM and its own header row, with no rows', () => {
  const expected = {
    backlog: COLUMNS,
    review: REVIEW_COLUMNS,
    proposals: [...COLUMNS, BENCHED_COLUMN],
  };
  for (const { kind, text } of startingFiles()) {
    assert.equal(text.charCodeAt(0), 0xfeff, `${kind} starts with a BOM`);
    assert.deepEqual(parseCsv(text), [expected[kind]], `${kind} holds only its header row`);
  }
});

test('each starting file parses as an empty file', () => {
  const backlog = loadBacklog(textOf('backlog'), { initials: 'B1' });
  assert.equal(backlog.stories.length, 0);
  assert.deepEqual(backlog.headers, COLUMNS);

  const proposals = loadBacklog(textOf('proposals'), { placeholderIds: true });
  assert.equal(proposals.stories.length, 0);
  assert.equal(proposals.changed, false);

  assert.deepEqual(parseReview(textOf('review')), { ok: true, rows: [], skipped: 0 });
});

// The lexicon and its suggestions belong to the data folder, so a new backlog does not start with them.
test('there is no starting file for the lexicon or its suggestions', () => {
  assert.deepEqual(startingFiles().map((f) => f.kind), ['backlog', 'review', 'proposals']);
});
