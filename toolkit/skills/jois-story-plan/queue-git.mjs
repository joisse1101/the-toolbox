// The git and session reading that the queue readers share: git calls, path compare, refs, default branch, objects, ignored
// paths, the build worktree and the Claude sessions. It writes nothing, and it knows nothing of what a queue builds.
// SLICE_QUEUE_CLAUDE names another program than claude (a .js or .mjs file runs with node).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const BUILD_WORKTREE = '.trees/slice-queue';

export const git = (cwd, args, input) => execFileSync('git', args, { cwd, input, maxBuffer: 256 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
export const gitText = (cwd, args, input) => git(cwd, args, input).toString('utf8');
export const readText = (file) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};

// A path in one form, so that a short name, either slash and, on Windows, either case compare equal.
export function normal(p) {
  const resolved = path.resolve(p);
  let real;
  try {
    real = fs.realpathSync.native(resolved);
  } catch {
    // Not there: the nearest folder above that is, so that a short and a long Windows name still compare equal.
    const above = path.dirname(resolved);
    real = above === resolved ? resolved : path.join(normal(above), path.basename(resolved));
  }
  const slashed = real.replace(/\\/g, '/').replace(/\/$/, '');
  return process.platform === 'win32' ? slashed.toLowerCase() : slashed;
}
export const under = (child, parent) => normal(child) === normal(parent) || normal(child).startsWith(`${normal(parent)}/`);

// The sessions of `claude agents --json`. A missing claude means no session; any other failure throws.
export function listClaudeSessions({ program = process.env.SLICE_QUEUE_CLAUDE || 'claude' } = {}) {
  const args = ['agents', '--json'];
  const run = (file, fileArgs) => execFileSync(file, fileArgs, { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  let out;
  try {
    out = /\.[cm]?js$/i.test(program) ? run(process.execPath, [program, ...args]) : run(program, args);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    if (process.platform !== 'win32' || program !== 'claude') return [];
    // An npm install of claude is a .cmd file, which only cmd.exe starts. The arguments are fixed.
    try {
      run('where.exe', ['claude']);
    } catch {
      return [];
    }
    out = run('cmd.exe', ['/d', '/c', 'claude', ...args]);
  }
  const list = JSON.parse(out);
  if (!Array.isArray(list)) throw new Error('claude agents --json did not print a list');
  return list;
}

// Every local branch and origin branch, in one git call.
export function readRefs(cwd) {
  const format = ['%(refname)', '%(objectname)', '%(worktreepath)', '%(symref)', '%(contents:subject)'].join('%00');
  const branches = new Map();
  const remote = new Map();
  let originHead = null;
  for (const line of gitText(cwd, ['for-each-ref', `--format=${format}`, 'refs/heads', 'refs/remotes/origin']).split('\n').filter(Boolean)) {
    const [ref, tip, worktree, symref, subject] = line.split('\0');
    if (ref === 'refs/remotes/origin/HEAD') originHead = symref;
    else if (ref.startsWith('refs/heads/')) branches.set(ref.slice(11), { name: ref.slice(11), ref, tip, worktree, subject });
    else remote.set(ref, ref.slice('refs/remotes/origin/'.length));
  }
  return { branches, remote, originHead };
}

// The default branch -> { name: 'origin/main' | 'main', ref }, or null when there is none.
export function defaultBranch({ branches, remote, originHead }) {
  for (const ref of [originHead, 'refs/remotes/origin/main', 'refs/remotes/origin/master']) {
    if (ref && remote.has(ref)) return { name: `origin/${remote.get(ref)}`, ref };
  }
  for (const name of ['main', 'master']) if (branches.has(name)) return { name, ref: `refs/heads/${name}` };
  return null;
}

// Many `<ref>:<path>` objects with two git calls -> { blobs: Map spec -> text, trees: Set of the specs that are folders }.
// A missing object is in neither.
export function readObjects(cwd, specs) {
  const blobs = new Map();
  const trees = new Set();
  const found = { blobs, trees };
  if (specs.length === 0) return found;
  const shaOf = new Map();
  gitText(cwd, ['cat-file', '--batch-check'], `${specs.join('\n')}\n`).split('\n').forEach((line, i) => {
    const m = /^([0-9a-f]{40,}) (blob|tree) \d+$/.exec(line);
    if (m?.[2] === 'blob') shaOf.set(specs[i], m[1]);
    else if (m) trees.add(specs[i]);
  });
  const shas = [...new Set(shaOf.values())];
  if (shas.length === 0) return found;
  const out = git(cwd, ['cat-file', '--batch'], `${shas.join('\n')}\n`);
  const texts = new Map();
  let at = 0;
  for (const sha of shas) {
    const end = out.indexOf(10, at);
    const size = Number(out.toString('utf8', at, end).split(' ')[2]);
    texts.set(sha, out.toString('utf8', end + 1, end + 1 + size));
    at = end + 1 + size + 1;
  }
  for (const [spec, sha] of shaOf) blobs.set(spec, texts.get(sha));
  return found;
}

// The entries of many `<ref>:<folder>` trees with one git call -> Map spec -> [{ name, isFolder }]. A missing one is not there.
export function readTreeEntries(cwd, specs) {
  const trees = new Map();
  if (specs.length === 0) return trees;
  const out = git(cwd, ['cat-file', '--batch'], `${specs.join('\n')}\n`);
  let at = 0;
  for (const spec of specs) {
    const headerEnd = out.indexOf(10, at);
    const header = /^([0-9a-f]{40,}) (\w+) (\d+)$/.exec(out.toString('utf8', at, headerEnd));
    at = headerEnd + 1;
    if (!header) continue;
    const [, sha, type, size] = header;
    const end = at + Number(size);
    if (type === 'tree') {
      const entries = [];
      while (at < end) {
        const space = out.indexOf(32, at);
        const nameEnd = out.indexOf(0, space);
        entries.push({ name: out.toString('utf8', space + 1, nameEnd), isFolder: out.toString('utf8', at, space) === '40000' });
        at = nameEnd + 1 + sha.length / 2;
      }
      trees.set(spec, entries);
    }
    at = end + 1;
  }
  return trees;
}

export function ignoredPaths(cwd, paths) {
  if (paths.length === 0) return [];
  try {
    return gitText(cwd, ['check-ignore', '-z', '--stdin'], `${paths.join('\0')}\0`).split('\0').filter(Boolean);
  } catch (err) {
    if (err.status === 1) return [];
    throw err;
  }
}

export function readBuildWorktree(cwd, listSessions, warnings) {
  const trees = gitText(cwd, ['worktree', 'list', '--porcelain']).split(/\n\n+/).filter(Boolean)
    .map((block) => ({ path: /^worktree (.*)$/m.exec(block)[1], branch: /^branch refs\/heads\/(.*)$/m.exec(block)?.[1] ?? null }));
  const at = path.resolve(trees[0].path, BUILD_WORKTREE);
  const own = trees.find((t) => normal(t.path) === normal(at));
  let sessions = [];
  try {
    sessions = listSessions().filter((s) => s?.cwd && under(s.cwd, at)).map(({ id, sessionId, name, kind, state, cwd: folder }) => ({ id: id ?? sessionId, name, kind, state, cwd: folder }));
  } catch (err) {
    warnings.push(`The Claude sessions could not be listed, so a working session may be missed: ${err.message.split('\n')[0]}`);
  }
  let uncommitted = [];
  if (own && fs.existsSync(at)) {
    // .scratch holds the queue's own reason files; --no-optional-locks keeps git from rewriting the index.
    const status = gitText(at, ['--no-optional-locks', 'status', '--porcelain', '-z', '--untracked-files=all', '--no-renames', '--', '.', ':(exclude).scratch']);
    uncommitted = status.split('\0').filter(Boolean).map((entry) => entry.slice(3));
  }
  return { path: at, exists: !!own, branch: own?.branch ?? null, slice: null, uncommitted, working: sessions.some((s) => s.state === 'working'), sessions };
}
