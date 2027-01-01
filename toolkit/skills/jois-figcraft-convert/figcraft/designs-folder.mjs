// Where the designs of a project belong: inside the folder FigCraft is limited to, under the subfolders the project has in the
// projects folder beside it, so that FigCraft needs no access to code and every worktree shares one folder.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const WRITE_ROOT = '--automation-write-root';

// -> the folder FigCraft may write, from an entry's arguments as the one string Claude Code prints, or null when there is no
// limit. A folder name can hold spaces, so the value runs to the next option.
export function writeRoot(args) {
  return new RegExp(`(?:^|\\s)${WRITE_ROOT}[\\s=]+(.+?)(?=\\s+--|\\s*$)`).exec(args)?.[1] ?? null;
}

// `designs` is <parent>/Designs and `project` a real path. A project at <parent>/<first>/<rest> gives <designs>/<rest>; one
// directly in <parent>, or not below it, gives a folder with its own name.
export function designsFolderFor(designs, project) {
  const fromParent = path.relative(path.dirname(designs), project);
  const parts = fromParent.split(path.sep);
  const isBelow = parts[0] !== '..' && !path.isAbsolute(fromParent);
  return path.join(designs, ...(isBelow && parts.length > 1 ? parts.slice(1) : [path.basename(project)]));
}

// -> the main checkout of the project in `folder` (git lists it first, also from a worktree), or the folder itself when it is
// in no git repository.
export function mainCheckout(folder) {
  const listed = spawnSync('git', ['worktree', 'list', '--porcelain'], { cwd: folder, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  // Without git there are no worktrees to tell apart.
  if (listed.error?.code === 'ENOENT') return folder;
  if (listed.status !== 0 && /not a git repository/i.test(listed.stderr)) return folder;
  const first = /^worktree (.+?)\r?$/m.exec(listed.stdout ?? '')?.[1];
  if (listed.status !== 0 || !first) throw new Error(`git worktree list failed: ${listed.error?.message ?? listed.stderr.trim()}`);
  return fs.realpathSync.native(first);
}
