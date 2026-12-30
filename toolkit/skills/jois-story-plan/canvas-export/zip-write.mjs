// Writes a pack into one zip that keeps its folders. The zip tools of the systems differ in how they write a folder's path (Windows
// PowerShell 5.1 writes "\"), so the script writes the zip itself, with "/" everywhere.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { EXIT } from './pack.mjs';
import { RECORD_NAME, recordedFiles } from './record.mjs';

// 1980-01-01 00:00, the first time a zip can hold. A time of its own would make two zips of one pack differ.
const DATE = 0x0021;
const UTF8_NAMES = 0x0800;
const VERSION = 20;

// The bytes of a zip of [{ name, data }], in the order given.
export function zipOf(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of files) {
    const deflated = zlib.deflateRawSync(data);
    const method = deflated.length < data.length ? 8 : 0;
    const packed = method === 8 ? deflated : data;
    const fileName = Buffer.from(name, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(VERSION, 4);
    local.writeUInt16LE(UTF8_NAMES, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DATE, 12);
    local.writeUInt32LE(zlib.crc32(data), 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(fileName.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(VERSION, 4);
    entry.writeUInt16LE(VERSION, 6);
    // From the flags to the length of the name, both headers hold the same fields.
    local.copy(entry, 8, 6, 30);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, fileName, packed);
    central.push(entry, fileName);
    offset += local.length + fileName.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const unusable = (reason) => ({ code: EXIT.unusable, errors: [reason], lines: [] });

// The names the zip of `folder` holds, sorted, or why the record does not tell them.
function namesOf(folder) {
  const record = path.join(folder, RECORD_NAME);
  if (!fs.existsSync(record)) return { reason: `${folder} holds no ${RECORD_NAME}; only a folder that pack wrote can be zipped` };
  const { files, error } = recordedFiles(folder);
  if (error) return { reason: error };
  // A path that leaves the folder is dropped from `files`. A zip without it would look complete and not be.
  if (files.length !== JSON.parse(fs.readFileSync(record, 'utf8')).files.length) return { reason: `${record} lists a path that is not inside the folder` };
  return { names: [...new Set([...files, RECORD_NAME])].sort() };
}

// The bytes of each named file. A link is followed only while it stays inside the folder, because the zip is made to be shared.
function contentsOf(folder, names) {
  const root = fs.realpathSync(folder);
  return names.map((name) => {
    let real;
    try {
      real = fs.realpathSync(path.join(folder, name));
    } catch {
      throw new Error(`${name} is listed in ${RECORD_NAME} and is missing`);
    }
    const inside = path.relative(root, real);
    if (inside === '..' || inside.startsWith(`..${path.sep}`) || path.isAbsolute(inside)) throw new Error(`${name} is a link that leads outside the folder`);
    if (!fs.statSync(real).isFile()) throw new Error(`${name} is listed in ${RECORD_NAME} and is not a file`);
    return { name, data: fs.readFileSync(real) };
  });
}

// -> { code: EXIT.done or EXIT.unusable, lines: [what was written], errors: [why nothing was written] }
export function zipPack({ folder, file, replace }) {
  let temporary;
  try {
    const { names, reason } = namesOf(folder);
    if (reason) return unusable(reason);
    // lstat, so that a link to nothing counts as a file that is there.
    if (!replace && fs.lstatSync(file, { throwIfNoEntry: false })) return unusable(`${file} exists; nothing was written. Give --replace to overwrite it`);
    const bytes = zipOf(contentsOf(folder, names));
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    // Beside the target and renamed into place, so that a failure leaves no half zip.
    const beside = `${path.resolve(file)}.${process.pid}.tmp`;
    fs.writeFileSync(beside, bytes, { flag: 'wx' });
    temporary = beside;
    fs.renameSync(temporary, file);
    return { code: EXIT.done, errors: [], lines: [`wrote ${file} with ${names.length} files`, ...names] };
  } catch (err) {
    return unusable(`the zip could not be written: ${err.message}`);
  } finally {
    if (temporary) fs.rmSync(temporary, { force: true });
  }
}
