// The reports of the Document editor's linked folder: the `.md` files that lie directly in it. A report is only read:
// nothing here creates, changes or deletes a file. The comments beside the reports are written by report-comments.ts.

import fs from 'node:fs';
import path from 'node:path';

import { HttpError } from '#shared/storage/file-name.ts';
import { realResolve } from './project-folders.ts';
import type { ReportEntry, ReportReply } from '#shared/types.ts';

const REPORT_EXTENSION = /\.md$/i;
// A path separator of either system. With the name `..` these are the only names that could reach outside the folder.
const PATH_SEPARATOR = /[\\/]/;

// Whether the file `file` lies under `folder`. Not project-folders' `inside`, which takes a name such as `..x.md` for a way out.
function liesInside(folder: string, file: string): boolean {
  const rel = path.relative(folder, file);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

// The real path and the stamp of the file behind the folder entry `name`, or null when it is not a file inside the folder:
// a subfolder, or a link that is broken or leads outside. The stamp is the size and the time of change in nanoseconds.
async function reportFile(folder: string, name: string): Promise<{ path: string; stamp: string } | null> {
  try {
    const real = await fs.promises.realpath(path.join(folder, name));
    if (!liesInside(realResolve(folder), real)) return null;
    const stat = await fs.promises.stat(real, { bigint: true });
    return stat.isFile() ? { path: real, stamp: `${stat.size}-${stat.mtimeNs}` } : null;
  } catch {
    return null; // a broken link, or a file that went away since the folder was read: not a report
  }
}

// The folder's reports sorted by name, or null when the folder cannot be opened (missing, not a folder, or not readable).
export async function listReports(folder: string): Promise<ReportEntry[] | null> {
  let names: string[];
  try {
    names = await fs.promises.readdir(folder);
  } catch {
    return null;
  }
  const candidates = names.filter((name) => REPORT_EXTENSION.test(name)).sort((a, b) => a.localeCompare(b, 'en'));
  const files = await Promise.all(candidates.map((name) => reportFile(folder, name)));
  return candidates.flatMap((name, i) => {
    const file = files[i];
    return file ? [{ name, stamp: file.stamp }] : [];
  });
}

// One report by the name the list gives it. Throws an HttpError: 400 for a name with a path, 404 for a name that is not in
// the list. A file that cannot be read throws the system's error.
export async function readReport(folder: string, name: string): Promise<ReportReply> {
  if (name === '..' || PATH_SEPARATOR.test(name)) throw new HttpError(400, 'A report name cannot hold a path', 'invalid-name');
  const listed = (await listReports(folder))?.some((report) => report.name === name);
  const file = listed ? (await reportFile(folder, name))?.path ?? null : null;
  if (file === null) throw new HttpError(404, `${name} is not in the folder`, 'not-found');
  return { name, content: await fs.promises.readFile(file, 'utf8') };
}
