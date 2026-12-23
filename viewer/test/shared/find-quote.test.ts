import { test } from 'node:test';
import assert from 'node:assert/strict';

import { findQuote, headingAt } from '../../shared/docs/find-quote.ts';
import type { ReportText } from '../../shared/docs/find-quote.ts';
import type { Comment, Reply } from '../../shared/docs/comments.ts';

type Target = Pick<Comment, 'quote' | 'heading' | 'before' | 'after' | 'replies'>;

// A report from blocks, one per line; a block that starts with `# ` is a heading.
function report(...blocks: string[]): ReportText {
  let text = '';
  const headings: ReportText['headings'] = [];
  for (const block of blocks) {
    const words = block.replace(/^# /, '');
    if (words !== block) headings.push({ index: text.length, text: words });
    text += `${words}\n`;
  }
  return { text, headings };
}

// A comment on the occurrence `nth` of `quote`, stored as the page would store it.
function commentOn(source: ReportText, quote: string, nth = 0): Target {
  let at = source.text.indexOf(quote);
  for (let i = 0; i < nth; i++) at = source.text.indexOf(quote, at + 1);
  assert.notEqual(at, -1);
  return {
    quote, heading: headingAt(source, at), replies: [],
    before: source.text.slice(Math.max(0, at - 40), at), after: source.text.slice(at + quote.length, at + quote.length + 40),
  };
}

const found = (source: ReportText, comment: Target) => {
  const range = findQuote(source, comment);
  return range && source.text.slice(range.start, range.end);
};

const changed = (comment: Target, after: string): Target => {
  const reply: Reply = { id: 'r', author: 'claude', text: 'done', at: '2026-01-01T00:00:00.000Z', change: { before: comment.quote, after } };
  return { ...comment, replies: [reply] };
};

const PLAN = 'The team will ship the login page on Friday.';

test('gives the heading above an offset, and none before the first heading', () => {
  const source = report('Intro', '# Status', 'Text');
  assert.equal(headingAt(source, 0), '');
  assert.equal(headingAt(source, source.text.indexOf('Text')), 'Status');
});

test('finds the same sentence after paragraphs were added above it', () => {
  const comment = commentOn(report('# Week', PLAN, 'Nothing else.'), PLAN);
  const moved = report('# Week', 'A new paragraph.', 'And one more.', PLAN, 'Nothing else.');
  assert.deepEqual(findQuote(moved, comment), { start: moved.text.indexOf(PLAN), end: moved.text.indexOf(PLAN) + PLAN.length });
});

test('finds a text whose white space differs and gives offsets of the given text', () => {
  const comment = commentOn(report('Intro line.', 'ship the login page', 'Outro line.'), 'login page');
  const source = report('Intro line.', 'ship  the\nlogin \t page', 'Outro line.');
  assert.equal(found(source, comment), 'login \t page');
});

const rows = (...names: string[]) => names.map((name) => `${name} Completed by alice`);

test('tells a repeated word apart by its neighbors', () => {
  const before = report('# Tasks', ...rows('Design', 'Build', 'Test'), 'End of list.');
  const comment = commentOn(before, 'Completed', 1);
  const range = findQuote(before, comment);
  assert.equal(range?.start, before.text.indexOf('Build') + 'Build '.length);
});

test('keeps the second of two rows when the first is deleted', () => {
  const comment = commentOn(report('# Tasks', ...rows('Design', 'Build'), 'End of list.'), 'Completed', 1);
  const after = report('# Tasks', ...rows('Build'), 'End of list.');
  assert.equal(findQuote(after, comment)?.start, after.text.indexOf('Completed'));
});

test('loses a word when only a look-alike with other neighbors is left, under any heading', () => {
  const comment = commentOn(report('# Build', 'Login page: Completed by alice', '# Test', 'End.'), 'Completed');
  assert.equal(findQuote(report('# Build', 'Search box is now Completed, says bob', 'End.'), comment), null);
  assert.equal(findQuote(report('# Test', 'Search box is now Completed, says bob', 'End.'), comment), null);
});

test('prefers the place under the same heading when the neighbors match equally', () => {
  const line = 'The current state: Completed by alice today.';
  const comment = commentOn(report('# Two', line), 'Completed');
  const source = report('# One', line, '# Two', line);
  assert.equal(findQuote(source, comment)?.start, source.text.lastIndexOf('Completed'));
});

test('takes a unique text of five words or more although its neighbors changed', () => {
  const comment = commentOn(report('Old start of it.', PLAN, 'Old end of it.'), PLAN);
  assert.equal(found(report('Something entirely different here.', PLAN, 'And different there too.'), comment), PLAN);
});

test('does not take a unique short text whose neighbors changed, or a long text that occurs twice', () => {
  const short = commentOn(report('Old start.', 'the login page', 'Old end.'), 'the login page');
  assert.equal(findQuote(report('Other words', 'the login page', 'more words'), short), null);
  const long = commentOn(report('Old start.', PLAN, 'Old end.'), PLAN);
  assert.equal(findQuote(report('Other words', PLAN, 'more words', PLAN, 'again'), long), null);
});

test("looks for Claude's new text after an edit", () => {
  const comment = commentOn(report('# Week', PLAN, 'Nothing else.'), PLAN);
  const next = 'The login page ships on Monday.';
  assert.equal(found(report('# Week', next, 'Nothing else.'), changed(comment, next)), next);
});

test('has no place when Claude removed the text, even if the quote is still there', () => {
  const source = report('# Week', PLAN);
  assert.equal(findQuote(source, changed(commentOn(source, PLAN), '')), null);
});
