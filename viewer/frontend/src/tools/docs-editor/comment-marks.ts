// Between the comments and the rendered report: what to highlight, and what a new comment stores. Pure.

import type { Comment } from '#shared/docs/comments.ts';
import { findQuote, headingAt } from '#shared/docs/find-quote.ts';
import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';
import type { NewCommentRequest } from '#shared/types.ts';
import type { ReportMark } from './rehype-marks.ts';

// The most report text kept on each side of a quote.
const CONTEXT_LENGTH = 40;

/** The highlights of the comments of one report, and the ids of those whose text is not found. */
export function placeComments(report: ReportText, comments: readonly Comment[]): { marks: ReportMark[]; lost: string[] } {
  const marks: ReportMark[] = [];
  const lost: string[] = [];
  for (const comment of comments) {
    const range = findQuote(report, comment);
    if (range) marks.push({ ...range, id: comment.id, number: comment.number });
    else lost.push(comment.id);
  }
  return { marks, lost };
}

/** The heading and the quoted text, as a card and the comment box show them. */
export const quoteLine = ({ heading, quote }: Pick<Comment, 'heading' | 'quote'>): string => (heading ? `${heading} · “${quote}”` : `“${quote}”`);

/** What a comment on `range` stores about its place. */
export function quoteOf(report: ReportText, { start, end }: TextRange): Pick<NewCommentRequest, 'quote' | 'heading' | 'before' | 'after'> {
  return {
    quote: report.text.slice(start, end),
    heading: headingAt(report, start),
    before: report.text.slice(Math.max(0, start - CONTEXT_LENGTH), start),
    after: report.text.slice(end, end + CONTEXT_LENGTH),
  };
}
