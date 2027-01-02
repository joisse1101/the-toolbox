// Finds the installed figcraft-cli, FigCraft's command line tool, and reads its version.

import path from 'node:path';
import { asProgram, isFile, pathFolders, run } from './program.mjs';

export const TESTED_VERSION = '0.21.0';
export const PATH_VARIABLE = 'FIGCRAFT_CLI';
const TOOL = 'figcraft-cli';
const VERSION_MS = 15000;
const INSTALL_HELP = `Install FigCraft from https://getartcraft.com/apps/figcraft, or set ${PATH_VARIABLE} to the path of ${TOOL}.`;

// -> the path of the tool: the one the user set, else one on the PATH, else the one in the folder FigCraft installs itself in for the
// current user (known for Windows only). It throws when there is none, and when the set path names no file.
export function findFigcraft(env = process.env, platform = process.platform) {
  const set = env[PATH_VARIABLE];
  if (set) {
    if (isFile(set)) return path.resolve(set);
    throw new Error(`${PATH_VARIABLE} names no file: ${set}`);
  }
  const name = platform === 'win32' ? `${TOOL}.exe` : TOOL;
  const folders = pathFolders(env, platform);
  if (platform === 'win32' && env.LOCALAPPDATA) folders.push(path.join(env.LOCALAPPDATA, 'Programs', 'ArtCraft', 'FigCraft'));
  const found = folders.map((folder) => path.resolve(folder, name)).find(isFile);
  if (found) return found;
  throw new Error(`${TOOL} was not found. ${INSTALL_HELP}`);
}

// -> the version the tool prints, such as "0.21.0".
export async function readVersion(file) {
  const { code, stdout, stderr } = await run(asProgram(file), ['--version'], { timeoutMs: VERSION_MS });
  const version = code === 0 ? /^figcraft-cli (\d+\.\d+\.\d+\S*)/m.exec(stdout)?.[1] : undefined;
  if (version) return version;
  throw new Error(`${file} --version gave no version (exit code ${code}): ${(stderr || stdout).trim()}`);
}

// -> the warning about a version the toolkit was not tested with, or null.
export const versionWarning = (version) =>
  version === TESTED_VERSION ? null : `warning: FigCraft ${version} is installed, and the toolkit was tested with ${TESTED_VERSION}.`;
