// Reads a zip held in memory, so that a canvas export is never unpacked to disk. Only what such an export needs is understood: stored and
// deflated entries. A zip with encryption, ZIP64 or another method is refused as a whole, so that no half-read export is packed.

import zlib from 'node:zlib';

const END_SIGNATURE = 0x06054b50;
const ENTRY_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const END_SIZE = 22;
const MAX_COMMENT = 0xffff;
const ZIP64 = 0xffffffff;
const ZIP64_COUNT = 0xffff;

// Whether a path, with "/" between its parts, stays inside the folder it is written into. A drive letter, a backslash or a control
// character is refused too, because Windows would read them as something else than part of a name.
export function isSafePath(name) {
  if (name === '' || /[\\:\u0000-\u001f]/.test(name)) return false;
  return name.split('/').every((part) => part !== '' && part !== '.' && part !== '..');
}

// The offset of the end record, which is followed only by its comment.
function findEnd(buffer) {
  const first = Math.max(0, buffer.length - END_SIZE - MAX_COMMENT);
  for (let at = buffer.length - END_SIZE; at >= first; at--) {
    if (buffer.readUInt32LE(at) === END_SIGNATURE) return at;
  }
  return -1;
}

function contentOf(buffer, { name, method, packed, size, offset }) {
  if (buffer.readUInt32LE(offset) !== LOCAL_SIGNATURE) throw new Error(`the entry ${name} is damaged`);
  const start = offset + 30 + buffer.readUInt16LE(offset + 26) + buffer.readUInt16LE(offset + 28);
  const data = buffer.subarray(start, start + packed);
  const content = method === 0 ? Buffer.from(data) : zlib.inflateRawSync(data, { maxOutputLength: Math.max(size, 1) });
  if (content.length !== size) throw new Error(`the entry ${name} is damaged`);
  return content;
}

// -> { ok: true, entries: Map<path, () => Buffer>, unsafe: [path] } | { ok: false, reason }. A path that would leave the folder is
// only listed in `unsafe`, so that nothing can be written for it.
export function readZip(buffer) {
  try {
    const end = findEnd(buffer);
    if (end < 0) return { ok: false, reason: 'the file is not a zip' };
    const count = buffer.readUInt16LE(end + 10);
    let at = buffer.readUInt32LE(end + 16);
    if (count === ZIP64_COUNT || at === ZIP64) return { ok: false, reason: 'the zip uses ZIP64, which is not read' };
    const entries = new Map();
    const unsafe = [];
    for (let i = 0; i < count; i++) {
      if (buffer.readUInt32LE(at) !== ENTRY_SIGNATURE) return { ok: false, reason: 'the zip is damaged' };
      const flags = buffer.readUInt16LE(at + 8);
      const entry = {
        method: buffer.readUInt16LE(at + 10),
        packed: buffer.readUInt32LE(at + 20),
        size: buffer.readUInt32LE(at + 24),
        offset: buffer.readUInt32LE(at + 42),
      };
      const nameLength = buffer.readUInt16LE(at + 28);
      entry.name = buffer.toString('utf8', at + 46, at + 46 + nameLength);
      at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
      if (flags & 1) return { ok: false, reason: `the zip is encrypted (${entry.name})` };
      if ([entry.packed, entry.size, entry.offset].includes(ZIP64)) return { ok: false, reason: 'the zip uses ZIP64, which is not read' };
      if (entry.method !== 0 && entry.method !== 8) return { ok: false, reason: `the zip uses compression method ${entry.method} (${entry.name}); only stored and deflate are read` };
      // A folder has an entry of its own, which holds nothing.
      if (entry.name.endsWith('/') && isSafePath(entry.name.slice(0, -1))) continue;
      if (isSafePath(entry.name)) entries.set(entry.name, () => contentOf(buffer, entry));
      else unsafe.push(entry.name);
    }
    return { ok: true, entries, unsafe };
  } catch (err) {
    // An offset that points outside the file ends here.
    return { ok: false, reason: `the zip is damaged: ${err.message}` };
  }
}
