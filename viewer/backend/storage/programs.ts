// Finds the two programs that make the Document editor's files: Pandoc (Word) and LibreOffice (PDF). The order is the
// config key, then each absolute folder of PATH, then the usual install folders. A config path that names no program is not
// replaced by the search, so that a typing error is seen. Nothing is ever taken from the current folder or the linked
// folder, and no request names a program.

import fs from 'node:fs';
import path from 'node:path';

import { realResolve } from './project-folders.ts';
import type { ProgramStatus } from '#shared/types.ts';

export type ProgramName = 'pandoc' | 'libreOffice';
type ProgramKey = NonNullable<ProgramStatus['key']>;

// `path` is the program to run, or null when it is missing. `key` is the config key when its path is wrong.
export interface FoundProgram {
  path: string | null;
  key: ProgramStatus['key'];
}

export interface ConfiguredPrograms {
  pandocPath: string | null;
  libreOfficePath: string | null;
  docsFolder: string | null; // never searched
}

// What the search looks at. The tests pass their own; the server passes none.
export interface SearchOptions {
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  installFolders?: Record<ProgramName, string[]>;
  exists?: (file: string) => boolean; // whether `file` is a file
}

const PROGRAMS: Record<ProgramName, { key: ProgramKey; file: string }> = {
  pandoc: { key: 'pandocPath', file: 'pandoc' },
  libreOffice: { key: 'libreOfficePath', file: 'soffice' },
};

function isFile(file: string): boolean {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

// An environment variable by name. Windows ignores the case of the name, also for a copy of process.env.
function variable(env: NodeJS.ProcessEnv, platform: NodeJS.Platform, name: string): string {
  if (platform !== 'win32') return env[name] ?? '';
  const key = Object.keys(env).find((k) => k.toLowerCase() === name.toLowerCase());
  return (key && env[key]) || '';
}

// The absolute folders of PATH. A relative entry would be read from the current folder, so it is left out.
function pathFolders(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] {
  return variable(env, platform, 'PATH')
    .split(platform === 'win32' ? ';' : ':')
    .map((entry) => entry.replace(/^"+|"+$/g, ''))
    .filter((entry) => path.isAbsolute(entry));
}

function usualFolders(program: ProgramName, env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] {
  if (platform === 'darwin') return program === 'libreOffice' ? ['/Applications/LibreOffice.app/Contents/MacOS'] : [];
  if (platform !== 'win32') return [];
  const under = (names: string[], ...parts: string[]) => names
    .map((name) => variable(env, platform, name))
    .filter((root) => path.isAbsolute(root))
    .map((root) => path.join(root, ...parts));
  return program === 'pandoc'
    ? under(['LOCALAPPDATA', 'ProgramFiles'], 'Pandoc')
    : under(['ProgramFiles', 'ProgramFiles(x86)'], 'LibreOffice', 'program');
}

// Whether `file` lies in `folder` or below it, after links are followed.
function liesIn(folder: string, file: string, platform: NodeJS.Platform): boolean {
  const real = (p: string) => (platform === 'win32' ? realResolve(p).toLowerCase() : realResolve(p));
  const rel = path.relative(real(folder), real(file));
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

export function findProgram(program: ProgramName, configured: ConfiguredPrograms, options: SearchOptions = {}): FoundProgram {
  const { env = process.env, platform = process.platform, exists = isFile } = options;
  const { key, file } = PROGRAMS[program];
  // On Windows only an .exe runs without a shell.
  const usable = (candidate: string) => (platform !== 'win32' || /\.exe$/i.test(candidate))
    && exists(candidate)
    && !(configured.docsFolder !== null && liesIn(configured.docsFolder, candidate, platform));

  const fromConfig = configured[key];
  if (fromConfig !== null) return usable(fromConfig) ? { path: fromConfig, key: null } : { path: null, key };

  const name = platform === 'win32' ? `${file}.exe` : file;
  const folders = [...pathFolders(env, platform), ...(options.installFolders?.[program] ?? usualFolders(program, env, platform))];
  const found = folders.map((folder) => path.join(folder, name)).find(usable);
  return { path: found ?? null, key: null };
}
