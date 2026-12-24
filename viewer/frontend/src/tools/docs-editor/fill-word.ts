// Writes the private values into a Word file in the browser. A Word file is a zip, and only the XML parts with text that
// gets a value are written again. No DOM of its own: the caller passes the functions that read and write XML.

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Unzipped } from 'fflate';
import { matchPlaces, surroundingsOf } from '#shared/docs/match-places.ts';
import type { SurroundedPlace, UnplacedPlace } from '#shared/docs/match-places.ts';
import { findPlaceholders } from '#shared/docs/placeholders.ts';

const WORD = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const COMPATIBILITY = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
const XML = 'http://www.w3.org/XML/1998/namespace';

const CONTENT_TYPES = '[Content_Types].xml';
const DOCUMENT = 'word/document.xml';
const FOOTNOTES = 'word/footnotes.xml';
// The parts with text, in the order of the report: footnotes come last.
const TEXT_PARTS = [
  { name: DOCUMENT, root: 'document' },
  { name: FOOTNOTES, root: 'footnotes' },
];

const DECLARATION = /^\uFEFF?\s*<\?xml\s[^>]*\?>\s*/;
const DEFAULT_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';
// Everything outside the characters XML 1.0 allows, a lone half of a surrogate pair included.
const NOT_ALLOWED = /[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu;

/** The parts of a DOM node this module reads and writes. */
export interface XmlNode {
  nodeType: number;
  localName?: string | null;
  namespaceURI?: string | null;
  childNodes: ArrayLike<XmlNode>;
  textContent: string | null;
  getAttributeNS?(namespace: string | null, name: string): string | null;
  setAttributeNS?(namespace: string | null, name: string, value: string): void;
}

export interface XmlDocument extends XmlNode {
  documentElement: XmlNode | null;
}

/** `DOMParser` and `XMLSerializer` in the browser. */
export interface XmlTools<D extends XmlDocument> {
  parse(xml: string): D;
  serialize(document: D): string;
}

/** `filledPlaces` counts the places of the file that got a value. A name in an image's description is one of them. */
export type FillResult =
  | { ok: true; bytes: Uint8Array; filledPlaces: number }
  /** `unplaced` counts in the report's places. `withoutThem` is the file with all other values. */
  | { ok: false; unplaced: UnplacedPlace[]; withoutThem: Uint8Array; filledPlaces: number };

export class WordFileError extends Error {
  constructor(reason: string, options?: ErrorOptions) {
    super(`The Word file could not be read: ${reason}.`, options);
    this.name = 'WordFileError';
  }
}

// ---- The XML ----

const ELEMENT_NODE = 1;

const elementsIn = (node: XmlNode): XmlNode[] => Array.from(node.childNodes).filter((child) => child.nodeType === ELEMENT_NODE);
const isWord = (node: XmlNode, name: string): boolean => node.namespaceURI === WORD && node.localName === name;
// The second copy of a text box, for programs that cannot show the first one.
const isFallback = (node: XmlNode): boolean => node.namespaceURI === COMPATIBILITY && node.localName === 'Fallback';

/** The style in `w:pPr/w:pStyle` or `w:rPr/w:rStyle`, or ''. */
function styleOf(node: XmlNode, properties: string, style: string): string {
  const holder = elementsIn(node).find((child) => isWord(child, properties));
  const found = holder && elementsIn(holder).find((child) => isWord(child, style));
  return found?.getAttributeNS?.(WORD, 'val') ?? '';
}

// Pandoc's styles of code: inline, and the highlighted parts of code with a language, which all end in "Tok".
const isCodeRun = (run: XmlNode): boolean => {
  const style = styleOf(run, 'rPr', 'rStyle');
  return style === 'VerbatimChar' || style.endsWith('Tok');
};

/** A stretch of a paragraph's text. `node` is null for what only ends a word, such as a line break. */
interface Piece {
  node: XmlNode | null;
  text: string;
  isSearched: boolean;
}

const BREAK: Piece = { node: null, text: '\n', isSearched: false };
const BREAKING = new Set(['br', 'cr', 'drawing', 'footnoteReference', 'noBreakHyphen', 'object', 'pict', 'sym', 'tab']);
const PROPERTIES = new Set(['pPr', 'rPr']);

function piecesOf(node: XmlNode, isSearched: boolean): Piece[] {
  return elementsIn(node).flatMap((child): Piece[] => {
    if (child.namespaceURI === COMPATIBILITY) return [BREAK];
    if (child.namespaceURI !== WORD) return piecesOf(child, isSearched);
    const name = child.localName ?? '';
    // A paragraph inside a paragraph, as in a text box, is read on its own.
    if (name === 'p' || PROPERTIES.has(name)) return [];
    if (BREAKING.has(name)) return [BREAK];
    if (name === 't') return [{ node: child, text: child.textContent ?? '', isSearched }];
    const isExcluded = name === 'hyperlink' || (name === 'r' && isCodeRun(child));
    return piecesOf(child, isSearched && !isExcluded);
  });
}

function paragraphsIn(node: XmlNode): Piece[][] {
  if (isFallback(node)) return [];
  const inner = elementsIn(node).flatMap(paragraphsIn);
  if (!isWord(node, 'p')) return inner;
  const isCodeBlock = styleOf(node, 'pPr', 'pStyle') === 'SourceCode';
  return [piecesOf(node, !isCodeBlock), ...inner];
}

// ---- The zip ----

function unzip(bytes: Uint8Array): Unzipped {
  try {
    return unzipSync(bytes);
  } catch (error) {
    throw new WordFileError('it is damaged', { cause: error });
  }
}

// Every part keeps its bytes and its place, with the list of content types first.
function zip(parts: Unzipped, changed: Record<string, Uint8Array>): Uint8Array {
  const names = Object.keys(parts);
  const ordered = [...names.filter((name) => name === CONTENT_TYPES), ...names.filter((name) => name !== CONTENT_TYPES)];
  return zipSync(Object.fromEntries(ordered.map((name) => [name, changed[name] ?? parts[name]])));
}

// ---- The parts with text ----

interface Part<D> {
  name: string;
  declaration: string;
  document: D;
  paragraphs: Piece[][];
}

function hasParserError(node: XmlNode): boolean {
  return node.localName === 'parsererror' || elementsIn(node).some(hasParserError);
}

function readPart<D extends XmlDocument>(bytes: Uint8Array, name: string, root: string, xml: XmlTools<D>): Part<D> {
  const text = strFromU8(bytes);
  let document: D;
  try {
    document = xml.parse(text);
  } catch (error) {
    throw new WordFileError(`${name} is not XML`, { cause: error });
  }
  const element = document.documentElement;
  // A browser's parser does not throw: it puts a parsererror element into what it returns.
  if (!element || !isWord(element, root) || hasParserError(element)) throw new WordFileError(`${name} is not the XML of a Word file`);
  const declaration = DECLARATION.exec(text)?.[0].replace(/^\uFEFF/, '').trim() ?? DEFAULT_DECLARATION;
  return { name, declaration, document, paragraphs: paragraphsIn(element) };
}

// The browser's serializer drops the declaration and another one keeps it, so it is always taken off and written once.
function writePart<D extends XmlDocument>({ declaration, document }: Part<D>, xml: XmlTools<D>): Uint8Array {
  return strToU8(`${declaration}\n${xml.serialize(document).replace(DECLARATION, '')}`);
}

// ---- The places ----

interface WordPlace {
  pieces: Piece[];
  /** The offsets in the paragraph's text. */
  start: number;
  end: number;
  /** The offsets in the text of the whole file. */
  from: number;
  to: number;
  text: string;
}

// The placeholders of the paragraphs outside code and links, and the whole text they stand in.
function readPlaces(paragraphs: Piece[][]): { text: string; places: WordPlace[] } {
  let text = '';
  const places: WordPlace[] = [];
  for (const pieces of paragraphs) {
    const offset = text.length;
    // What is not searched keeps its length, so an offset is the same in both texts.
    const searched = pieces.map((piece) => (piece.isSearched ? piece.text : '\n'.repeat(piece.text.length))).join('');
    for (const { index, text: written } of findPlaceholders(searched)) {
      const end = index + written.length;
      places.push({ pieces, start: index, end, from: offset + index, to: offset + end, text: written });
    }
    text += `${pieces.map((piece) => piece.text).join('')}\n`;
  }
  return { text, places };
}

// The value goes into the first piece of the placeholder, and the rest of it is taken out of the others.
function replace({ pieces, start, end }: WordPlace, value: string): Set<Piece> {
  const changed = new Set<Piece>();
  let offset = 0;
  for (const piece of pieces) {
    const from = Math.max(start - offset, 0);
    const to = Math.min(end - offset, piece.text.length);
    const isFirst = start >= offset;
    offset += piece.text.length;
    if (from >= to) continue;
    piece.text = piece.text.slice(0, from) + (isFirst ? value : '') + piece.text.slice(to);
    changed.add(piece);
  }
  return changed;
}

function write(piece: Piece): void {
  if (!piece.node) return;
  piece.node.textContent = piece.text;
  piece.node.setAttributeNS?.(XML, 'xml:space', 'preserve');
}

/**
 * The Word file with the values in place of their placeholders. `places` are those of the report it was made from, as
 * `wordPlacesOf` gives them, and `values` holds the value of each one, or nothing. Throws `WordFileError` for a file
 * that cannot be read.
 */
export function fillWord<D extends XmlDocument>(
  bytes: Uint8Array,
  xml: XmlTools<D>,
  places: readonly SurroundedPlace[],
  values: readonly (string | null | undefined)[],
): FillResult {
  const written = places.map((_, index) => (values[index] ?? '').replace(NOT_ALLOWED, ''));
  if (!written.some(Boolean)) return { ok: true, bytes, filledPlaces: 0 };

  const parts = unzip(bytes);
  if (!parts[DOCUMENT]) throw new WordFileError(`it has no ${DOCUMENT}`);
  const textParts = TEXT_PARTS.filter(({ name }) => parts[name]).map(({ name, root }) => readPart(parts[name], name, root, xml));
  const found = readPlaces(textParts.flatMap((part) => part.paragraphs));
  const around = surroundingsOf(found.text, found.places.map(({ from, to }) => ({ start: from, end: to })));

  const report = places.map((place, index) => ({ ...place, isFilled: written[index] !== '' }));
  const { sources, unplaced } = matchPlaces(report, found.places.map(({ text }, index) => ({ text, ...around[index] })));

  const changed = new Set<Piece>();
  // From the last to the first, so that the offsets before a replaced placeholder stay true.
  for (let index = found.places.length - 1; index >= 0; index -= 1) {
    const source = sources[index];
    if (source !== null) replace(found.places[index], written[source]).forEach((piece) => changed.add(piece));
  }
  changed.forEach(write);
  const rewritten = textParts.filter((part) => part.paragraphs.some((pieces) => pieces.some((piece) => changed.has(piece))));
  const filled = zip(parts, Object.fromEntries(rewritten.map((part) => [part.name, writePart(part, xml)])));
  const filledPlaces = sources.filter((source) => source !== null).length;
  return unplaced.length === 0 ? { ok: true, bytes: filled, filledPlaces } : { ok: false, unplaced, withoutThem: filled, filledPlaces };
}
