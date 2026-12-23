// Which place in a Word file belongs to which placeholder of the report. The Word file is made from the same text by
// another program, so a value is placed only where this can be told for certain. Pure.

// How many letters and digits are compared on each side of a placeholder.
const NEIGHBOR_LENGTH = 12;

const TBC = '[TBC]';

/** A placeholder, in a report or in a Word file, with the letters and digits next to it. */
export interface SurroundedPlace {
  /** The placeholder as written, brackets included. */
  text: string;
  before: string;
  after: string;
}

export interface ReportPlace extends SurroundedPlace {
  /** Whether it has a value. Only these are placed and reported. */
  isFilled: boolean;
}

/**
 * `fewer`: the file holds a name less often than the report. `missing`: no `[TBC]` of the file has the words of this one.
 * `alike`: more than one place has the same words, so the right one cannot be told apart.
 */
export type UnplacedReason = 'fewer' | 'missing' | 'alike';

export interface UnplacedPlace {
  /** The position of the place among the report's places. */
  index: number;
  reason: UnplacedReason;
}

export interface PlaceMatch {
  /** For each place of the Word file, the report place whose value it takes, or null. */
  sources: (number | null)[];
  /** The filled places of the report that have no place in the Word file. */
  unplaced: UnplacedPlace[];
}

/**
 * The letters and digits on each side of each range, taken from the whole text with the ranges themselves left out. White
 * space, quotes, list marks and line ends differ between the reader and a Word file, so nothing else counts. The ranges
 * are those of all placeholders, in the order of the text.
 */
export function surroundingsOf(text: string, ranges: readonly { start: number; end: number }[]): { before: string; after: string }[] {
  const kept: string[] = [];
  let from = 0;
  const keep = (to: number) => {
    for (const [character] of text.slice(from, to).matchAll(/[\p{L}\p{N}]/gu)) kept.push(character);
  };
  const cuts = ranges.map(({ start, end }) => {
    keep(start);
    from = end;
    return kept.length;
  });
  keep(text.length);
  return cuts.map((cut) => ({
    before: kept.slice(Math.max(0, cut - NEIGHBOR_LENGTH), cut).join(''),
    after: kept.slice(cut, cut + NEIGHBOR_LENGTH).join(''),
  }));
}

type Side = 'before' | 'after';
const SIDES: readonly Side[] = ['before', 'after'];

const wordsOf = ({ before, after }: SurroundedPlace): string => JSON.stringify([before, after]);

interface Indexed {
  place: SurroundedPlace;
  index: number;
}

const sharesSide = (a: SurroundedPlace, b: SurroundedPlace): boolean => SIDES.some((side) => a[side] === b[side]);

// Whether a pair made by order is right. Both sides agreeing is enough when the words name as many places in the file as in
// the report. With one side only, neither place may share a side with any other place: a place that only one of the two
// texts holds shifts the order, and it also changes the words next to the right one.
function isPair(own: Indexed, found: Indexed, report: readonly Indexed[], word: readonly Indexed[]): boolean {
  const words = wordsOf(own.place);
  if (words === wordsOf(found.place)) {
    const count = (places: readonly Indexed[]) => places.filter(({ place }) => wordsOf(place) === words).length;
    return count(report) === count(word);
  }
  return (
    sharesSide(own.place, found.place) &&
    !word.some((other) => other !== found && sharesSide(own.place, other.place)) &&
    !report.some((other) => other !== own && sharesSide(other.place, found.place))
  );
}

// The Word place of each report [TBC] by index, or why it has none.
function matchTbc(report: readonly Indexed[], word: readonly Indexed[]): Map<number, number | UnplacedReason> {
  const found = new Map<number, number | UnplacedReason>();
  report.forEach((own, order) => {
    if (report.length === word.length && isPair(own, word[order], report, word)) return void found.set(own.index, word[order].index);
    const fits = word.filter(({ place }) => wordsOf(place) === wordsOf(own.place));
    const alike = report.filter(({ place }) => wordsOf(place) === wordsOf(own.place));
    if (fits.length === 0) found.set(own.index, 'missing');
    else found.set(own.index, fits.length === 1 && alike.length === 1 ? fits[0].index : 'alike');
  });
  // A place of the file takes one value. Two that claim it are both refused.
  const claims = [...found.values()];
  for (const [index, place] of found) {
    if (typeof place === 'number' && claims.indexOf(place) !== claims.lastIndexOf(place)) found.set(index, 'alike');
  }
  return found;
}

/**
 * Places the filled placeholders of a report in the Word file made from it. Both lists are in the order of their text,
 * footnotes last. A named value goes to every place of its name. A `[TBC]` value goes to one place, or to none.
 */
export function matchPlaces(report: readonly ReportPlace[], word: readonly SurroundedPlace[]): PlaceMatch {
  const sources: (number | null)[] = word.map(() => null);
  const unplaced: UnplacedPlace[] = [];
  const indexed = (places: readonly SurroundedPlace[]) => places.map((place, index) => ({ place, index }));
  const isTbc = ({ place }: Indexed) => place.text === TBC;
  const tbc = matchTbc(indexed(report).filter(isTbc), indexed(word).filter(isTbc));

  report.forEach((place, index) => {
    if (!place.isFilled) return;
    if (place.text === TBC) {
      const at = tbc.get(index) as number | UnplacedReason;
      if (typeof at === 'number') sources[at] = index;
      else unplaced.push({ index, reason: at });
      return;
    }
    const inReport = report.filter((other) => other.text === place.text).length;
    const inWord = indexed(word).filter((other) => other.place.text === place.text);
    if (inWord.length < inReport) return void unplaced.push({ index, reason: 'fewer' });
    for (const other of inWord) sources[other.index] ??= index;
  });
  return { sources, unplaced };
}
