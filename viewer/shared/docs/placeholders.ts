/** `tbc` is the literal `[TBC]`; `named` is a name in angle brackets such as `<DEV1>`. */
export type PlaceholderKind = 'tbc' | 'named';

export interface Placeholder {
  /** Position of the first character in the searched text. */
  index: number;
  /** The placeholder as written, brackets included. */
  text: string;
  kind: PlaceholderKind;
}

// A named placeholder starts with a capital, so HTML tags in lower case and web addresses in angle brackets do not match.
const PATTERN = /\[TBC\]|<[A-Z][A-Z0-9_-]*>/g;

/** The placeholders in a piece of plain text, in order. The caller leaves out code and link text. */
export function findPlaceholders(text: string): Placeholder[] {
  return Array.from(text.matchAll(PATTERN), (match) => ({
    index: match.index,
    text: match[0],
    kind: match[0] === '[TBC]' ? 'tbc' : 'named',
  }));
}
