// GENERATED. Do not edit this copy.
// Checks a file against git and adds the line that ignores it. The design skills keep designs.json out of git because it holds
// claude.ai links, and both the skill step and the pointer writers use this one check.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// ignored: git ignores the file. not-ignored: the file is untracked and no rule covers it. tracked: git already tracks it
// (an ignore line would not help). not-a-repo: the file is not inside a git work tree.
                                                                                

function git(cwd        , args          )                                            {
  const run = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { status: run.error ? null : run.status, stdout: run.stdout ?? '' };
}

// The work tree root that holds `file`, or null when there is none (or git is not installed).
function repoRoot(file        )                {
  const dir = path.dirname(path.resolve(file));
  if (!fs.existsSync(dir)) return null;
  const top = git(dir, ['rev-parse', '--show-toplevel']);
  if (top.status !== 0) return null;
  return fs.realpathSync.native(top.stdout.trim());
}

// The line that ignores `file`: its path from the work tree root, with a leading slash and forward slashes.
function ignoreLineFor(root        , file        )         {
  const real = path.join(fs.realpathSync.native(path.dirname(path.resolve(file))), path.basename(file));
  return `/${path.relative(root, real).split(path.sep).join('/')}`;
}

export function checkIgnored(file        )               {
  const root = repoRoot(file);
  if (!root) return 'not-a-repo';
  const dir = path.dirname(path.resolve(file));
  const name = path.basename(file);
  if (git(dir, ['ls-files', '--error-unmatch', '--', name]).status === 0) return 'tracked';
  return git(dir, ['check-ignore', '-q', '--', name]).status === 0 ? 'ignored' : 'not-ignored';
}

// Adds the ignore line for `file` to the .gitignore at the work tree root. Creates the file when it is missing, keeps its line
// ending, and puts a newline before the line when the last line has none. Returns the line, or throws when there is no work tree.
export function appendIgnoreLine(file        )         {
  const root = repoRoot(file);
  if (!root) throw new Error(`${file} is not inside a git work tree, so there is no .gitignore to change.`);
  const line = ignoreLineFor(root, file);
  const target = path.join(root, '.gitignore');
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  const eol = current.includes('\r\n') ? '\r\n' : '\n';
  const lead = current === '' || current.endsWith('\n') ? '' : eol;
  fs.writeFileSync(target, `${current}${lead}${line}${eol}`, 'utf8');
  return line;
}

// Makes sure git ignores `file`: appends the line when needed. Returns the status found, and the line when one was added.
export function ensureIgnored(file        )                                           {
  const status = checkIgnored(file);
  if (status !== 'not-ignored') return { status };
  return { status, added: appendIgnoreLine(file) };
}
