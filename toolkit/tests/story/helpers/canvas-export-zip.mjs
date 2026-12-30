// Builds a zip in memory, so that the canvas export tests need no zip file in the repository and no zip program.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const EXPORT_FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'canvas-export');

// Every file under `folder` as { "<path with />": bytes }.
export function folderFiles(folder = EXPORT_FIXTURE) {
  const files = {};
  for (const name of fs.readdirSync(folder, { recursive: true }).sort()) {
    const full = path.join(folder, name);
    if (fs.statSync(full).isFile()) files[name.split(path.sep).join('/')] = fs.readFileSync(full);
  }
  return files;
}

// The bytes of a zip of { name: bytes or text }. `method` is "deflate" or "stored"; `flags` and `methodCode` let a test write an entry
// that the reader has to refuse.
export function zipBytes(files, { method = 'deflate', flags = 0, methodCode } = {}) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content);
    const packed = method === 'deflate' ? zlib.deflateRawSync(data) : data;
    const code = methodCode ?? (method === 'deflate' ? 8 : 0);
    const fileName = Buffer.from(name, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(code, 8);
    local.writeUInt32LE(zlib.crc32(data), 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(fileName.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    local.copy(entry, 8, 6, 30);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, fileName, packed);
    central.push(entry, fileName);
    offset += local.length + fileName.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length / 2, 8);
  end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
