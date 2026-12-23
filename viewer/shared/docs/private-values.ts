// Finds a private value in a text that is about to be saved to a file, and writes its placeholder in its place. Pure.

export interface PrivateValue {
  value: string;
  /** The placeholder the value stands for, such as `<LEAD>` or `[TBC]`. */
  placeholder: string;
}

/** A place of the text, as offsets in it. */
interface Span {
  start: number;
  end: number;
}

export interface PrivateMatch<V extends PrivateValue> extends Span {
  /** The value that was found, as given, so the caller can say which one it is. */
  found: V;
  /** Every place of that value in the text, the first one included. */
  all: Span[];
}

// The text in the Unicode form NFC, and for each of its characters the span of the original text it comes from.
function normalize(text: string): { flat: string; spans: Span[] } {
  let flat = '';
  const spans: Span[] = [];
  // A grapheme is a character as a person sees it. Nothing combines across two, so each can be normalized alone.
  for (const { segment, index } of new Intl.Segmenter().segment(text)) {
    const normal = segment.normalize('NFC');
    flat += normal;
    for (let i = 0; i < normal.length; i++) spans.push({ start: index, end: index + segment.length });
  }
  return { flat, spans };
}

// Chinese, Japanese and Thai write no spaces between words, and Korean joins particles to a name. So a character of these
// neither needs a border next to it nor closes one: a value counts as a whole word when only such a character touches it.
const JOINED = '[\\p{Script_Extensions=Han}\\p{Script_Extensions=Hiragana}\\p{Script_Extensions=Katakana}\\p{Script_Extensions=Hangul}\\p{Script_Extensions=Thai}]';
const IS_JOINED = new RegExp(JOINED, 'u');
const NO_WORD_BEFORE = `(?<!(?!${JOINED})[\\p{L}\\p{N}_]\\p{M}*)`;
const NO_WORD_AFTER = `(?!(?!${JOINED})[\\p{L}\\p{N}_\\p{M}])`;

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Matches the value as a whole word, in any letter case, with any white space where it has white space. `value` is in NFC
// and has no outer white space.
function patternOf(value: string): RegExp {
  const characters = [...value];
  const before = IS_JOINED.test(characters[0]) ? '' : NO_WORD_BEFORE;
  const after = IS_JOINED.test(characters[characters.length - 1]) ? '' : NO_WORD_AFTER;
  return new RegExp(`${before}${value.split(/\s+/).map(escape).join('\\s+')}${after}`, 'giu');
}

function spansOf(text: string, part: string): Span[] {
  const found: Span[] = [];
  for (let at = text.indexOf(part); at !== -1; at = text.indexOf(part, at + 1)) found.push({ start: at, end: at + part.length });
  return found;
}

/**
 * The first place of a private value in the text, or null. The longest value is looked for first, and of equally long
 * ones the one given first. A match inside one of the placeholders of `values`, or inside `[TBC]`, is not a value: the
 * placeholder is what may be written.
 */
export function findPrivateValue<V extends PrivateValue>(text: string, values: readonly V[]): PrivateMatch<V> | null {
  const { flat, spans } = normalize(text);
  const placeholders = ['[TBC]', ...values.map((item) => item.placeholder)].flatMap((placeholder) => spansOf(flat, placeholder));
  const isInPlaceholder = (start: number, end: number) => placeholders.some((span) => span.start <= start && end <= span.end);
  const wanted = values
    .map((found) => ({ found, normal: found.value.normalize('NFC').trim() }))
    .filter(({ normal }) => normal !== '')
    .sort((a, b) => b.normal.length - a.normal.length);

  for (const { found, normal } of wanted) {
    const all = [...flat.matchAll(patternOf(normal))]
      .filter((match) => !isInPlaceholder(match.index, match.index + match[0].length))
      .map((match) => ({ start: spans[match.index].start, end: spans[match.index + match[0].length - 1].end }));
    if (all.length) return { found, ...all[0], all };
  }
  return null;
}

/** The text with the placeholder written in every place of the value that `match` found in this very text. */
export function replacePrivateValue(text: string, match: PrivateMatch<PrivateValue>): string {
  return match.all.reduceRight((result, { start, end }) => result.slice(0, start) + match.found.placeholder + result.slice(end), text);
}
