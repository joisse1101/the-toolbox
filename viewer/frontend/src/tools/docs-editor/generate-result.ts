// What the page says about a run that made a Word file. Pure. A value is only counted here, never written into a text.

import type { UnplacedPlace, UnplacedReason } from '#shared/docs/match-places.ts';
import type { Place } from '#shared/docs/placeholder-values.ts';
import { displayLabels } from './report-places.ts';

export interface GenerateResult {
  /** What to say after the download. The values that could not be placed count as remaining. */
  downloaded: {
    filled: string;
    /** null when the file holds no placeholder of the report. */
    remaining: string | null;
  };
  /** Set when nothing may be downloaded without asking. */
  notPlaced: {
    title: string;
    items: { label: string; reason: string }[];
    /** The button that downloads the file without these values. */
    skip: string;
  } | null;
}

const REASONS: Record<UnplacedReason, string> = {
  fewer: 'the Word file has fewer places of this name than the report.',
  missing: 'the Word file has no [TBC] left at this place.',
  alike: 'the Word file has two places that look the same, so the right one cannot be told apart.',
};

const counted = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

// Labels hold commas themselves, so more than two are separated by semicolons.
const listed = (labels: string[]): string => (labels.length === 2 ? labels.join(' and ') : labels.join('; '));

/**
 * `places` are those of the report, `values` the value given for each one, `unplaced` what `fillWord` could not place, and
 * `filledPlaces` how many places of the file it filled, which can be more than the report has.
 * A name counts as one value and one placeholder, however many places it has.
 */
export function generateResultOf(
  places: readonly Place[],
  values: readonly (string | null | undefined)[],
  unplaced: readonly UnplacedPlace[],
  filledPlaces: number,
): GenerateResult {
  const labels = displayLabels(places);
  const reasons = new Map(unplaced.map(({ index, reason }) => [index, reason]));
  const filled = new Set<string>();
  const remaining = new Set<string>();
  const failed = new Map<string, string>();

  labels.forEach((label, index) => {
    const reason = reasons.get(index);
    if (reason) failed.set(label, REASONS[reason]);
    if (values[index] && !reason) filled.add(label);
    else remaining.add(label);
  });

  const left = [...remaining];
  const downloaded = {
    filled: filled.size ? `${counted(filled.size, 'value')} filled in (${counted(filledPlaces, 'place')}).` : 'No values were added.',
    remaining: left.length ? `${counted(left.length, 'placeholder')} ${left.length === 1 ? 'remains' : 'remain'}: ${listed(left)}.` : null,
  };
  if (failed.size === 0) return { downloaded, notPlaced: null };
  return {
    downloaded,
    notPlaced: {
      title: `Nothing was downloaded. ${counted(failed.size, 'value')} could not be placed safely in the Word file.`,
      items: [...failed].map(([label, reason]) => ({ label, reason })),
      skip: failed.size === 1 ? 'Download without this value' : `Download without these ${failed.size} values`,
    },
  };
}
