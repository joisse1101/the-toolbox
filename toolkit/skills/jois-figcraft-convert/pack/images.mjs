// The images of a pack, named by their content so that packing twice gives the same files. A picture the designer placed can carry
// when, where and by whom it was made, so those parts are taken out; the pixels stay as they are.

import { createHash } from 'node:crypto';

export function imageFile(bytes, format) {
  const clean = withoutMetadata(bytes);
  return { name: `img-${createHash('sha256').update(clean).digest('hex').slice(0, 16)}.${format}`, bytes: clean };
}

const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const PNG_NOTES = new Set(['tEXt', 'zTXt', 'iTXt', 'tIME', 'eXIf']);

function png(bytes) {
  const parts = [PNG];
  for (let at = 8; at + 12 <= bytes.length; ) {
    const end = at + 12 + bytes.readUInt32BE(at);
    if (!PNG_NOTES.has(bytes.toString('latin1', at + 4, at + 8))) parts.push(bytes.subarray(at, end));
    at = end;
  }
  return Buffer.concat(parts);
}

// The one value of the EXIF data that changes how a picture is drawn: which way up it is.
function orientationOf(exif) {
  if (exif.length < 14 || exif.toString('latin1', 0, 4) !== 'Exif') return null;
  const tiff = exif.subarray(6);
  const little = tiff.toString('latin1', 0, 2) === 'II';
  const u16 = (at) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const first = little ? tiff.readUInt32LE(4) : tiff.readUInt32BE(4);
  for (let i = 0; first + 2 + (i + 1) * 12 <= tiff.length && i < u16(first); i++) {
    const at = first + 2 + i * 12;
    if (u16(at) === 0x0112) return u16(at + 8);
  }
  return null;
}

// An APP1 segment that holds the orientation and nothing else.
function orientationSegment(value) {
  const segment = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010000000000000000', 'hex');
  segment.writeUInt16BE(value, 28);
  return segment;
}

function jpeg(bytes) {
  const parts = [bytes.subarray(0, 2)];
  let at = 2;
  // Segments up to the start of the scan; the rest is the picture itself.
  while (at + 4 <= bytes.length && bytes[at] === 0xff && bytes[at + 1] !== 0xda) {
    const marker = bytes[at + 1];
    const end = at + 2 + bytes.readUInt16BE(at + 2);
    if (marker === 0xe1) {
      const orientation = orientationOf(bytes.subarray(at + 4, end));
      if (orientation && orientation !== 1) parts.push(orientationSegment(orientation));
      // APP13 holds the notes of photo programs, and 0xfe is a comment.
    } else if (marker !== 0xed && marker !== 0xfe) parts.push(bytes.subarray(at, end));
    at = end;
  }
  return Buffer.concat([...parts, bytes.subarray(at)]);
}

function webp(bytes) {
  const parts = [];
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = bytes.readUInt32LE(at + 4);
    const end = at + 8 + size + (size % 2);
    const type = bytes.toString('latin1', at, at + 4);
    if (type !== 'EXIF' && type !== 'XMP ') parts.push(Buffer.from(bytes.subarray(at, end)));
    at = end;
  }
  // The flags of the extended header say which of those parts follow.
  if (parts[0]?.toString('latin1', 0, 4) === 'VP8X') parts[0][8] &= ~0x0c;
  const header = Buffer.from(bytes.subarray(0, 12));
  header.writeUInt32LE(4 + parts.reduce((n, part) => n + part.length, 0), 4);
  return Buffer.concat([header, ...parts]);
}

export function withoutMetadata(bytes) {
  if (bytes.subarray(0, 8).equals(PNG)) return png(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpeg(bytes);
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return webp(bytes);
  return bytes;
}
